/**
 * Normalizes a keyword query into lowercase whitespace-separated tokens.
 */
export function tokenizeTailorQuery(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Returns true when every token in `query` appears somewhere across the provided
 * profile attribute values (case-insensitive substring AND matching).
 */
export function matchesTailorQuery(
  query: string,
  values: Array<string | number | null | undefined | ReadonlyArray<string | number | null | undefined>>
): boolean {
  const tokens = tokenizeTailorQuery(query);
  if (tokens.length === 0) return true;

  const haystack = values
    .flatMap((v) => (Array.isArray(v) ? v : [v]))
    .filter((v): v is string | number => v !== null && v !== undefined && v !== '')
    .map((v) => String(v).toLowerCase())
    .join(' ');

  return tokens.every((token) => {
    if (haystack.includes(token)) return true;
    if (token.startsWith('@') && token.length > 1) {
      const bareHandle = token.replace(/^@+/, '');
      return bareHandle.length > 0 && haystack.includes(bareHandle);
    }
    return false;
  });
}
