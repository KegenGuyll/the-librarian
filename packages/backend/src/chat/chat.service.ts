import { Injectable, Logger } from '@nestjs/common';
import type {
  ChatRequest,
  ChatTextEvent,
  ChatContextEvent,
} from '@the-librarian/shared';
import { AiService } from '../ai/ai.service';
import { MemoryService } from '../memory/memory.service';
import { RouterService } from './router.service';
import { ModelMessage, StreamTextResult } from 'ai';
import { ToolsService } from 'src/tools/tools.service';

export type ChatStreamEvent =
  | { data: ChatTextEvent }
  | { type: 'context'; data: ChatContextEvent };

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly memoryService: MemoryService,
    private readonly routerService: RouterService,
    private readonly toolsService: ToolsService,
  ) {}

  async *streamChat(request: ChatRequest): AsyncIterable<ChatStreamEvent> {
    const loadedFiles = request.memoryContext ?? [];
    const manifest = await this.memoryService.getManifest();

    const selectedFiles = await this.routerService.selectFiles(
      request.message,
      manifest,
    );

    const context = this.mergeContext(loadedFiles, selectedFiles);
    const memoryMessages = await this.buildMemoryMessages(selectedFiles);

    const model = this.aiService.getModelFromEnv(
      'AGENT_MODEL',
      'anthropic/claude-sonnet-4',
    );

    const messages: ModelMessage[] = [
      {
        role: 'system',
        content: ''
      },
      ...(request.chatContext ?? []),
      ...memoryMessages,
      { role: 'user', content: request.message },
    ];

    try {
      let continueLoop = true;

      while (continueLoop) {
        let result: StreamTextResult<any, any>;
        try {
          this.logger.debug(`Calling streamText with ${messages.length} messages`);
          result = this.aiService.runStreamText({
            model,
            messages,
            tools: this.toolsService.getToolMapping(),
          });
        } catch (error) {
          this.logger.error('Agent stream error', error);
          return;
        }

        // Stream text from this iteration
        let hasText = false;
        for await (const text of result.textStream) {
          hasText = true;
          yield { data: { text } satisfies ChatTextEvent };
        }

        if (!hasText) {
          this.logger.debug('No text streamed from model');
        }

        // Check if there are tool calls to handle
        const toolCalls = await result.toolCalls;
        const finishReason = await result.finishReason;
        this.logger.debug(`Stream finished. Reason: ${finishReason}, Tool calls: ${toolCalls.length}`);

        if (toolCalls.length > 0 && finishReason === 'tool-calls') {
          // Collect all tool results
          const toolResults: string[] = [];

          for (const toolCall of toolCalls) {
            try {
              const toolResult = await this.toolsService.invokeToolByCall(toolCall);
              this.logger.debug(`Tool ${toolCall.toolName} (${toolCall.toolCallId}) executed. Result: ${toolResult}`);
              toolResults.push(`[${toolCall.toolName}]: ${toolResult}`);
            } catch (toolError) {
              this.logger.error(`Tool execution error for ${toolCall.toolName}`, toolError);
              toolResults.push(`[${toolCall.toolName}] Failed: ${toolError}`);
            }
          }

          // Add tool result as user feedback to continue conversation
          const resultsMessage = `Tool execution completed:\n${toolResults.join('\n')}`;
          messages.push({
            role: 'user',
            content: resultsMessage,
          });

          this.logger.debug(`Added tool results message. Total messages: ${messages.length}`);

          // Continue the loop to stream the model's response after tool use
          continueLoop = true;
        } else {
          // No more tool calls or stream ended normally, exit the loop
          continueLoop = false;
        }
      }
    } catch (error) {
      this.logger.error('Agent stream error', error);
      return;
    }

    yield {
      type: 'context',
      data: { context } satisfies ChatContextEvent,
    };
  }

  private mergeContext(loadedFiles: string[], selectedFiles: string[]) {
    return Array.from(new Set([...loadedFiles, ...selectedFiles]));
  }

  private async buildMemoryMessages(selectedFiles: string[]) {
    const messages: { role: 'system'; content: string }[] = [];
    for (const filename of selectedFiles) {
      const content = await this.memoryService.getFileContent(filename);
      messages.push({
        role: 'system',
        content: `Memory file: ${filename}\n\n${content}`,
      });
    }
    return messages;
  }
}
