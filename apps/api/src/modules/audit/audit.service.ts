import { type AuditEventType, AuditEventTypeSchema, type AuditEventView } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

export interface NewAuditEvent {
  runId: string;
  eventType: AuditEventType;
  actor: string;
  agentVersion?: string;
  promptVersion?: string;
  inputHash?: string;
  result?: string;
  reason?: string | undefined;
}

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  /** Takes the caller's transaction, so an event exists only if the change it records does. */
  async append(tx: Prisma.TransactionClient, event: NewAuditEvent): Promise<void> {
    await tx.auditEvent.create({
      data: { ...event, reason: event.reason ?? null, occurredAt: this.clock.now() },
    });
  }

  async listForRun(runId: string): Promise<AuditEventView[]> {
    const events = await this.prisma.auditEvent.findMany({
      where: { runId },
      orderBy: { sequence: 'asc' },
    });
    return events.map((event) => ({
      id: event.id,
      eventType: AuditEventTypeSchema.parse(event.eventType),
      actor: event.actor,
      agentVersion: event.agentVersion,
      promptVersion: event.promptVersion,
      inputHash: event.inputHash,
      result: event.result,
      reason: event.reason,
      occurredAt: event.occurredAt.toISOString(),
    }));
  }
}
