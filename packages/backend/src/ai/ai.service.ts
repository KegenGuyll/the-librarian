import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createOpenRouter,
  type OpenRouterProvider,
} from '@openrouter/ai-sdk-provider';
import { generateText, streamText } from 'ai';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly provider: OpenRouterProvider;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENROUTER_API_KEY');
    if (!apiKey) {
      this.logger.warn('OPENROUTER_API_KEY is not set. AI calls will fail.');
    }
    this.provider = createOpenRouter({ apiKey: apiKey ?? '' });
  }

  getModelFromEnv(
    envKey: string,
    fallback: string,
  ): Parameters<typeof generateText>[0]['model'] {
    const modelId = this.configService.get<string>(envKey) ?? fallback;
    return this.provider(modelId);
  }

  async runGenerateText(
    options: Parameters<typeof generateText>[0],
  ): Promise<{ text: string }> {
    const result = await generateText(options);
    return { text: result.text };
  }

  runStreamText(options: Parameters<typeof streamText>[0]): {
    textStream: AsyncIterable<string>;
  } {
    const result = streamText(options);
    return { textStream: result.textStream };
  }
}
