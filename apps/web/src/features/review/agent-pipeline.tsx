import type { AgentExecutionView, RunDetailResponse } from '@cleargate/contracts';
import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  Clock,
  LoaderCircle,
  OctagonX,
  TriangleAlert,
} from 'lucide-react';
import { Badge, type BadgeStyle } from '../../components/badges.js';
import { Panel } from '../../components/ui.js';
import { formatDuration, humanise } from '../../lib/format.js';
import { AGENT_LABELS } from '../../lib/labels.js';
import {
  agentStep,
  type PipelineStep,
  policyStep,
  SPECIALISTS,
  type StepStatus,
} from './pipeline-steps.js';
import styles from './review.module.css';

const STATUS_BADGES: Record<StepStatus, BadgeStyle> = {
  WAITING: { tone: 'neutral', icon: Clock, label: 'Waiting' },
  RUNNING: { tone: 'active', icon: LoaderCircle, label: 'Running', spinning: true },
  RETRYING: { tone: 'refer', icon: TriangleAlert, label: 'Attempt failed' },
  SUCCESS: { tone: 'approve', icon: CircleCheck, label: 'Succeeded' },
  PARTIAL: { tone: 'refer', icon: TriangleAlert, label: 'Partial' },
  FAILED: { tone: 'reject', icon: OctagonX, label: 'Failed' },
  NOT_RUN: { tone: 'neutral', icon: CircleDashed, label: 'Did not run' },
};

function Attempt({ execution }: { execution: AgentExecutionView }) {
  const { attempt, status, durationMs, error, missing } = execution;
  const detail = error?.message ?? (missing.length > 0 ? `Missing: ${missing.join('; ')}` : '');
  return (
    <li>
      Attempt {attempt}: {humanise(status)}, {formatDuration(durationMs)}. {detail}
    </li>
  );
}

function Step({ name, step }: { name: string; step: PipelineStep }) {
  const { status, attempts, durationMs } = step;
  const needsDetails = attempts.some((attempt) => attempt.status !== 'SUCCESS');
  return (
    <article className={styles.step}>
      <div className={styles.stepHeader}>
        <h3>{name}</h3>
        <Badge {...STATUS_BADGES[status]} />
      </div>
      {durationMs !== null && (
        <div className={styles.stepFacts}>
          <span>{formatDuration(durationMs)}</span>
          {/* The PolicyGate is plain code. It runs once and has nothing to retry. */}
          <span>{attempts.length > 1 ? `${attempts.length} attempts` : '1 attempt'}</span>
        </div>
      )}
      {needsDetails && (
        <ol className={styles.attempts}>
          {attempts.map((execution) => (
            <Attempt key={execution.attempt} execution={execution} />
          ))}
        </ol>
      )}
    </article>
  );
}

const ARROW_SIZE = 16;

export function AgentPipeline({ run }: { run: RunDetailResponse }) {
  return (
    <Panel title="Agent pipeline" note="The first three agents run in parallel">
      <div className={styles.pipeline}>
        <div className={styles.parallel}>
          {SPECIALISTS.map((agent) => (
            <Step key={agent} name={AGENT_LABELS[agent]} step={agentStep(run, agent)} />
          ))}
        </div>
        <ArrowRight size={ARROW_SIZE} aria-hidden />
        <Step name={AGENT_LABELS.RECOMMENDATION} step={agentStep(run, 'RECOMMENDATION')} />
        <ArrowRight size={ARROW_SIZE} aria-hidden />
        <Step name="PolicyGate" step={policyStep(run)} />
      </div>
    </Panel>
  );
}
