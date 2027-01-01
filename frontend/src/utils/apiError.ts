/** Reads the most specific message from the API error envelope. */
export function getApiErrorMessage(err: any, fallback: string): string {
  const data = err?.response?.data;
  if (!data) return 'Cannot reach the server. Please try again.';
  const details = data.details;
  if (details && typeof details === 'object') {
    const first = Object.values(details)[0];
    const message = Array.isArray(first) ? first[0] : first;
    if (typeof message === 'string') return message;
  }
  return data.message || fallback;
}
