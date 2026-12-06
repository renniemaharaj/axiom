import { format, parse, type Expr } from './expression';

interface Constraint {
  kind: 'nonzero' | 'predicate' | 'integer';
  expression: Expr;
}

const decoded = new WeakMap<readonly string[], ReadonlyMap<string, Constraint>>();

function constraints(conditions: readonly string[]) {
  const cached = decoded.get(conditions);
  if (cached) return cached;

  const guards = new Map<string, Constraint>();
  for (const condition of conditions) {
    const match = condition.match(/^(.+) ≠ 0$/);
    const predicate = condition.startsWith('Required: ');
    const integer = condition.startsWith('Integer: ');
    const written = predicate
      ? condition.slice('Required: '.length)
      : integer
        ? condition.slice('Integer: '.length)
        : match?.[1];
    if (!written) continue;
    try {
      guards.set(condition, {
        kind: predicate ? 'predicate' : integer ? 'integer' : 'nonzero',
        expression: parse(written, 'condition'),
      });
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

export function conditionKind(
  condition: string,
  conditions: readonly string[],
): Constraint['kind'] | undefined {
  return constraints(conditions).get(condition)?.kind;
}

export function predicateCondition(expression: Expr): string[] {
  const label = 'Required: ' + format(expression);
  const conditions = [label];
  decoded.set(conditions, new Map([[label, { kind: 'predicate', expression }]]));
  return conditions;
}

export function integerCondition(expression: Expr): string[] {
  const label = 'Integer: ' + format(expression);
  const conditions = [label];
  decoded.set(conditions, new Map([[label, { kind: 'integer', expression }]]));
  return conditions;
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
    const kind = conditionKind(label, conditions);
    const encode =
      kind === 'predicate'
        ? predicateCondition
        : kind === 'integer'
          ? integerCondition
          : nonzeroCondition;
    result = mergeConditions(result, guard ? encode(transform(guard)) : [label]);
  }
  return result;
}
