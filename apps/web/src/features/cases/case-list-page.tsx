import type { CaseListItem, RunSummary } from '@cleargate/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCases } from '../../api/queries.js';
import { FinalOutcomeBadge, OutcomeBadge, StateBadge } from '../../components/badges.js';
import {
  Button,
  EmptyMessage,
  Field,
  LoadError,
  LoadingMessage,
  Panel,
} from '../../components/ui.js';
import ui from '../../components/ui.module.css';
import { formatDateTime } from '../../lib/format.js';
import { isWorking } from '../../lib/run-state.js';
import styles from './case-list.module.css';
import { NewCaseDialog } from './new-case-dialog.js';

type StatusFilter = 'ALL' | 'NOT_REVIEWED' | 'WORKING' | 'AWAITING_HUMAN' | 'COMPLETED' | 'FAILED';

const STATUS_FILTERS: Record<StatusFilter, string> = {
  ALL: 'All cases',
  NOT_REVIEWED: 'Not reviewed',
  WORKING: 'In progress',
  AWAITING_HUMAN: 'Waiting for human',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};

function statusOf({ latestRun }: CaseListItem): Exclude<StatusFilter, 'ALL'> {
  if (latestRun === null) {
    return 'NOT_REVIEWED';
  }
  switch (latestRun.state) {
    case 'AWAITING_HUMAN':
    case 'COMPLETED':
    case 'FAILED':
      return latestRun.state;
    default:
      return 'WORKING';
  }
}

function matchesSearch({ reference, applicantName }: CaseListItem, search: string): boolean {
  return `${reference} ${applicantName}`.toLowerCase().includes(search.trim().toLowerCase());
}

function Outcome({ run }: { run: RunSummary | null }) {
  if (run?.finalOutcome != null) {
    return <FinalOutcomeBadge outcome={run.finalOutcome} />;
  }
  if (run?.policyOutcome != null) {
    return (
      <span className={styles.outcome}>
        <OutcomeBadge outcome={run.policyOutcome} />
        <span className={styles.muted}>proposed</span>
      </span>
    );
  }
  return (
    <span className={styles.muted}>
      {run !== null && isWorking(run.state) ? 'In progress' : 'None yet'}
    </span>
  );
}

function CaseTable({ cases }: { cases: CaseListItem[] }) {
  return (
    <table className={ui.table}>
      <thead>
        <tr>
          <th scope="col">Reference</th>
          <th scope="col">Applicant</th>
          <th scope="col">State</th>
          <th scope="col">Outcome</th>
          <th scope="col">Last updated</th>
        </tr>
      </thead>
      <tbody>
        {cases.map((item) => (
          <tr key={item.id} className={styles.row}>
            <td data-label="Reference">
              <Link to={`/cases/${item.id}`} className={styles.reference}>
                {item.reference}
              </Link>
            </td>
            <td data-label="Applicant">{item.applicantName}</td>
            <td data-label="State">
              <span>
                <StateBadge state={item.latestRun?.state} />
              </span>
            </td>
            <td data-label="Outcome">
              <Outcome run={item.latestRun} />
            </td>
            <td data-label="Last updated">{formatDateTime(item.updatedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Counts({ cases }: { cases: CaseListItem[] }) {
  const count = (status: StatusFilter) => cases.filter((item) => statusOf(item) === status).length;
  return (
    <dl className={styles.counts}>
      {(['AWAITING_HUMAN', 'COMPLETED', 'FAILED'] as const).map((status) => (
        <div key={status}>
          <dt>{STATUS_FILTERS[status]}</dt>
          <dd>{count(status)}</dd>
        </div>
      ))}
    </dl>
  );
}

function CaseBrowser({ cases }: { cases: CaseListItem[] }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const visible = cases.filter(
    (item) => (status === 'ALL' || statusOf(item) === status) && matchesSearch(item, search),
  );
  return (
    <Panel title="All cases" note={`Showing ${visible.length} of ${cases.length}`}>
      <div className={styles.filters}>
        <Field label="Search">
          {(control) => (
            <input
              {...control}
              type="search"
              value={search}
              placeholder="Reference or applicant"
              onChange={(event) => {
                setSearch(event.target.value);
              }}
            />
          )}
        </Field>
        <Field label="Status">
          {(control) => (
            <select
              {...control}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as StatusFilter);
              }}
            >
              {Object.entries(STATUS_FILTERS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {visible.length > 0 ? (
        <CaseTable cases={visible} />
      ) : (
        <EmptyMessage>
          <p>No case matches this search and status.</p>
          <Button
            onClick={() => {
              setSearch('');
              setStatus('ALL');
            }}
          >
            Show all cases
          </Button>
        </EmptyMessage>
      )}
    </Panel>
  );
}

export function CaseListPage() {
  const [isCreating, setIsCreating] = useState(false);
  const query = useCases();
  const cases = query.data?.cases;
  const newCaseButton = (
    <Button
      variant="primary"
      icon={Plus}
      onClick={() => {
        setIsCreating(true);
      }}
    >
      New case
    </Button>
  );
  return (
    <div className={styles.page}>
      <title>Cases | ClearGate</title>
      <div className={styles.heading}>
        <h1>Onboarding cases</h1>
        {newCaseButton}
      </div>
      {query.isError && (
        <LoadError
          error={query.error}
          busy={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
      {query.isPending && <LoadingMessage>Loading cases</LoadingMessage>}
      {cases !== undefined && cases.length > 0 && (
        <>
          <Counts cases={cases} />
          <CaseBrowser cases={cases} />
        </>
      )}
      {cases?.length === 0 && (
        <Panel title="All cases">
          <EmptyMessage>
            <p>There are no cases yet. Create one, or load the sample cases with the seed script.</p>
          </EmptyMessage>
        </Panel>
      )}
      {isCreating && (
        <NewCaseDialog
          onClose={() => {
            setIsCreating(false);
          }}
        />
      )}
    </div>
  );
}
