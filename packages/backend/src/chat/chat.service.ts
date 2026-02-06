import { Injectable, Logger, type MessageEvent } from '@nestjs/common';
import type { ChatRequest } from '@the-librarian/shared';
import { AiService } from '../ai/ai.service';
import { MemoryService } from '../memory/memory.service';
import { RouterService } from './router.service';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly memoryService: MemoryService,
    private readonly routerService: RouterService,
  ) {}

  async *streamChat(request: ChatRequest): AsyncIterable<MessageEvent> {
    const loadedFiles = request.context ?? [];
    const manifest = await this.memoryService.getManifest();

    const selectedFiles = await this.routerService.selectFiles(
      request.message,
      loadedFiles,
      manifest,
    );

    const context = this.mergeContext(loadedFiles, selectedFiles);
    const memoryMessages = await this.buildMemoryMessages(selectedFiles);

    const model = this.aiService.getModelFromEnv(
      'AGENT_MODEL',
      'anthropic/claude-sonnet-4',
    );

    let result: { textStream: AsyncIterable<string> };
    try {
      result = this.aiService.runStreamText({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are The Librarian, a local-first memory assistant. Use the provided memory files to answer the user. If the memory does not include the answer, say you do not know.',
          },
          ...memoryMessages,
          { role: 'user', content: request.message },
        ],
      });
    } catch (error) {
      this.logger.error('Agent stream error', error);
      return;
    }

    try {
      for await (const text of result.textStream) {
        yield { data: { text } };
      }
    } catch (error) {
      this.logger.error('Agent stream error', error);
      return;
    }

    yield {
      type: 'context',
      data: { context },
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
