import type { RunDetailResponse } from '@cleargate/contracts';
import { Panel } from '../../components/ui.js';
import styles from './review.module.css';

export function Reasons({ run }: { run: RunDetailResponse }) {
  const { recommendation, policy } = run;
  if (policy === null) {
    return null;
  }
  return (
    <Panel title="Why this outcome" note="Internal. Do not share with the customer.">
      <div className={styles.reasons}>
        <div>
          <h3>AI recommendation</h3>
          {recommendation === null ? (
            <p>The Recommendation Agent did not produce a result.</p>
          ) : (
            <ul className={styles.reasonList}>
              {recommendation.reasons.map(({ text }) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3>Policy result</h3>
          <ul className={styles.reasonList}>
            {policy.reasons.map(({ code, message, findingIds }) => (
              <li key={`${code}-${message}-${findingIds.join()}`}>{message}</li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}
