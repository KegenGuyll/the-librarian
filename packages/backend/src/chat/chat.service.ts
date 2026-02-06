import { Injectable, Logger } from '@nestjs/common';
import type {
  ChatRequest,
  ChatTextEvent,
  ChatContextEvent,
} from '@the-librarian/shared';
import { AiService } from '../ai/ai.service';
import { MemoryService } from '../memory/memory.service';
import { RouterService } from './router.service';
import { ModelMessage } from 'ai';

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

    const modelContext: ModelMessage[] = [
      {
        role: 'system',
        content: ""
      },
      ...(request.chatContext ?? []),
      ...memoryMessages,
      { role: 'user', content: request.message },
    ]

    let result: { textStream: AsyncIterable<string> };
    try {
      result = this.aiService.runStreamText({
        model,
        messages: modelContext,
      });
    } catch (error) {
      this.logger.error('Agent stream error', error);
      return;
    }

    try {
      for await (const text of result.textStream) {
        yield { data: { text } satisfies ChatTextEvent };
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
