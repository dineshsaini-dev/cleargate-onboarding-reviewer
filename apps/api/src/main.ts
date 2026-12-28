import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureHttp } from './common/configure-http.js';
import type { AppConfig } from './config/app-config.js';
import { APP_CONFIG } from './config/config.module.js';
import { loadEnvFile } from './config/load-env-file.js';

loadEnvFile();

const app = await NestFactory.create<NestExpressApplication>(AppModule);
configureHttp(app);
app.enableShutdownHooks();
await app.listen(app.get<AppConfig>(APP_CONFIG).API_PORT);
