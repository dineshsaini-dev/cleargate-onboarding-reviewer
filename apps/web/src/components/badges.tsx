import type { FinalOutcome, Outcome, RunState, Severity } from '@cleargate/contracts';
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Info,
  LoaderCircle,
  type LucideIcon,
  OctagonAlert,
  OctagonX,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import styles from './ui.module.css';

export type Tone = 'approve' | 'refer' | 'reject' | 'neutral' | 'active';

export interface BadgeStyle {
  tone: Tone;
  icon: LucideIcon;
  label: string;
  spinning?: boolean;
}

const ICON_SIZE = 14;

/** A status always has an icon and a word, never colour alone. */
export function Badge({ tone, icon: Icon, label, spinning = false }: BadgeStyle) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      <Icon size={ICON_SIZE} aria-hidden className={spinning ? styles.spin : undefined} />
      {label}
    </span>
  );
}

const OUTCOMES: Record<Outcome, BadgeStyle> = {
  APPROVE: { tone: 'approve', icon: CircleCheck, label: 'Approve' },
  REFER: { tone: 'refer', icon: TriangleAlert, label: 'Refer' },
  REJECT: { tone: 'reject', icon: OctagonX, label: 'Reject' },
};

const FINAL_LABELS: Record<FinalOutcome, string> = { APPROVE: 'Approved', REJECT: 'Rejected' };

const SEVERITIES: Record<Severity, BadgeStyle> = {
  CRITICAL: { tone: 'reject', icon: OctagonAlert, label: 'Critical' },
  HIGH: { tone: 'refer', icon: TriangleAlert, label: 'High' },
  MEDIUM: { tone: 'refer', icon: CircleAlert, label: 'Medium' },
  LOW: { tone: 'neutral', icon: Info, label: 'Low' },
};

const working = { tone: 'active', icon: LoaderCircle, spinning: true } as const;

const STATES: Record<RunState, BadgeStyle> = {
  CREATED: { ...working, label: 'Starting' },
  ANALYSING: { ...working, label: 'Analysing' },
  RECOMMENDING: { ...working, label: 'Recommending' },
  POLICY_CHECK: { ...working, label: 'Checking policy' },
  AWAITING_HUMAN: { tone: 'refer', icon: UserRound, label: 'Waiting for human' },
  COMPLETED: { tone: 'neutral', icon: CircleCheck, label: 'Completed' },
  FAILED: { tone: 'reject', icon: OctagonX, label: 'Failed' },
};

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  return <Badge {...OUTCOMES[outcome]} />;
}

export function FinalOutcomeBadge({ outcome }: { outcome: FinalOutcome }) {
  return <Badge {...OUTCOMES[outcome]} label={FINAL_LABELS[outcome]} />;
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge {...SEVERITIES[severity]} />;
}

export function StateBadge({ state }: { state: RunState | undefined }) {
  return state === undefined ? (
    <Badge tone="neutral" icon={CircleDashed} label="Not reviewed" />
  ) : (
    <Badge {...STATES[state]} />
  );
}
