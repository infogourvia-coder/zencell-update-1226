export function calculateAverageHours(durationsMs: number[]): number | null {
  const valid = durationsMs.filter((n) => Number.isFinite(n) && n >= 0);
  if (valid.length === 0) return null;
  const totalMs = valid.reduce((sum, v) => sum + v, 0);
  return Math.round((totalMs / valid.length / (1000 * 60 * 60)) * 10) / 10;
}

export function calculatePercentage(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return Math.round((Math.max(0, numerator) / denominator) * 1000) / 10;
}

export function isTaskOverdue(
  dueAt: Date | string | null | undefined,
  status: string,
  now: Date = new Date()
): boolean {
  if (!dueAt) return false;
  if (status === "DONE" || status === "CANCELLED") return false;
  const due = dueAt instanceof Date ? dueAt : new Date(dueAt);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}
