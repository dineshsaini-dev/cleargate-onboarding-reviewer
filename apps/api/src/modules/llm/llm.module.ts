import { Module } from '@nestjs/common';
import type { AppConfig } from '../../config/app-config.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { LlmProvider } from './llm-provider.js';
import { MockLlmProvider } from './mock-llm-provider.js';

const PROVIDERS: Record<AppConfig['LLM_PROVIDER'], new () => LlmProvider> = {
  mock: MockLlmProvider,
};

@Module({
  providers: [
    {
      provide: LlmProvider,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new PROVIDERS[config.LLM_PROVIDER](),
    },
  ],
  exports: [LlmProvider],
})
export class LlmModule {}
