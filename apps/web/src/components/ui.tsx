import { CircleAlert, LoaderCircle, type LucideIcon, RotateCw } from 'lucide-react';
import {
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
} from 'react';
import type { Tone } from './badges.js';
import styles from './ui.module.css';

const ICON_SIZE = 16;
const ERROR_ICON_SIZE = 14;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'quiet';
  icon?: LucideIcon;
  /** Shows progress and blocks a second click. */
  busy?: boolean;
}

export function Button({
  variant = 'secondary',
  icon,
  busy = false,
  disabled = false,
  children,
  ...rest
}: ButtonProps) {
  const Icon = busy ? LoaderCircle : icon;
  const variantClass = variant === 'secondary' ? '' : styles[variant];
  return (
    <button
      type="button"
      {...rest}
      className={`${styles.button} ${variantClass}`}
      disabled={disabled || busy}
      aria-busy={busy}
    >
      {Icon !== undefined && (
        <Icon size={ICON_SIZE} aria-hidden className={busy ? styles.spin : undefined} />
      )}
      {children}
    </button>
  );
}

export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <header className={styles.panelHeader}>
        <h2 id={headingId}>{title}</h2>
        {note !== undefined && <span className={styles.panelNote}>{note}</span>}
      </header>
      {children}
    </section>
  );
}

interface NoticeProps {
  tone: Tone;
  icon: LucideIcon;
  title: string;
  /** Announces the notice at once. Use it for errors, not for status. */
  urgent?: boolean;
  children?: ReactNode;
}

export function Notice({ tone, icon: Icon, title, urgent = false, children }: NoticeProps) {
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={urgent ? 'alert' : 'status'}>
      <Icon size={ICON_SIZE} aria-hidden />
      <div className={styles.noticeBody}>
        <p className={styles.noticeTitle}>{title}</p>
        {children}
      </div>
    </div>
  );
}

export function LoadingMessage({ children }: { children: ReactNode }) {
  return (
    <div className={styles.message} role="status">
      <LoaderCircle size={ICON_SIZE} aria-hidden className={styles.spin} />
      <p>{children}</p>
    </div>
  );
}

export function EmptyMessage({ children }: { children: ReactNode }) {
  return <div className={styles.message}>{children}</div>;
}

export function LoadError({
  error,
  busy,
  onRetry,
}: {
  error: Error;
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <Notice tone="reject" icon={CircleAlert} title={error.message} urgent>
      <Button variant="quiet" icon={RotateCw} busy={busy} onClick={onRetry}>
        Try again
      </Button>
    </Notice>
  );
}

export interface ControlProps {
  id: string;
  className: string | undefined;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/** Connects a label, a hint and an error to one form control. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (control: ControlProps) => ReactNode;
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = error !== undefined || hint !== undefined;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children({
        id,
        className: styles.control,
        'aria-invalid': error !== undefined,
        'aria-describedby': hasMessage ? messageId : undefined,
      })}
      {error !== undefined ? (
        <span id={messageId} className={styles.error}>
          <CircleAlert size={ERROR_ICON_SIZE} aria-hidden />
          {error}
        </span>
      ) : (
        hint !== undefined && (
          <span id={messageId} className={styles.hint}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
}

/** Tabs with the standard keyboard pattern: arrow keys move, Tab leaves the list. */
export function Tabs<Id extends string>({
  label,
  items,
  selected,
  onSelect,
  children,
}: {
  label: string;
  items: readonly TabItem<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
  children: ReactNode;
}) {
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  function moveFocus(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const current = items.findIndex(({ id }) => id === selected);
    const nextIndex = (current + step + items.length) % items.length;
    const next = items[nextIndex];
    if (step === 0 || next === undefined) {
      return;
    }
    event.preventDefault();
    onSelect(next.id);
    listRef.current?.querySelectorAll('button')[nextIndex]?.focus();
  }

  return (
    <>
      <div
        ref={listRef}
        className={styles.tabs}
        role="tablist"
        aria-label={label}
        onKeyDown={moveFocus}
      >
        {items.map(({ id, label: tabLabel }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${baseId}-${id}`}
            className={styles.tab}
            aria-selected={id === selected}
            aria-controls={`${baseId}-panel`}
            tabIndex={id === selected ? 0 : -1}
            onClick={() => {
              onSelect(id);
            }}
          >
            {tabLabel}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-${selected}`}>
        {children}
      </div>
    </>
  );
}
