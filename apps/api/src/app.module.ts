import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';

@Module({ imports: [ConfigModule, ClockModule, DatabaseModule] })
export class AppModule {}
