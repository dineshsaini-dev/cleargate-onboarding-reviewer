import {
  DecisionRequestSchema,
  type FinalOutcome,
  type Outcome,
  toFieldErrors,
} from '@cleargate/contracts';
import { CircleAlert, CircleCheck, OctagonX, TriangleAlert } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';
import { ApiError } from '../../api/client.js';
import type { useDecide } from '../../api/queries.js';
import { Button, Field, Notice, Panel } from '../../components/ui.js';
import { humanise } from '../../lib/format.js';
import { useReviewer } from '../../lib/reviewer.js';
import styles from './review.module.css';

const ICON_SIZE = 16;
const REASON_ROWS = 4;

const CHOICES = [
  { outcome: 'APPROVE', label: 'Approve', icon: CircleCheck },
  { outcome: 'REJECT', label: 'Reject', icon: OctagonX },
] as const;

const CONSEQUENCES: Record<FinalOutcome, string> = {
  APPROVE: 'This opens the account (simulated) and cannot be undone.',
  REJECT: 'This closes the application (simulated) and cannot be undone.',
};

export function DecisionPanel({
  decide,
  policyOutcome,
}: {
  decide: ReturnType<typeof useDecide>;
  policyOutcome: Outcome;
}) {
  const { name, setName } = useReviewer();
  const [outcome, setOutcome] = useState<FinalOutcome | null>(null);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());

  function showErrors(fieldErrors: { path: string; message: string }[]) {
    setErrors(new Map(fieldErrors.map(({ path, message }) => [path, message])));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = DecisionRequestSchema.safeParse({
      outcome: outcome ?? undefined,
      reviewerName: name,
      reason,
    });
    if (!request.success) {
      showErrors(toFieldErrors(request.error));
      return;
    }
    setErrors(new Map());
    decide.mutate(request.data, {
      onError: (error) => {
        showErrors(error instanceof ApiError ? error.fieldErrors : []);
      },
    });
  }

  const isOverride = outcome === 'APPROVE' && policyOutcome !== 'APPROVE';
  return (
    <Panel title="Your decision">
      <form className={styles.decisionForm} noValidate onSubmit={handleSubmit}>
        <fieldset
          className={styles.choices}
          aria-describedby={errors.has('outcome') ? 'outcome-error' : undefined}
        >
          <legend>Decision</legend>
          {CHOICES.map(({ outcome: choice, label, icon: Icon }) => (
            <label key={choice} className={styles.choice}>
              <input
                type="radio"
                name="outcome"
                value={choice}
                checked={outcome === choice}
                onChange={() => {
                  setOutcome(choice);
                }}
              />
              <Icon size={ICON_SIZE} aria-hidden />
              {label}
            </label>
          ))}
        </fieldset>
        {errors.has('outcome') && outcome === null && (
          <div id="outcome-error">
            <Notice tone="reject" icon={CircleAlert} title="Choose approve or reject." />
          </div>
        )}
        {isOverride && (
          <Notice
            tone="refer"
            icon={TriangleAlert}
            title={`The policy result is ${humanise(policyOutcome)}.`}
          >
            <p>Approving overrides it. Explain why in the reason.</p>
          </Notice>
        )}
        <Field label="Reviewer name" error={errors.get('reviewerName')}>
          {(control) => (
            <input
              {...control}
              value={name}
              autoComplete="off"
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          )}
        </Field>
        <Field
          label="Reason"
          hint="Kept in the audit log. Do not include ID numbers."
          error={errors.get('reason')}
        >
          {(control) => (
            <textarea
              {...control}
              rows={REASON_ROWS}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
              }}
            />
          )}
        </Field>
        {decide.error !== null && (
          <Notice tone="reject" icon={CircleAlert} title={decide.error.message} urgent />
        )}
        {outcome !== null && <p>{CONSEQUENCES[outcome]}</p>}
        <Button type="submit" variant="primary" busy={decide.isPending}>
          {decide.isPending ? 'Saving decision' : 'Record decision'}
        </Button>
      </form>
    </Panel>
  );
}
