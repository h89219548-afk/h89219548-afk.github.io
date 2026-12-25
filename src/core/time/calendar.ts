/** Proleptic Gregorian calendar on ISO dates, computed in UTC; never reads the device date. */
export function isValidDate(iso: unknown): iso is string {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const t = Date.parse(iso);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === iso;
}

export function calendarInfo(iso: string, locale = 'ar') {
  if (!isValidDate(iso)) throw new Error(`Invalid date: ${iso}`);
  const d = new Date(iso);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(d) };
}
