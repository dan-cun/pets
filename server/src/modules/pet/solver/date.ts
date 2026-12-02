const MS_PER_DAY = 86_400_000;

export function parseIsoDate(iso: string): number {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return Date.UTC(y, m - 1, d);
}

export function toIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(parseIsoDate(iso) + days * MS_PER_DAY);
}

export function diffDays(later: string, earlier: string): number {
  return Math.round((parseIsoDate(later) - parseIsoDate(earlier)) / MS_PER_DAY);
}

export function weekday(iso: string): number {
  return new Date(parseIsoDate(iso)).getUTCDay();
}

export function isWeekend(iso: string): boolean {
  const day = weekday(iso);
  return day === 0 || day === 6;
}

export function maxIso(dates: Array<string | undefined>): string {
  const valid = dates.filter((d): d is string => typeof d === 'string' && d.length === 10);
  if (valid.length === 0) throw new Error('maxIso requires at least one date');
  return valid.reduce((a, b) => (a > b ? a : b));
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
