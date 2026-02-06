import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { join } from 'node:path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AiModule } from './ai/ai.module';
import { ChatModule } from './chat/chat.module';
import { MemoryModule } from './memory/memory.module';
import { ToolsModule } from './tools/tools.module';
import { GardenerModule } from './gardener/gardener.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        join(process.cwd(), '.env'),
        join(process.cwd(), '../..', '.env'),
      ],
    }),
    AiModule,
    MemoryModule,
    ChatModule,
    ToolsModule,
    GardenerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
