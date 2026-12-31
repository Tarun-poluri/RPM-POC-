/** Times in milliseconds; `end` is not included. */
export type Span = { start: number; end: number };

/** The parts of `from`..`to` that no span covers (FEAT-14 5). */
export function uncovered(spans: Span[], from: number, to: number): Span[] {
  const gaps: Span[] = [];
  let reached = from;
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    if (span.start >= to) {
      break;
    }
    if (span.start > reached) {
      gaps.push({ start: reached, end: span.start });
    }
    reached = Math.max(reached, span.end);
  }
  if (reached < to) {
    gaps.push({ start: reached, end: to });
  }
  return gaps;
}

/** When cover that holds at `at` ends, following shifts that meet or overlap. */
export function coveredUntil(spans: Span[], at: number): number {
  let until = at;
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    if (span.start <= until && span.end > until) {
      until = span.end;
    }
  }
  return until;
}
