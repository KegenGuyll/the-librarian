import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { from, type Observable } from 'rxjs';
import type { MessageEvent } from '@nestjs/common';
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
  @Header('Content-Type', 'text/event-stream')
  @Header('Cache-Control', 'no-cache')
  @Header('Connection', 'keep-alive')
  streamChat(@Body() body: ChatRequest): Observable<MessageEvent> {
    return from(this.chatService.streamChat(body));
  }

  @Get('manifest')
  async getManifest(): Promise<ManifestEntry[]> {
    return this.memoryService.getManifest();
  }
}
