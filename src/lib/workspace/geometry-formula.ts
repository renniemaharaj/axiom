import { required } from '../invariant';
import type { GeometryOutput, GeometryProjection } from '../engine/geometry/geometry';
import type { GeometryState } from '../engine/geometry/state';
import { format, operation, parse, ungroup, type Expr } from '../engine/mathematics/expression';
import { sameExpression } from '../engine/mathematics/structure';
import { traceRule, type RuleRequest } from '../engine/transformations/registry';
import { verify } from '../engine/transformations/transform';
import { recordGeometrySnapshot } from './geometry';
import { stepAt } from './derivations';
import type { ExpressionItem } from './project';

export type FormulaSide = 'formula' | 'result';
export type GeometryFormulaAction =
  { kind: 'rule'; request: RuleRequest } | { kind: 'rewrite'; text: string } | { kind: 'substitute' };

function equivalent(before: Expr, after: Expr): boolean {
  if (verify(before, after).status === 'valid') return true;
  const first = ungroup(before);
  const second = ungroup(after);
  if (
    first.kind !== 'operation' ||
    second.kind !== 'operation' ||
    first.op !== second.op ||
    first.args.length !== second.args.length
  )
    return false;
  return first.args.every((child, index) => {
    const other = second.args[index];
    return other !== undefined && equivalent(child, other);
  });
}

export function formulaRepresentation(
  state: GeometryState,
  output: GeometryOutput,
  side: FormulaSide,
): Expr | undefined {
  const source = side === 'formula' ? output.formula : output.measurement?.magnitude;
  if (!source) return;
  const representation = state.representations?.[side + ':' + output.definition.key];
  if (
    representation &&
    sameExpression(representation.source, source) &&
    equivalent(source, representation.expression)
  )
    return representation.expression;
  return source;
}

export function formulaEquation(output: GeometryOutput, right: Expr): Expr {
  const symbol: Expr = { id: right.id + '-quantity', kind: 'symbol', value: output.definition.symbol };
  return operation(right.id + '-equation', '=', symbol, right);
}

export function recordGeometryFormula(
  item: ExpressionItem,
  geometry: GeometryProjection,
  base: string,
  key: string,
  side: FormulaSide,
  action: GeometryFormulaAction,
  id: string,
  branch?: string,
): ExpressionItem {
  const history = required(item.derivation, 'The shape has no solution history.');
  const previous = stepAt(history, base);
  const state = required(previous.geometry, 'Geometry is unavailable at this step.');
  const output = required(
    geometry.outputs.find((candidate) => candidate.definition.key === key),
    'This measurement is unavailable.',
  );
  const resultSide = action.kind === 'substitute' ? 'result' : side;
  const source = resultSide === 'formula' ? output.formula : output.measurement?.magnitude;
  const canonical = required(source, 'Enter the dimensions required for this calculation.');
  const current = required(
    formulaRepresentation(state, output, resultSide),
    'The formula is unavailable.',
  );
  let expression = canonical;
  let label = 'Substitute dimensions';

  if (action.kind === 'rewrite') {
    expression = parse(action.text);
    label = 'Rewrite geometry expression';
  } else if (action.kind === 'rule') {
    const changes = traceRule(current, action.request);
    const last = required(changes.at(-1), 'No equivalent transformation is available.');
    if (
      changes.some(
        (change) =>
          change.verdict.status === 'invalid' ||
          change.conditions.some((condition) => !output.conditions.includes(condition)) ||
          change.proof === 'modification' ||
          change.proof === 'solution-set',
      )
    ) {
      throw new Error('This transformation changes the relationship or its domain.');
    }
    expression = last.after;
    label = last.label;
  }

  if (!equivalent(canonical, expression)) {
    const verdict = verify(canonical, expression);
    throw new Error(
      verdict.status === 'invalid'
        ? 'This expression changes the formula or its domain. ' + verdict.reason
        : 'Equivalence could not be established. ' + verdict.reason,
    );
  }

  const representationKey = resultSide + ':' + key;
  if (action.kind !== 'substitute' && format(current) === format(expression)) return item;
  const next = {
    ...state,
    representations: {
      ...state.representations,
      [representationKey]: { source: canonical, expression },
    },
  };
  if (JSON.stringify(next) === JSON.stringify(state)) return item;
  return recordGeometrySnapshot(item, previous, {
    geometry: next,
    after: formulaEquation(output, expression),
    label,
    rule: 'geometry-formula',
    id,
    branch,
    conditions: output.conditions,
    modification: false,
  });
}
