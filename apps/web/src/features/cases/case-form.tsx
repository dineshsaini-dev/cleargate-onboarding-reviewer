import {
  AgentNameSchema,
  type DocumentType,
  EmploymentSchema,
  IdentitySchema,
  RiskIndicatorsSchema,
  SimulationSchema,
} from '@cleargate/contracts';
import { CircleAlert, Plus, Trash2 } from 'lucide-react';
import { createContext, type SubmitEvent, use, useRef, useState } from 'react';
import { Button, Field, Notice } from '../../components/ui.js';
import { humanise } from '../../lib/format.js';
import { AGENT_LABELS, DOCUMENT_LABELS, FIELD_LABELS } from '../../lib/labels.js';
import { formToCase } from './form-to-case.js';
import { type CaseSubmission, validateCase } from './case-submission.js';
import styles from './new-case.module.css';

const ErrorsContext = createContext<ReadonlyMap<string, string>>(new Map());

type Option = readonly [value: string, label: string];

const YES_NO: readonly Option[] = [
  ['false', 'No'],
  ['true', 'Yes'],
];
const toOptions = (values: readonly string[]): Option[] =>
  values.map((value) => [value, humanise(value)]);

function labelFor(path: string): string {
  return FIELD_LABELS[path.split('.').at(-1) ?? ''] ?? path;
}

interface InputProps {
  path: string;
  label?: string;
  hint?: string;
  type?: 'text' | 'date' | 'email' | 'number';
}

/** The input is named after its field path, which also finds its error. */
function TextInput({ path, label = labelFor(path), hint, type = 'text' }: InputProps) {
  const error = use(ErrorsContext).get(path);
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <input {...control} name={path} type={type} step="any" autoComplete="off" />}
    </Field>
  );
}

