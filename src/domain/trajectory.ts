// A transparent first-order approximation of Hall et al.'s population rule.
// Time and weight are measured from the report date. Never extrapolate past a reached goal.
const DAY = 86400000;
const HALF_DAYS = 365;
const KCAL_PER_KG = 24;
export function trajectory(
  startKg: number,
  targetKg: number,
  changeKcal: number,
  now: Date,
) {
  const distance = targetKg - startKg;
  const at = (d: number) =>
    startKg +
    (changeKcal / KCAL_PER_KG) * -Math.expm1((-Math.LN2 * d) / HALF_DAYS);
  const date = (d: number) =>
    new Date(now.getTime() + d * DAY).toISOString().slice(0, 10);
  const valid = distance === 0 || changeKcal * distance > 0;
  let estimatedDays: number | null = distance === 0 ? 0 : null;
  if (distance && valid) {
    for (let d = 1; d <= 730; d++) {
      if ((at(d) - targetKg) * Math.sign(distance) >= 0) {
        estimatedDays = d;
        break;
      }
    }
  }
  const end = estimatedDays ?? 730;
  const count = Math.min(26, end);
  const curve = valid
    ? Array.from({ length: count + 1 }, (_, i) => {
        const d = count ? Math.round((i * end) / count) : 0;
        return {
          date: date(d),
          weightKg: d === estimatedDays ? targetKg : Number(at(d).toFixed(3)),
        };
      })
    : [];
  const period = Math.min(30, Math.floor((end - 1) / 2));
  // Use whole periods before the target crossing. The final plotted point is capped at the goal.
  const pace =
    valid && period >= 7
      ? {
          days: period,
          firstKg: Number(Math.abs(at(period) - startKg).toFixed(3)),
          lastKg: Number(
            Math.abs(at(end - 1) - at(end - 1 - period)).toFixed(3),
          ),
        }
      : null;
  return {
    changeKcal,
    estimatedDays,
    targetDate: estimatedDays === null ? null : date(estimatedDays),
    curve,
    pace,
  };
}
export type Trajectory = ReturnType<typeof trajectory>;
