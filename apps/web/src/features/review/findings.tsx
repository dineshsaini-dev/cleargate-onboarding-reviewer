import { type RunDetailResponse, SeveritySchema } from '@cleargate/contracts';
import { Crosshair } from 'lucide-react';
import { SeverityBadge } from '../../components/badges.js';
import { EmptyMessage, Panel } from '../../components/ui.js';
import { formatPercent, humanise } from '../../lib/format.js';
import { AGENT_LABELS, describePath } from '../../lib/labels.js';
import { isWorking } from '../../lib/run-state.js';
import styles from './review.module.css';

type RunFinding = RunDetailResponse['findings'][number];

const ICON_SIZE = 14;

/** The schema lists severities from lowest to highest. */
function bySeverity(a: RunFinding, b: RunFinding): number {
  const order = SeveritySchema.options;
  return order.indexOf(b.severity) - order.indexOf(a.severity);
}

export function Findings({
  run,
  onShowEvidence,
}: {
  run: RunDetailResponse;
  onShowEvidence: (path: string) => void;
}) {
  const findings = [...run.findings].sort(bySeverity);
  return (
    <Panel title={`Findings (${findings.length})`} note="Select evidence to see it in the case data">
      {findings.length === 0 && (
        <EmptyMessage>
          <p>{isWorking(run.state) ? 'No findings so far.' : 'The agents that finished reported no findings.'}</p>
        </EmptyMessage>
      )}
      {findings.map((finding) => (
        <article key={finding.id} className={styles.finding}>
          <div>
            <SeverityBadge severity={finding.severity} />
          </div>
          <div className={styles.findingBody}>
            <h3>{humanise(finding.code)}</h3>
            <p>{finding.rationale}</p>
            <p className={styles.findingMeta}>
              {AGENT_LABELS[finding.agent]} agent, confidence {formatPercent(finding.confidence)}
            </p>
            <div className={styles.evidence}>
              {finding.evidence.map((path) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => {
                    onShowEvidence(path);
                  }}
                >
                  <Crosshair size={ICON_SIZE} aria-hidden />
                  {describePath(path, run.caseSnapshot)}
                </button>
              ))}
            </div>
          </div>
        </article>
      ))}
    </Panel>
  );
}
