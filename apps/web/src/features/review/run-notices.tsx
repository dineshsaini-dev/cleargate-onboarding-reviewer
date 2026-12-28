import type { RunDetailResponse } from '@cleargate/contracts';
import { FlaskConical, OctagonX, TriangleAlert } from 'lucide-react';
import { Notice } from '../../components/ui.js';
import { humanise } from '../../lib/format.js';
import { AGENT_LABELS } from '../../lib/labels.js';
import { incompleteAgents } from './pipeline-steps.js';

export function RunNotices({ run }: { run: RunDetailResponse }) {
  const { simulation } = run.caseSnapshot;
  const incomplete = incompleteAgents(run).map((agent) => AGENT_LABELS[agent]);
  return (
    <>
      {run.failureReason !== null && (
        <Notice tone="reject" icon={OctagonX} title="This review failed.">
          <p>{run.failureReason}</p>
        </Notice>
      )}
      {incomplete.length > 0 && (
        <Notice
          tone="refer"
          icon={TriangleAlert}
          title={`Analysis is incomplete: ${incomplete.join(', ')}.`}
        >
          <p>The other results are still shown. The case is never approved automatically.</p>
        </Notice>
      )}
      {simulation !== undefined && (
        <Notice tone="neutral" icon={FlaskConical} title="Simulated failure">
          <p>
            This case makes the {AGENT_LABELS[simulation.agent].toLowerCase()} agent fail on
            purpose: {humanise(simulation.behaviour).toLowerCase()}.
          </p>
        </Notice>
      )}
    </>
  );
}
