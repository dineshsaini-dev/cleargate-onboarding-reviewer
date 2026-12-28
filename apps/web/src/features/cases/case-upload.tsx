import type { CreateCaseRequest, ErrorResponse } from '@cleargate/contracts';
import { CircleAlert, CircleCheck, Download } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Notice } from '../../components/ui.js';
import { type CaseSubmission, validateCase } from './case-submission.js';
import styles from './new-case.module.css';
import { buildSampleCase } from './sample-case.js';

const JSON_INDENT = 2;

type FileCheck =
  | { status: 'NONE' }
  | { status: 'READY'; request: CreateCaseRequest }
  | { status: 'INVALID'; title: string; fieldErrors: ErrorResponse['fieldErrors'] };

function parseJson(text: string): { value: unknown } | null {
  try {
    return { value: JSON.parse(text) as unknown };
  } catch {
    return null;
  }
}

async function checkFile(file: File): Promise<FileCheck> {
  const json = parseJson(await file.text());
  if (json === null) {
    return { status: 'INVALID', title: `${file.name} is not valid JSON.`, fieldErrors: [] };
  }
  const result = validateCase(json.value);
  return 'request' in result
    ? { status: 'READY', request: result.request }
    : {
        status: 'INVALID',
        title: `${file.name} does not describe a complete case.`,
        fieldErrors: result.fieldErrors,
      };
}

function downloadSample() {
  const json = JSON.stringify(buildSampleCase(), null, JSON_INDENT);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cleargate-sample-case.json';
  link.click();
  URL.revokeObjectURL(url);
}

export function CaseUpload({ submission }: { submission: CaseSubmission }) {
  const [check, setCheck] = useState<FileCheck>({ status: 'NONE' });

  function handleSubmit() {
    if (check.status !== 'READY') {
      return;
    }
    submission.submit(check.request, (fieldErrors) => {
      if (fieldErrors.length > 0) {
        setCheck({ status: 'INVALID', title: 'The case was not accepted.', fieldErrors });
      }
    });
  }

  return (
    <div className={styles.form}>
      <div className={styles.upload}>
        <Field label="Case file" hint="One case as JSON. Use synthetic data only.">
          {(control) => (
            <input
              {...control}
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file === undefined) {
                  setCheck({ status: 'NONE' });
                } else {
                  void checkFile(file).then(setCheck);
                }
              }}
            />
          )}
        </Field>
        <Button icon={Download} onClick={downloadSample}>
          Download a sample file
        </Button>
      </div>
      {check.status === 'READY' && (
        <Notice tone="approve" icon={CircleCheck} title="This file is ready to use.">
          <p>
            {check.request.customerProfile.fullName}, {check.request.documents.length} documents
          </p>
        </Notice>
      )}
      {check.status === 'INVALID' && (
        <Notice tone="reject" icon={CircleAlert} title={check.title} urgent>
          <ul className={styles.errorList}>
            {check.fieldErrors.map(({ path, message }) => (
              <li key={`${path}-${message}`}>
                {path === '' ? message : `${path}: ${message}`}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      <div className={styles.footer}>
        {check.status === 'READY' && submission.error !== undefined && (
          <Notice tone="reject" icon={CircleAlert} title={submission.error} urgent />
        )}
        <div className={styles.actions}>
          <Button onClick={submission.cancel}>Cancel</Button>
          <Button
            variant="primary"
            busy={submission.isSaving}
            disabled={check.status !== 'READY'}
            onClick={handleSubmit}
          >
            {submission.isSaving ? 'Creating case' : 'Create case'}
          </Button>
        </div>
      </div>
    </div>
  );
}
