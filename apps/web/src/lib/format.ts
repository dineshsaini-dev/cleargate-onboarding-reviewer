const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const exactTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium' });
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const amount = new Intl.NumberFormat('en-GB');
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0 });

const MS_PER_SECOND = 1_000;

export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso));
export const formatExactTime = (iso: string): string => exactTime.format(new Date(iso));
export const formatDate = (iso: string): string => date.format(new Date(iso));
export const formatAmount = (value: number): string => amount.format(value);
export const formatPercent = (value: number): string => percent.format(value);

export function formatDuration(ms: number): string {
  if (ms < 1) {
    return 'under 1 ms';
  }
  return ms < MS_PER_SECOND ? `${ms} ms` : `${(ms / MS_PER_SECOND).toFixed(1)} s`;
}

/** `DATE_OF_BIRTH_MISMATCH` becomes `Date of birth mismatch`. */
export function humanise(code: string): string {
  const words = code.toLowerCase().replaceAll('_', ' ');
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/^Ai\b/, 'AI');
}
