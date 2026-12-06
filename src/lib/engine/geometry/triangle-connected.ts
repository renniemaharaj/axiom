import { evaluateStructure, requiredVariables, type EvaluationScope } from '../mathematics/evaluation';
import { mergeConditions, mapConditions } from '../mathematics/constraints';
import { operation, type Expr } from '../mathematics/expression';
import { simplifiedMagnitude } from '../mathematics/exact-display';
import { freshIdentities, substituteSymbols } from '../mathematics/structure';
import type { ConstraintRule } from './constraint-solver';
import type { GeometryReading } from './geometry';
import { triangleKeys, triangleAngles, type TriangleKey } from './triangle-model';

export function connectedTriangleRule(
  key: TriangleKey,
  reading: GeometryReading,
  scope: EvaluationScope,
  symbols: Record<string, string> | undefined,
): ConstraintRule<TriangleKey> | undefined {
  const magnitude = reading.measurement?.magnitude;
  const equation = reading.equation;
  if (reading.status !== 'unresolved' || !magnitude || !equation) return;
  const evaluationScope = { ...scope, angleMode: reading.angleMode };
  const references = requiredVariables(magnitude, reading.conditions).flatMap((name) => {
    if (scope.values.has(name) || scope.blocked.has(name) || scope.symbolic?.has(name)) return [];
    const field = triangleKeys.find((candidate) => (symbols?.[candidate] ?? candidate) === name);
    return field ? [[name, field] as const] : [];
  });
  if (!references.length) return;
  return {
    target: key,
    needs: [...new Set(references.map(([, field]) => field))],
    relationship: 'connected',
    derive(facts) {
      const allocate = freshIdentities(magnitude, 'connected-triangle-' + key);
      const replacements = new Map<string, Expr>();
      for (const [name, field] of references) {
        const expression = facts.get(field)?.expression;
        if (!expression) continue;
        replacements.set(
          name,
          triangleAngles.some((angle) => angle === field)
            ? operation(allocate(), '°', expression)
            : expression,
        );
      }
      const substitute = (expression: Expr) => substituteSymbols(expression, replacements, allocate);
      const conditions = mergeConditions([], mapConditions(reading.conditions, substitute));
      const substitution = substitute(magnitude);
      const expression = simplifiedMagnitude(substitution, allocate, evaluationScope);
      const result = evaluateStructure(expression, evaluationScope, conditions).result;
      if (result.state === 'resolved' && result.value > 0 && (!result.unit || result.unit === '1')) {
        return [{ expression, equation, substitution, value: result.value }];
      }
      return [];
    },
  };
}
