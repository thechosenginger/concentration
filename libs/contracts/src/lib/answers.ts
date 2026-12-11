/**
 * Normalizes a puzzle answer: ignores capitalization, whitespace, and
 * punctuation. This is exact matching, not fuzzy matching.
 */
export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isAcceptedAnswer(
  answer: string,
  accepted: readonly string[],
): boolean {
  const normalized = normalizeAnswer(answer);
  return (
    normalized.length > 0 &&
    accepted.some((candidate) => normalizeAnswer(candidate) === normalized)
  );
}
