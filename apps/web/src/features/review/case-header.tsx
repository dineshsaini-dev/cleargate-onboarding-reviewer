import {
  type CaseDetailResponse,
  type RunMode,
  RunModeSchema,
  type RunState,
  type RunSummary,
} from '@cleargate/contracts';
import { ArrowLeft, CircleAlert, Play } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { useStartRun } from '../../api/queries.js';
import { StateBadge } from '../../components/badges.js';
import { Button, Field, Notice } from '../../components/ui.js';
import { formatDateTime } from '../../lib/format.js';
import { MODE_LABELS } from '../../lib/labels.js';
import { isOpen } from '../../lib/run-state.js';
import styles from './review.module.css';

const ICON_SIZE = 14;

function whyBlocked(state: RunState | undefined): string | undefined {
  if (state === undefined || !isOpen(state)) {
    return undefined;
  }
  return state === 'AWAITING_HUMAN'
    ? 'A new review can start once the open one has a decision.'
    : 'A new review can start once the current one has finished.';
}

interface CaseHeaderProps {
  caseDetail: CaseDetailResponse;
  latestState: RunState | undefined;
  selectedRun: Pick<RunSummary, 'id' | 'state' | 'mode'> | undefined;
  onSelectRun: (runId: string | null) => void;
}

export function CaseHeader({
  caseDetail,
  latestState,
  selectedRun,
  onSelectRun,
}: CaseHeaderProps) {
  const { id, reference, content, runs } = caseDetail;
  const [mode, setMode] = useState<RunMode>('HUMAN_APPROVAL_REQUIRED');
  const startRun = useStartRun(id);
  const blockedReason = whyBlocked(latestState);
  const blockedId = useId();

  return (
    <>
      <Link to="/" className={styles.back}>
        <ArrowLeft size={ICON_SIZE} aria-hidden />
        All cases
      </Link>
      <div className={styles.header}>
        <div className={styles.identity}>
          <h1>{content.customerProfile.fullName}</h1>
          <div className={styles.meta}>
            <span>{reference}</span>
            <StateBadge state={selectedRun?.state} />
            {selectedRun !== undefined && <span>{MODE_LABELS[selectedRun.mode]}</span>}
          </div>
        </div>
        <div className={styles.controls}>
          {runs.length > 1 && (
            <div className={styles.runField}>
              <Field label="Showing review">
                {(control) => (
                  <select
                    {...control}
                    value={selectedRun?.id}
                    onChange={(event) => {
                      onSelectRun(event.target.value);
                    }}
                  >
                    {runs.map((run, index) => (
                      <option key={run.id} value={run.id}>
                        {runs.length - index}. {formatDateTime(run.createdAt)}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          )}
          <div className={styles.modeField}>
            <Field label="Mode for the next review">
              {(control) => (
                <select
                  {...control}
                  value={mode}
                  onChange={(event) => {
                    setMode(RunModeSchema.parse(event.target.value));
                  }}
                >
                  {RunModeSchema.options.map((option) => (
                    <option key={option} value={option}>
                      {MODE_LABELS[option]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Button
            variant="primary"
            icon={Play}
            busy={startRun.isPending}
            disabled={blockedReason !== undefined}
            aria-describedby={blockedReason === undefined ? undefined : blockedId}
            onClick={() => {
              startRun.mutate(mode, {
                onSuccess: () => {
                  onSelectRun(null);
                },
              });
            }}
          >
            {startRun.isPending ? 'Starting review' : 'Run review'}
          </Button>
        </div>
      </div>
      {blockedReason !== undefined && (
        <p id={blockedId} className={styles.blocked}>
          {blockedReason}
        </p>
      )}
      {startRun.error !== null && (
        <Notice tone="reject" icon={CircleAlert} title={startRun.error.message} urgent />
      )}
    </>
  );
}
