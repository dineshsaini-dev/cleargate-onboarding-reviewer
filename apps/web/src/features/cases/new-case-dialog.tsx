import { X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiError } from '../../api/client.js';
import { useCreateCase } from '../../api/queries.js';
import { Button, Tabs } from '../../components/ui.js';
import { CaseForm } from './case-form.js';
import type { CaseSubmission } from './case-submission.js';
import { CaseUpload } from './case-upload.js';
import styles from './new-case.module.css';

const TABS = [
  { id: 'form', label: 'Fill in the form' },
  { id: 'upload', label: 'Upload JSON' },
] as const;

export function NewCaseDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('form');
  const navigate = useNavigate();
  const createCase = useCreateCase();

  // A layout effect closes the dialog while it is still in the page, so focus can return.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  const submission: CaseSubmission = {
    isSaving: createCase.isPending,
    error: createCase.error?.message,
    submit: (request, onFieldErrors) => {
      createCase.mutate(request, {
        onSuccess: ({ id }) => {
          void navigate(`/cases/${id}`);
        },
        onError: (error) => {
          onFieldErrors(error instanceof ApiError ? error.fieldErrors : []);
        },
      });
    },
    cancel: onClose,
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="new-case-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.header}>
        <h2 id="new-case-title">New case</h2>
        <Button variant="quiet" icon={X} aria-label="Close" onClick={onClose} />
      </div>
      <div className={styles.body}>
        <Tabs
          label="How to create the case"
          items={TABS}
          selected={tab}
          onSelect={(next) => {
            createCase.reset();
            setTab(next);
          }}
        >
          {tab === 'form' ? (
            <CaseForm submission={submission} />
          ) : (
            <CaseUpload submission={submission} />
          )}
        </Tabs>
      </div>
    </dialog>
  );
}
