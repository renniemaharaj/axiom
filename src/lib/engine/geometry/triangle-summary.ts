import { binaryOperands, format, operation, parse, ungroup, type Expr } from '../mathematics/expression';
import { substituteSymbols } from '../mathematics/structure';
import type { GeometryProjection, GeometryReading } from './geometry';
import { roundedAnglePresentation, type GeometryPresentation } from './presentation';
import { convertQuantity } from '../mathematics/evaluation';
import { geometryDisplayValue } from './visualization';
import { triangleEquation } from './triangle-equations';

function aliased(expression: Expr, geometry: GeometryProjection) {
  const symbols = Object.entries(geometry.state.symbols ?? {});
  return substituteSymbols(expression, new Map(symbols.map(([key, symbol]) => [key, parse(symbol)])));
}

function angleCalculation(expression: Expr) {
  const root = ungroup(expression);
  if (root.kind !== 'operation' || root.op !== '/') return expression;
  const [numerator, denominator] = binaryOperands(root).map(ungroup);
  if (
    numerator?.kind === 'operation' &&
    numerator.op === '°' &&
    denominator &&
    format(denominator) === '1°'
  ) {
    return numerator.args[0];
  }
  return expression;
}

export function measurementRelationship(
  key: string,
  reading: GeometryReading,
  geometry: GeometryProjection,
  settings: GeometryPresentation,
): {
  formula: Expr;
  substitution: Expr | undefined;
  value: Expr | undefined;
  approximate: boolean;
  unit: string | undefined;
  hasFormula: boolean;
} {
  const angle = reading.measurement?.unit === 'deg';
  const radians = angle && settings.angleUnit === 'rad';
  const result =
    radians && reading.result.state === 'resolved'
      ? convertQuantity(reading.result, 'rad')
      : reading.result;
  const displayed = radians ? { ...reading, result, expressionExact: false } : reading;
  const value = geometryDisplayValue(
    displayed,
    angle && !(radians && result.state === 'resolved' && result.symbolicExact)
      ? roundedAnglePresentation(settings)
      : settings,
  );
  const approximate = angle && result.state === 'resolved' && !result.exact && !result.symbolicExact;
  const unit = radians ? 'rad' : reading.measurement?.unit;
  const written = reading.equation && ungroup(reading.equation);
  const equation =
    written?.kind === 'operation' && written.op === '='
      ? binaryOperands(written)
      : reading.measurementState === 'explicit' && reading.measurement
        ? ([parse(key), reading.measurement.magnitude] as const)
        : undefined;
  const squaredSide =
    equation?.[0].kind === 'operation' &&
    reading.equation &&
    triangleEquation(reading.equation, geometry.state.symbols);
  const body = squaredSide ? squaredSide.magnitude : equation?.[1];
  const simplify = (tree: Expr): Expr => {
    if (!angle) return tree;
    if (reading.relationship === 'angle-sum' && tree.kind === 'operation' && tree.op === '-') {
      const [left, right] = binaryOperands(tree);
      if (left.kind === 'number' && (left.value === '90' || left.value === '180')) {
        const turn = radians
          ? parse(left.value === '90' ? 'π/2' : 'π', left.id + '-radians')
          : operation(left.id + '-degrees', '°', left);
        return operation(tree.id, '-', turn, right);
      }
      if (left.kind === 'operation' && left.op === '-') {
        return operation(tree.id, '-', simplify(left), right);
      }
    }
    return angleCalculation(tree);
  };
  const formula =
    equation &&
    body &&
    (reading.measurementState === 'derived' ||
      reading.measurementState === 'connected' ||
      reading.measurementState === 'explicit')
      ? operation(
          'measurement-equation-' + key,
          '=',
          squaredSide ? parse(key) : equation[0],
          simplify(body),
        )
      : undefined;
  const substitution =
    reading.substitution &&
    (!(approximate || radians) || reading.relationship !== 'angle-sum') &&
    simplify(reading.substitution);
  return {
    formula: formula ? aliased(formula, geometry) : parse(geometry.state.symbols?.[key] ?? key),
    hasFormula:
      !!formula &&
      !!body &&
      !!value &&
      (reading.measurementState === 'derived' || format(body) !== format(value)),
    substitution:
      substitution &&
      body &&
      format(substitution) !== format(simplify(body)) &&
      value &&
      format(substitution) !== format(value)
        ? substitution
        : undefined,
    value,
    approximate,
    unit: unit === 'deg' ? '°' : unit === '1' ? undefined : unit,
  };
}

export function triangleReferenceFormulas(geometry: GeometryProjection): Expr[] {
  const triangle = geometry.triangle;
  if (!triangle) return [];
  const { areaFormulas, settings, facts } = triangle;
  const shown = [parse('h=2K/' + settings.base, 'triangle-height-reference')];
  const right = (['A', 'B', 'C'] as const).find((angle) => facts.get(angle)?.value === 90);
  if (right) {
    const legs = ['a', 'b', 'c'].filter((side) => side !== right.toLowerCase());
    shown.push(parse(`${legs[0]}^2+${legs[1]}^2=${right.toLowerCase()}^2`, 'triangle-right-reference'));
  } else {
    const area = geometry.outputs.find(({ definition }) => definition.key === 'area');
    const alternative = areaFormulas.find(
      ({ key, status }) => status === 'valid' && key !== area?.relationship,
    );
    if (alternative) shown.push(alternative.formula);
  }
  return shown.map((formula) => aliased(formula, geometry));
}
