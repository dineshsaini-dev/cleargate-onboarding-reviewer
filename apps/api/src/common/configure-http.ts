import type { NestExpressApplication } from '@nestjs/platform-express';
import { GlobalExceptionFilter } from './global-exception.filter.js';

const MAX_BODY_SIZE = '256kb';

/** Shared by the server and the tests, so tests exercise the real HTTP setup. */
export function configureHttp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');
  app.useBodyParser('json', { limit: MAX_BODY_SIZE });
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.disable('x-powered-by');
}
