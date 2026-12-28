import type { RunDetailResponse } from '@cleargate/contracts';
import { useAuditLog } from '../../api/queries.js';
import { LoadError, LoadingMessage, Panel } from '../../components/ui.js';
import ui from '../../components/ui.module.css';
import { formatExactTime, humanise } from '../../lib/format.js';
import { EVENT_LABELS } from '../../lib/labels.js';
import styles from './review.module.css';

const HASH_PREFIX_LENGTH = 12;

/** Makes system codes readable. Text that a person typed is never passed through here. */
function readable(systemText: string | null): string {
  return (systemText ?? '')
    .replace(/[A-Z]{2,}(_[A-Z]+)*/g, humanise)
    .replace(' -> ', ' to ')
    .replace('agent:', 'Agent: ');
}

function describeActor(actor: string): string {
  return actor.startsWith('human:') ? actor.replace('human:', 'Human: ') : readable(actor);
}

export function AuditLog({ run }: { run: RunDetailResponse }) {
  const query = useAuditLog(run.id, run.updatedAt);
  return (
    <Panel title="Audit log" note="Internal. Events cannot be changed or deleted.">
      {query.isPending && <LoadingMessage>Loading audit events</LoadingMessage>}
      {query.isError && (
        <LoadError
          error={query.error}
          busy={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
      {query.data !== undefined && (
        <table className={ui.table}>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Event</th>
              <th scope="col">Actor</th>
              <th scope="col">Result</th>
              <th scope="col">Reason</th>
              <th scope="col">Versions and input</th>
            </tr>
          </thead>
          <tbody>
            {query.data.events.map((event) => (
              <tr key={event.id}>
                <td data-label="Time" className={styles.auditTime}>
                  {formatExactTime(event.occurredAt)}
                </td>
                <td data-label="Event">{EVENT_LABELS[event.eventType]}</td>
                <td data-label="Actor">{describeActor(event.actor)}</td>
                <td data-label="Result">{readable(event.result)}</td>
                <td data-label="Reason">
                  {event.eventType === 'POLICY_EVALUATED' ? readable(event.reason) : event.reason}
                </td>
                <td data-label="Versions">
                  {event.inputHash !== null && (
                    <span className={styles.hash} title={event.inputHash}>
                      Agent {event.agentVersion}, {event.promptVersion}, input{' '}
                      {event.inputHash.slice(0, HASH_PREFIX_LENGTH)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
