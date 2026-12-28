import type { CaseDetailResponse, RunDetailResponse } from '@cleargate/contracts';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useCase, useDecide, useRun } from '../../api/queries.js';
import { EmptyMessage, LoadError, LoadingMessage, Notice, Panel, Tabs } from '../../components/ui.js';
import { AgentPipeline } from './agent-pipeline.js';
import { AuditLog } from './audit-log.js';
import { CaseData } from './case-data.js';
import { CaseHeader } from './case-header.js';
import { DecisionPanel } from './decision-panel.js';
import { DecisionStrip } from './decision-strip.js';
import { revealField } from './evidence.js';
import { Findings } from './findings.js';
import { Reasons } from './reasons.js';
import styles from './review.module.css';
import { RunNotices } from './run-notices.js';

const TABS = [
  { id: 'review', label: 'Review' },
  { id: 'audit', label: 'Audit log' },
] as const;

/** Outlives the form, so the result stays visible where the decision was made. */
function DecisionArea({ run }: { run: RunDetailResponse }) {
  const decide = useDecide(run.caseId, run.id);
  if (run.state === 'AWAITING_HUMAN' && run.policy !== null) {
    return <DecisionPanel decide={decide} policyOutcome={run.policy.outcome} />;
  }
  if (decide.isSuccess) {
    return (
      <Notice tone="approve" icon={CircleCheck} title="Your decision is recorded.">
        <p>
          {decide.data.decision?.outcome === 'APPROVE'
            ? 'The application is approved and the account is opened (simulated).'
            : 'The application is rejected and closed (simulated).'}
        </p>
      </Notice>
    );
  }
  if (decide.isError) {
    return (
      <Notice tone="refer" icon={TriangleAlert} title="Your decision was not recorded." urgent>
        <p>Another reviewer decided first. Their decision is shown above.</p>
      </Notice>
    );
  }
  return null;
}

function ReviewTab({ run }: { run: RunDetailResponse }) {
  const [highlighted, setHighlighted] = useState<string | null>(null);
  return (
    <div className={styles.columns}>
      <div className={styles.stack}>
        <AgentPipeline run={run} />
        <Reasons run={run} />
        <Findings
          run={run}
          onShowEvidence={(path) => {
            setHighlighted(path);
            revealField(path);
          }}
        />
      </div>
      <div className={`${styles.stack} ${styles.side}`}>
        <DecisionArea run={run} />
        <CaseData content={run.caseSnapshot} highlighted={highlighted} />
      </div>
    </div>
  );
}

function RunView({ run }: { run: RunDetailResponse }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('review');
  return (
    <>
      <RunNotices run={run} />
      <DecisionStrip run={run} />
      <div>
        <Tabs label="Review details" items={TABS} selected={tab} onSelect={setTab}>
          {tab === 'review' ? (
            <ReviewTab run={run} />
          ) : (
            <div className={styles.stack}>
              <AuditLog run={run} />
            </div>
          )}
        </Tabs>
      </div>
    </>
  );
}

function NotReviewedView({ caseDetail }: { caseDetail: CaseDetailResponse }) {
  return (
    <div className={styles.columns}>
      <Panel title="Review">
        <EmptyMessage>
          <p>This case has not been reviewed yet. Choose a mode, then select Run review.</p>
        </EmptyMessage>
      </Panel>
      <CaseData content={caseDetail.content} highlighted={null} />
    </div>
  );
}

function CaseView({ caseDetail }: { caseDetail: CaseDetailResponse }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const latest = caseDetail.runs[0];
  const requested = caseDetail.runs.find(({ id }) => id === searchParams.get('run'));
  const selected = requested ?? latest;
  const runQuery = useRun(selected?.id);
  const run = runQuery.data;

  return (
    <div className={styles.page}>
      <title>{`${caseDetail.reference} | ClearGate`}</title>
      <CaseHeader
        caseDetail={caseDetail}
        latestState={latest?.state}
        selectedRun={run ?? selected}
        onSelectRun={(runId) => {
          setSearchParams(runId === null ? {} : { run: runId }, { replace: true });
        }}
      />
      {runQuery.isError && (
        <LoadError
          error={runQuery.error}
          busy={runQuery.isFetching}
          onRetry={() => {
            void runQuery.refetch();
          }}
        />
      )}
      {selected === undefined && <NotReviewedView caseDetail={caseDetail} />}
      {selected !== undefined && runQuery.isPending && (
        <LoadingMessage>Loading review</LoadingMessage>
      )}
      {run !== undefined && <RunView key={run.id} run={run} />}
    </div>
  );
}

export function CaseDetailPage() {
  const { caseId = '' } = useParams();
  const query = useCase(caseId);
  if (query.data !== undefined) {
    return <CaseView caseDetail={query.data} />;
  }
  if (query.isError) {
    return (
      <div className={styles.page}>
        <Link to="/">All cases</Link>
        <LoadError
          error={query.error}
          busy={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </div>
    );
  }
  return <LoadingMessage>Loading case</LoadingMessage>;
}
