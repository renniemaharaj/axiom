import { binaryOperands, operation, tryExact, ungroup, type Expr } from '../mathematics/expression';
import { isTriangleKey, triangleKeys, triangleSides, type TriangleKey } from './triangle-model';

export interface TriangleEquation {
  key: TriangleKey;
  formula: Expr;
  magnitude: Expr;
}

export function triangleEquation(
  formula: Expr,
  symbols?: Record<string, string>,
): TriangleEquation | undefined {
  const parameter = (name: string) =>
    triangleKeys.find((key) => symbols?.[key] === name) ?? (isTriangleKey(name) ? name : undefined);
  const relation = ungroup(formula);
  if (relation.kind !== 'operation' || relation.op !== '=') return;
  const [left, magnitude] = binaryOperands(relation);
  const target = ungroup(left);
  if (target.kind === 'symbol') {
    const key = parameter(target.value);
    return key && { key, formula, magnitude };
  }
  if (target.kind !== 'operation' || target.op !== '^') return;
  const [base, power] = binaryOperands(target);
  const side = ungroup(base);
  const key = side.kind === 'symbol' && parameter(side.value);
  if (!key || !triangleSides.some((side) => side === key) || tryExact(power)?.toString() !== '2') return;
  return { key, formula, magnitude: operation(formula.id + '/positive', 'sqrt', magnitude) };
}
