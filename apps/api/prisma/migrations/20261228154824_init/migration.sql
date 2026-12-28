-- CreateEnum
CREATE TYPE "RunState" AS ENUM ('CREATED', 'ANALYSING', 'RECOMMENDING', 'POLICY_CHECK', 'AWAITING_HUMAN', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "RunMode" AS ENUM ('HUMAN_APPROVAL_REQUIRED', 'HUMAN_ON_EXCEPTION');

-- CreateEnum
CREATE TYPE "Outcome" AS ENUM ('APPROVE', 'REFER', 'REJECT');

-- CreateEnum
CREATE TYPE "AgentName" AS ENUM ('DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR', 'RECOMMENDATION');

-- CreateEnum
CREATE TYPE "AgentStatus" AS ENUM ('SUCCESS', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "DecisionSource" AS ENUM ('POLICY', 'HUMAN');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('OPEN_ACCOUNT', 'CLOSE_APPLICATION');

-- CreateTable
CREATE TABLE "OnboardingCase" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OnboardingCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewRun" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "mode" "RunMode" NOT NULL,
    "state" "RunState" NOT NULL DEFAULT 'CREATED',
    "caseSnapshot" JSONB NOT NULL,
    "recommendation" JSONB,
    "policyOutcome" "Outcome",
    "policyReasons" JSONB,
    "failureReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ReviewRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentExecution" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "agent" "AgentName" NOT NULL,
    "attempt" INTEGER NOT NULL,
    "status" "AgentStatus" NOT NULL,
    "output" JSONB,
    "missing" TEXT[],
    "error" JSONB,
    "agentVersion" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AgentExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decision" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "outcome" "Outcome" NOT NULL,
    "source" "DecisionSource" NOT NULL,
    "reviewerName" TEXT,
    "reason" TEXT NOT NULL,
    "decidedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionExecution" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "type" "ActionType" NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "executedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ActionExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "sequence" BIGSERIAL NOT NULL,
    "runId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "agentVersion" TEXT,
    "promptVersion" TEXT,
    "inputHash" TEXT,
    "result" TEXT,
    "reason" TEXT,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingCase_reference_key" ON "OnboardingCase"("reference");

-- CreateIndex
CREATE INDEX "ReviewRun_caseId_createdAt_idx" ON "ReviewRun"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "ReviewRun_state_idx" ON "ReviewRun"("state");

-- CreateIndex
CREATE UNIQUE INDEX "AgentExecution_runId_agent_attempt_key" ON "AgentExecution"("runId", "agent", "attempt");

-- CreateIndex
CREATE UNIQUE INDEX "Decision_runId_key" ON "Decision"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "ActionExecution_runId_key" ON "ActionExecution"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "ActionExecution_idempotencyKey_key" ON "ActionExecution"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "AuditEvent_sequence_key" ON "AuditEvent"("sequence");

-- CreateIndex
CREATE INDEX "AuditEvent_runId_sequence_idx" ON "AuditEvent"("runId", "sequence");

-- AddForeignKey
ALTER TABLE "ReviewRun" ADD CONSTRAINT "ReviewRun_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "OnboardingCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentExecution" ADD CONSTRAINT "AgentExecution_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReviewRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReviewRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionExecution" ADD CONSTRAINT "ActionExecution_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReviewRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReviewRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Raw SQL that Prisma cannot express. Check that later migrations do not drop it.

-- The audit log is append-only.
CREATE FUNCTION reject_audit_event_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditEvent is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_event_append_only
BEFORE UPDATE OR DELETE ON "AuditEvent"
FOR EACH ROW EXECUTE FUNCTION reject_audit_event_change();

-- A case can have only one open run.
CREATE UNIQUE INDEX "ReviewRun_one_open_run_per_case"
ON "ReviewRun" ("caseId")
WHERE "state" NOT IN ('COMPLETED', 'FAILED');
