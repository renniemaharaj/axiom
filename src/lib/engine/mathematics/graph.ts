import {
  evaluateConditions,
  evaluateValue,
  parameterQuantity,
  requiredVariables,
  spatialBindingExpression,
  withParameters,
  type EvaluationScope,
} from './evaluation';
import { type Expr } from './expression';
import { coefficients } from './polynomial';
import { freshIdentities, rationalTree, substituteSymbols } from './structure';

interface GraphSampler {
  sample: (x: number) => number;
  vertex?: (min: number, max: number) => number | undefined;
  missing?: string;
}

export function graphSampler(
  expression: Expr,
  conditions: string[],
  scope: EvaluationScope,
  parameters: Record<string, number>,
): GraphSampler {
  const curve = spatialBindingExpression(expression);
  const names = requiredVariables(curve, conditions).filter((name) => name !== 'x');
  const resolved = withParameters(scope, parameters);
  const values = new Map(resolved.values);

  for (const name of names) {
    if (scope.blocked.has(name) || (!values.has(name) && !scope.symbolic?.has(name))) {
      return { sample: (): number => NaN, missing: scope.blocked.get(name) ?? 'Missing ' + name };
    }
  }

  const blocked = new Map(scope.blocked);
  blocked.delete('x');
  const sampleScope = { ...scope, values, blocked };

  function sample(x: number): number {
    values.set('x', parameterQuantity(x));
    if (evaluateConditions(conditions, sampleScope)) return NaN;
    const result = evaluateValue(curve, sampleScope);
    return result.state === 'resolved' ? result.value : NaN;
  }

  function vertex(min: number, max: number): number | undefined {
    try {
      const allocate = freshIdentities(curve, curve.id + '/parameter');
      const replacements = new Map<string, Expr>();
      for (const name of names) {
        const value = values.get(name)?.exact;
        if (value) replacements.set(name, rationalTree(value, allocate));
      }

      const tree = substituteSymbols(curve, replacements, allocate);
      const [, linear, quadratic] = coefficients(tree, 'x');
      if (!quadratic.n) return;

      const x = -linear.toNumber() / (2 * quadratic.toNumber());
      if (x < min || x > max) return;
      const y = sample(x);
      if (Number.isFinite(y) && Math.abs(y) <= 1e6) return y;
    } catch {
      // Non-polynomial graphs use the default vertical range.
    }
    return undefined;
  }

  return { sample, vertex };
}
