/** Single streak number for Home, Plan, and Profile (workout streak vs plan-day streak). */
export function displayStreak(athleteStreak: number, planStreak: number): number {
  const athlete = Math.max(0, Math.floor(athleteStreak) || 0);
  const plan = Math.max(0, Math.floor(planStreak) || 0);
  return Math.max(athlete, plan);
}