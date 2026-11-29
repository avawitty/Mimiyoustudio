export async function requestMimiUpdates(email: string, website = ''): Promise<string> {
  const response = await fetch('/api/mailing-list/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, consent: true, website }),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not request Mimi updates. Please try again later.');
  return result.message;
}
