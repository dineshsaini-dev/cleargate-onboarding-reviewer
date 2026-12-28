/** Element ID of a case field, shared by the case data and the evidence links. */
export function fieldElementId(path: string): string {
  return `field-${path}`;
}

export function revealField(path: string): void {
  const element = document.getElementById(fieldElementId(path));
  if (element === null) {
    return;
  }
  const reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Focus moves too, so keyboard and screen reader users arrive at the same place.
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
}
