import { format, parse, type Expr } from './expression';

interface NonzeroConstraint {
  kind: 'nonzero';
  expression: Expr;
}

const decoded = new WeakMap<readonly string[], ReadonlyMap<string, NonzeroConstraint>>();

function constraints(conditions: readonly string[]) {
  const cached = decoded.get(conditions);
  if (cached) return cached;

  const guards = new Map<string, NonzeroConstraint>();
  for (const condition of conditions) {
    const match = condition.match(/^(.+) ≠ 0$/);
    const written = match?.[1];
    if (!written) continue;
    try {
      guards.set(condition, { kind: 'nonzero', expression: parse(written, 'condition') });
    } catch {
      // Older files may contain descriptive condition text.
    }
  }
  decoded.set(conditions, guards);
  return guards;
}

export function conditionExpression(condition: string, conditions: readonly string[]): Expr | undefined {
  return constraints(conditions).get(condition)?.expression;
}

export function nonzeroCondition(expression: Expr): string[] {
  const label = format(expression) + ' ≠ 0';
  const conditions = [label];
  decoded.set(conditions, new Map([[label, { kind: 'nonzero', expression }]]));
  return conditions;
}

export function mergeConditions(previous: string[], added: string[]): string[] {
  if (!added.length) return previous;
  if (!previous.length) return added;
  const conditions = [...new Set([...previous, ...added])];
  decoded.set(conditions, new Map([...constraints(previous), ...constraints(added)]));
  return conditions;
}

export function mapConditions(conditions: string[], transform: (expression: Expr) => Expr): string[] {
  let result: string[] = [];
  for (const label of conditions) {
    const guard = conditionExpression(label, conditions);
    result = mergeConditions(result, guard ? nonzeroCondition(transform(guard)) : [label]);
  }
  return result;
}
