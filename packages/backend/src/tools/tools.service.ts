import { Injectable, Logger } from '@nestjs/common';
import { tool, jsonSchema, ToolSet } from 'ai';
import { MemoryService } from 'src/memory/memory.service';

@Injectable()
export class ToolsService {
  private readonly logger = new Logger(ToolsService.name);

  constructor(private readonly memoryService: MemoryService) {}

  private async updateInbox(title: string, content: string) {
    await this.memoryService.appendInbox(title, content);

    const response = `Memory item titled "${title}" has been added to the inbox.`;
    this.logger.debug(`Tool executed: ${response}`);
    return response;
  }

  public getToolMapping(): ToolSet {
    return {
      update_memory: tool({
        description:
          'If the user provides new information that would need to be saved into memory, use this tool to update the inbox with the relevant details.',
        inputSchema: jsonSchema({
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'The title of the memory item',
            },
            content: {
              type: 'string',
              description: 'The content of the memory item',
            },
          },
          required: ['title', 'content'],
        }),
      }),
    };
  }

  public async invokeToolByCall(toolCall: {
    toolCallId: string;
    toolName: string;
    input: unknown;
  }): Promise<string> {
    switch (toolCall.toolName) {
      case 'update_memory': {
        const input = toolCall.input as { title: string; content: string };
        return this.updateInbox(input.title, input.content);
      }
      default:
        throw new Error(`Unknown tool: ${toolCall.toolName}`);
    }
  }
}
