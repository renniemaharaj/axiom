import { type Expr } from '../mathematics/expression';

export interface ConstraintFact<Key> {
  expression: Expr;
  value?: number | undefined;
  dependencies: ReadonlySet<Key>;
  relationship?: string | undefined;
  equation?: Expr | undefined;
  substitution?: Expr | undefined;
}

export interface ConstraintRule<Key> {
  target: Key;
  needs: readonly Key[];
  relationship: string;
  when?: (facts: ConstraintSolution<Key>) => boolean;
  derive: (
    facts: ReadonlyMap<Key, ConstraintFact<Key>>,
  ) => readonly Omit<ConstraintFact<Key>, 'dependencies'>[];
}

export type ConstraintSolution<Key> = ReadonlyMap<Key, ConstraintFact<Key>>;

// Each branch grows monotonically, so cyclic rules cannot trigger repeated recalculation.
export function resolveConstraints<Key>(
  initial: ConstraintSolution<Key>,
  rules: readonly ConstraintRule<Key>[],
  accepts: (facts: ConstraintSolution<Key>) => boolean,
  maximumBranches = 16,
): ConstraintSolution<Key>[] {
  const pending = [new Map(initial)];
  const solutions: ConstraintSolution<Key>[] = [];

  while (pending.length && solutions.length < maximumBranches) {
    const facts = pending.shift();
    if (!facts || !accepts(facts)) continue;
    const rule = rules.find(
      ({ target, needs, when }) =>
        !facts.has(target) && needs.every((key) => facts.has(key)) && (when?.(facts) ?? true),
    );
    if (!rule) {
      solutions.push(facts);
      continue;
    }

    const dependencies = new Set<Key>();
    for (const key of rule.needs) {
      for (const dependency of facts.get(key)?.dependencies ?? []) dependencies.add(dependency);
    }
    for (const candidate of rule.derive(facts)) {
      pending.push(
        new Map(facts).set(rule.target, { ...candidate, dependencies, relationship: rule.relationship }),
      );
    }
  }

  return solutions;
}
