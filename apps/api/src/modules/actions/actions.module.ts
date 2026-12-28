import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/index.js';
import { ActionService } from './action.service.js';

@Module({ imports: [AuditModule], providers: [ActionService], exports: [ActionService] })
export class ActionsModule {}
