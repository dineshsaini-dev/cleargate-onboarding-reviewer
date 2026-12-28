import type { MaskedCaseContent } from '@cleargate/contracts';
import { Fragment, type ReactNode } from 'react';
import { EmptyMessage, Panel } from '../../components/ui.js';
import { formatAmount, formatDate, humanise } from '../../lib/format.js';
import { DOCUMENT_LABELS, FIELD_LABELS, SECTION_LABELS } from '../../lib/labels.js';
import { fieldElementId } from './evidence.js';
import styles from './review.module.css';

type Section = keyof typeof SECTION_LABELS;
type FieldValue = string | number | boolean | undefined;

const DATE_FIELDS = new Set(['dateOfBirth', 'issueDate', 'expiryDate']);
const CODE_FIELDS = new Set(['documentType', 'status', 'sanctionsMatch']);

function formatValue(field: string, value: FieldValue): string {
  if (value === undefined) {
    return 'Not provided';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (typeof value === 'number') {
    return formatAmount(value);
  }
  if (DATE_FIELDS.has(field)) {
    return formatDate(value);
  }
  return CODE_FIELDS.has(field) ? humanise(value) : value;
}

function DataField({
  path,
  label,
  value,
  highlighted,
}: {
  path: string;
  label?: string;
  value: FieldValue;
  highlighted: string | null;
}) {
  const field = path.split('.').at(-1) ?? path;
  return (
    <div
      id={fieldElementId(path)}
      className={styles.dataField}
      tabIndex={-1}
      data-highlighted={highlighted === path}
    >
      <dt>{label ?? FIELD_LABELS[field] ?? field}</dt>
      <dd>{formatValue(field, value)}</dd>
    </div>
  );
}

function DataSection({
  section,
  highlighted,
  children,
}: {
  section: Section;
  highlighted: string | null;
  children: ReactNode;
}) {
  return (
    <section
      id={fieldElementId(section)}
      className={styles.dataSection}
      tabIndex={-1}
      data-highlighted={highlighted === section}
    >
      <h3>{SECTION_LABELS[section]}</h3>
      {children}
    </section>
  );
}

const FIELDS = {
  customerProfile: ['fullName', 'dateOfBirth', 'nationality', 'email', 'phone'],
  identity: ['documentType', 'idNumber', 'fullName', 'dateOfBirth'],
  address: ['line1', 'line2', 'city', 'postalCode', 'country'],
  employment: ['status', 'occupation', 'employerName', 'annualIncome'],
  riskIndicators: ['politicallyExposed', 'sanctionsMatch', 'adverseMedia', 'notes'],
} as const;

function SimpleSection({
  section,
  content,
  highlighted,
}: {
  section: keyof typeof FIELDS;
  content: MaskedCaseContent;
  highlighted: string | null;
}) {
  const values: Partial<Record<string, FieldValue>> = content[section];
  return (
    <DataSection section={section} highlighted={highlighted}>
      <dl>
        {FIELDS[section].map((field) => (
          <DataField
            key={field}
            path={`${section}.${field}`}
            value={values[field]}
            highlighted={highlighted}
          />
        ))}
      </dl>
    </DataSection>
  );
}

function DocumentsSection({
  documents,
  highlighted,
}: {
  documents: MaskedCaseContent['documents'];
  highlighted: string | null;
}) {
  return (
    <DataSection section="documents" highlighted={highlighted}>
      {documents.length === 0 && (
        <EmptyMessage>
          <p>No documents were provided.</p>
        </EmptyMessage>
      )}
      {documents.map((document, index) => {
        const base = `documents.${index}`;
        return (
          <Fragment key={base}>
            <h4>{DOCUMENT_LABELS[document.type]}</h4>
            <dl>
              {(['issueDate', 'expiryDate', 'legible'] as const).map((field) => (
                <DataField
                  key={field}
                  path={`${base}.${field}`}
                  value={document[field]}
                  highlighted={highlighted}
                />
              ))}
              {(['fullName', 'dateOfBirth', 'idNumber'] as const)
                .filter((field) => document.extracted[field] !== undefined)
                .map((field) => (
                  <DataField
                    key={field}
                    path={`${base}.extracted.${field}`}
                    label={`${FIELD_LABELS[field] ?? field} shown`}
                    value={document.extracted[field]}
                    highlighted={highlighted}
                  />
                ))}
            </dl>
          </Fragment>
        );
      })}
    </DataSection>
  );
}

export function CaseData({
  content,
  highlighted,
}: {
  content: MaskedCaseContent;
  highlighted: string | null;
}) {
  const shared = { content, highlighted };
  return (
    <Panel title="Case data" note="ID numbers are masked">
      <SimpleSection section="customerProfile" {...shared} />
      <SimpleSection section="identity" {...shared} />
      <SimpleSection section="address" {...shared} />
      <SimpleSection section="employment" {...shared} />
      <DocumentsSection documents={content.documents} highlighted={highlighted} />
      <SimpleSection section="riskIndicators" {...shared} />
    </Panel>
  );
}