function SelectInput({
  path,
  label = labelFor(path),
  options,
  defaultValue,
}: {
  path: string;
  label?: string;
  options: readonly Option[];
  defaultValue?: string;
}) {
  const error = use(ErrorsContext).get(path);
  return (
    <Field label={label} error={error}>
      {(control) => (
        <select {...control} name={path} defaultValue={defaultValue}>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function DocumentFields({
  index,
  defaultType,
  onRemove,
}: {
  index: number;
  defaultType: DocumentType;
  onRemove: () => void;
}) {
  const base = `documents.${index}`;
  return (
    <fieldset className={styles.document}>
      <div className={styles.documentHeader}>
        <h3>Document {index + 1}</h3>
        <Button
          variant="quiet"
          icon={Trash2}
          aria-label={`Remove document ${index + 1}`}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
      <div className={styles.grid}>
        <SelectInput
          path={`${base}.type`}
          options={Object.entries(DOCUMENT_LABELS)}
          defaultValue={defaultType}
        />
        <TextInput path={`${base}.issueDate`} type="date" />
        <TextInput path={`${base}.expiryDate`} type="date" hint="Optional" />
        <SelectInput path={`${base}.legible`} options={YES_NO} defaultValue="true" />
        <TextInput path={`${base}.extracted.fullName`} label="Name on document" hint="Optional" />
        <TextInput
          path={`${base}.extracted.dateOfBirth`}
          label="Date of birth on document"
          type="date"
          hint="Optional"
        />
        <TextInput
          path={`${base}.extracted.idNumber`}
          label="ID number on document"
          hint="Optional"
        />
      </div>
    </fieldset>
  );
}

interface DocumentRow {
  key: string;
  type: DocumentType;
}

const INITIAL_DOCUMENTS: DocumentRow[] = (
  ['IDENTITY_PROOF', 'ADDRESS_PROOF', 'INCOME_PROOF'] as const
).map((type) => ({ key: type, type }));

function DocumentsSection() {
  const [documents, setDocuments] = useState(INITIAL_DOCUMENTS);
  return (
    <fieldset className={styles.section}>
      <legend>Documents</legend>
      <p className={styles.sectionHint}>
        Enter the name, date of birth and ID number exactly as each document shows them. At least
        one document must show the ID number, or the case is referred.
      </p>
      <div className={styles.documents}>
        {documents.map(({ key, type }, index) => (
          <DocumentFields
            key={key}
            index={index}
            defaultType={type}
            onRemove={() => {
              setDocuments(documents.filter((document) => document.key !== key));
            }}
          />
        ))}
        <div>
          <Button
            icon={Plus}
            onClick={() => {
              const key = crypto.randomUUID();
              setDocuments([...documents, { key, type: 'IDENTITY_PROOF' }]);
            }}
          >
            Add document
          </Button>
        </div>
      </div>
    </fieldset>
  );
}

function CaseSections() {
  return (
    <>
      <fieldset className={styles.section}>
        <legend>Customer profile</legend>
        <div className={styles.grid}>
          <TextInput path="customerProfile.fullName" />
          <TextInput path="customerProfile.dateOfBirth" type="date" />
          <TextInput path="customerProfile.nationality" hint="Two letters, for example GB" />
          <TextInput path="customerProfile.email" type="email" />
          <TextInput path="customerProfile.phone" />
          <TextInput path="reference" label="Case reference" hint="Optional. Created if empty." />
        </div>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Identity</legend>
        <div className={styles.grid}>
          <SelectInput
            path="identity.documentType"
            options={toOptions(IdentitySchema.shape.documentType.options)}
          />
          <TextInput path="identity.idNumber" hint="Use an invented number" />
          <TextInput path="identity.fullName" />
          <TextInput path="identity.dateOfBirth" type="date" />
        </div>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Address</legend>
        <div className={styles.grid}>
          <TextInput path="address.line1" />
          <TextInput path="address.line2" hint="Optional" />
          <TextInput path="address.city" />
          <TextInput path="address.postalCode" />
          <TextInput path="address.country" hint="Two letters, for example GB" />
        </div>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Employment</legend>
        <div className={styles.grid}>
          <SelectInput
            path="employment.status"
            options={toOptions(EmploymentSchema.shape.status.options)}
          />
          <TextInput path="employment.occupation" />
          <TextInput path="employment.employerName" hint="Optional" />
          <TextInput path="employment.annualIncome" type="number" />
        </div>
      </fieldset>
    </>
  );
}

function RiskSection() {
  return (
    <fieldset className={styles.section}>
      <legend>Risk indicators</legend>
      <div className={styles.grid}>
        <SelectInput path="riskIndicators.politicallyExposed" options={YES_NO} />
        <SelectInput
          path="riskIndicators.sanctionsMatch"
          options={toOptions(RiskIndicatorsSchema.shape.sanctionsMatch.options)}
        />
        <SelectInput path="riskIndicators.adverseMedia" options={YES_NO} />
        <div className={styles.wide}>
          <TextInput path="riskIndicators.notes" hint="Optional" />
        </div>
      </div>
    </fieldset>
  );
}

function SimulationSection() {
  return (
    <fieldset className={styles.section}>
      <legend>Simulated failure</legend>
      <p className={styles.sectionHint}>
        For demonstrations only. Makes the mock AI provider fail for one agent.
      </p>
      <div className={styles.grid}>
        <SelectInput
          path="simulation.agent"
          label="Agent"
          options={[
            ['', 'No simulated failure'],
            ...AgentNameSchema.options.map((name): Option => [name, AGENT_LABELS[name]]),
          ]}
        />
        <SelectInput
          path="simulation.behaviour"
          label="Behaviour"
          options={toOptions(SimulationSchema.shape.behaviour.options)}
        />
        <SelectInput
          path="simulation.failingAttempts"
          label="Which attempts"
          options={[
            ['', 'Every attempt'],
            ['1', 'First attempt only'],
          ]}
        />
      </div>
    </fieldset>
  );
}

export function CaseForm({ submission }: { submission: CaseSubmission }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());

  function showErrors(fieldErrors: { path: string; message: string }[]) {
    const form = formRef.current;
    if (form === null) {
      return;
    }
    const values = new FormData(form);
    setErrors(
      new Map(
        fieldErrors.map(({ path, message }) => [
          path,
          values.get(path) === '' ? 'This field is required' : message,
        ]),
      ),
    );
    const firstInvalid = fieldErrors
      .map(({ path }) => form.elements.namedItem(path))
      .find((element) => element instanceof HTMLElement);
    firstInvalid?.focus();
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateCase(formToCase(new FormData(event.currentTarget)));
    if ('fieldErrors' in result) {
      showErrors(result.fieldErrors);
      return;
    }
    setErrors(new Map());
    submission.submit(result.request, showErrors);
  }

  return (
    <form ref={formRef} className={styles.form} noValidate onSubmit={handleSubmit}>
      <ErrorsContext value={errors}>
        <CaseSections />
        <DocumentsSection />
        <RiskSection />
        <SimulationSection />
      </ErrorsContext>
      <div className={styles.footer}>
        {errors.size > 0 && (
          <Notice
            tone="reject"
            icon={CircleAlert}
            title={
              errors.size === 1 ? '1 field needs attention.' : `${errors.size} fields need attention.`
            }
            urgent
          />
        )}
        {errors.size === 0 && submission.error !== undefined && (
          <Notice tone="reject" icon={CircleAlert} title={submission.error} urgent />
        )}
        <div className={styles.actions}>
          <Button onClick={submission.cancel}>Cancel</Button>
          <Button type="submit" variant="primary" busy={submission.isSaving}>
            {submission.isSaving ? 'Creating case' : 'Create case'}
          </Button>
        </div>
      </div>
    </form>
  );
}
