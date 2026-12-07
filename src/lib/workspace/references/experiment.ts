import type { LineAction, ReferenceObjective } from './model';

export function meetsLineObjective(
  objective: ReferenceObjective,
  position: number,
  action?: LineAction,
): boolean {
  return (
    action !== 'reset' &&
    (!objective.action || objective.action === action) &&
    (objective.position === undefined ||
      Math.abs(position - objective.position) <= (objective.tolerance ?? 0.000001))
  );
}
