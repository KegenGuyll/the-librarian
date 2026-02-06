import { Module } from '@nestjs/common';
import { GardenerService } from './gardener.service';
import { GardenerController } from './gardener.controller';
import { MemoryModule } from 'src/memory/memory.module';
import { AiModule } from 'src/ai/ai.module';

@Module({
  imports: [MemoryModule, AiModule],
  providers: [GardenerService],
  controllers: [GardenerController]
})
export class GardenerModule {}
