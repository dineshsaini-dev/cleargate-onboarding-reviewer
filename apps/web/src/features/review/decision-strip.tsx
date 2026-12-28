import type { RunDetailResponse } from '@cleargate/contracts';
import { FinalOutcomeBadge, OutcomeBadge, StateBadge } from '../../components/badges.js';
import { formatDateTime, formatPercent } from '../../lib/format.js';
import { ACTION_LABELS } from '../../lib/labels.js';
import { isWorking } from '../../lib/run-state.js';
import styles from './review.module.css';

function Recommendation({ run }: { run: RunDetailResponse }) {
  if (run.recommendation === null) {
    return <p>{isWorking(run.state) ? 'Not ready yet' : 'No recommendation was produced'}</p>;
  }
  const { outcome, confidence } = run.recommendation;
  return (
    <>
      <OutcomeBadge outcome={outcome} />
      <p>Confidence {formatPercent(confidence)}</p>
    </>
  );
}

function PolicyResult({ run }: { run: RunDetailResponse }) {
  if (run.policy === null) {
    return <p>{isWorking(run.state) ? 'Not ready yet' : 'The policy check did not run'}</p>;
  }
  const isSame = run.recommendation?.outcome === run.policy.outcome;
  return (
    <>
      <OutcomeBadge outcome={run.policy.outcome} />
      <p>
        {isSame ? 'Agrees with the AI recommendation' : 'More cautious than the AI recommendation'}
      </p>
    </>
  );
}

function FinalDecision({ run }: { run: RunDetailResponse }) {
  const { decision, action, state } = run;
  if (decision === null) {
    return state === 'AWAITING_HUMAN' ? <StateBadge state={state} /> : <p>No decision</p>;
  }
  return (
    <>
      <FinalOutcomeBadge outcome={decision.outcome} />
      <p>
        {decision.source === 'HUMAN'
          ? `Decided by ${decision.reviewerName ?? 'a reviewer'}`
          : 'Completed automatically by policy'}
        , {formatDateTime(decision.decidedAt)}
      </p>
      <p>{decision.reason}</p>
      {action !== null && <p>Simulated action: {ACTION_LABELS[action.type]}</p>}
    </>
  );
}

/** Keeps what the AI suggests, what policy allows and what was decided apart. */
export function DecisionStrip({ run }: { run: RunDetailResponse }) {
  return (
    <section className={styles.strip} aria-label="Outcome">
      <div className={styles.stripCell}>
        <h2>AI recommendation</h2>
        <Recommendation run={run} />
      </div>
      <div className={styles.stripCell}>
        <h2>Policy result</h2>
        <PolicyResult run={run} />
      </div>
      <div className={styles.stripCell}>
        <h2>Final decision</h2>
        <FinalDecision run={run} />
      </div>
    </section>
  );
}
