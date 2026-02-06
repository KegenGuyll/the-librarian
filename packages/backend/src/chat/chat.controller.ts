import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { ChatRequest, ManifestEntry } from '@the-librarian/shared';
import { ChatService } from './chat.service';
import { MemoryService } from '../memory/memory.service';

@Controller()
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly memoryService: MemoryService,
  ) {}

  @Post('chat')
  async streamChat(
    @Body() body: ChatRequest,
    @Res() res: Response,
  ): Promise<void> {
    console.log(body)
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering in nginx

    // Stream the chat response
    try {
      for await (const event of this.chatService.streamChat(body)) {
        const dataStr = JSON.stringify(event.data);
        res.write(`data: ${dataStr}\n\n`);
      }
      console.log('[SSE] Stream complete');
    } catch (error) {
      console.error('[SSE] Streaming error:', error);
    } finally {
      res.end();
    }
  }

  @Get('manifest')
  async getManifest(): Promise<ManifestEntry[]> {
    return this.memoryService.getManifest();
  }
}
