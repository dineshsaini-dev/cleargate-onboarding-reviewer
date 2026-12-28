import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { CasesModule } from './modules/cases/index.js';
import { ReviewModule } from './modules/review/index.js';

@Module({ imports: [ConfigModule, ClockModule, DatabaseModule, CasesModule, ReviewModule] })
export class AppModule {}
