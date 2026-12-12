import { dateFromKey } from './dates';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export interface PlanItem {
  exerciseId: string;
  sets: number;
  reps: number;
}

export interface Routine {
  id: string;
  name: string;
  items: PlanItem[];
}

/** Today's changes to the plan: a swapped routine (null is rest) and exercises added for today only. */
export interface PlanToday {
  date: string;
  swapped: boolean;
  routineId: string | null;
  extras: string[];
}

export interface Plan {
  routines: Routine[];
  /** Monday first; null is a rest day. */
  week: (string | null)[];
  today: PlanToday | null;
}

export const PLAN_LIMITS = { sets: { min: 1, max: 10 }, reps: { min: 1, max: 100 }, routines: 14, items: 20 } as const;

/** Monday is 0. */
export function weekdayIndex(date: string): number {
  return (dateFromKey(date).getDay() + 6) % 7;
}

export function routineIdOn(plan: Plan, date: string): string | null {
  if (plan.today?.date === date && plan.today.swapped) return plan.today.routineId;
  return plan.week[weekdayIndex(date)] ?? null;
}

export function routineOn(plan: Plan, date: string): Routine | null {
  const id = routineIdOn(plan, date);
  return plan.routines.find((routine) => routine.id === id) ?? null;
}

/** The longest run of rest days in the week, counting Sunday into Monday. */
export function longestWeekRest(week: readonly (string | null)[]): number {
  if (week.every((id) => !id)) return 7;
  let longest = 0;
  let run = 0;
  for (const id of [...week, ...week]) {
    run = id ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

export function formatTarget(item: Pick<PlanItem, 'sets' | 'reps'>): string {
  return `${item.sets} × ${item.reps}`;
}
