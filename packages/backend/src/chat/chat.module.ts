import { Module } from '@nestjs/common';
import { MemoryModule } from '../memory/memory.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { RouterService } from './router.service';
import { ToolsModule } from 'src/tools/tools.module';

@Module({
  imports: [MemoryModule, ToolsModule],
  controllers: [ChatController],
  providers: [ChatService, RouterService],
})
export class ChatModule {}
