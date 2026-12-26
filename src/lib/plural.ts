/** Returns singular or plural label for a count (e.g. 1 → "set", 2 → "sets"). */
export function pluralUnit(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}