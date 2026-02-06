import { Controller, Post, Logger } from '@nestjs/common';
import { GardenerService, type GardenerResult } from './gardener.service';

@Controller('gardener')
export class GardenerController {
  private readonly logger = new Logger(GardenerController.name);

  constructor(private readonly gardenerService: GardenerService) {}

  @Post('run')
  async run(): Promise<GardenerResult> {
    this.logger.log('Received request to run gardener');
    const result = await this.gardenerService.run();
    this.logger.log(
      `Gardener completed: ${result.filesUpdated.length} updated, ${result.filesCreated.length} created`,
    );
    return result;
  }
}
