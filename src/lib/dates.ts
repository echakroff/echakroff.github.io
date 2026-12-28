const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export function dates({ start: a, end: b }: { start: Date; end?: Date }) {
  const full = { month: 'long', day: 'numeric', year: 'numeric' } as const;
  if (!b || +a === +b) return f(a, full);
  const sameYear = a.getUTCFullYear() === b.getUTCFullYear();
  if (sameYear && a.getUTCMonth() === b.getUTCMonth()) return `${f(a, { month: 'long', day: 'numeric' })} to ${b.getUTCDate()}, ${b.getUTCFullYear()}`;
  return `${f(a, sameYear ? { month: 'long', day: 'numeric' } : full)} to ${f(b, full)}`;
}
export const month = (d: Date) => f(d, { month: 'long', year: 'numeric' });
