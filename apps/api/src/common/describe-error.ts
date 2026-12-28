const MAX_STACK_FRAMES = 6;

/**
 * Describes an unexpected error for the log. The message is left out because database errors
 * can quote the case data they failed on.
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }
  const code = 'code' in error && typeof error.code === 'string' ? ` (${error.code})` : '';
  const frames = (error.stack ?? '')
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .slice(0, MAX_STACK_FRAMES);
  return [`${error.name}${code}`, ...frames].join('\n');
}
