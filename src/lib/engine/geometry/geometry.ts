import type { AngleUnit } from '../mathematics/trigonometry';
import { projectTriangle, type TriangleProjection, type MeasurementState } from './triangle-projection';
import { required } from '../../invariant';
import { predicateCondition, integerCondition, mergeConditions } from '../mathematics/constraints';
import {
  emptyScope,
  evaluateStructure,
  evaluateValue,
  manualQuantity,
  variables,
  type Evaluation,
  type EvaluationScope,
} from '../mathematics/evaluation';
import { format, isRelation, parse, ungroup, type Expr } from '../mathematics/expression';
import { copyTree } from '../mathematics/structure';
import { convertMeasurement, type Measurement } from '../measurement/measurement';
import { unitFor, type LengthUnit } from '../measurement/units';
import { partitionComposite } from './composite';
import { geometryTrees, shapes, type OutputDefinition, type ShapeDefinition } from './definitions';
import { geometryMeasurementBase } from './geometry-units';
import type { GeometryState } from './state';

export type GeometryStatus = 'valid' | 'incomplete' | 'unresolved' | 'invalid';

export interface GeometryReading {
  status: GeometryStatus;
  result: Evaluation;
  measurement?: Measurement | undefined;
  conditions: string[];
  measurementState?: MeasurementState | undefined;
  dependencies?: string[] | undefined;
  relationship?: string | undefined;
  expressionExact?: boolean | undefined;
  equation?: Expr | undefined;
  substitution?: Expr | undefined;
  angleMode?: AngleUnit | undefined;
}

export interface GeometryOutput extends GeometryReading {
  definition: OutputDefinition;
  formula?: Expr | undefined;
}

export interface GeometryProjection {
  state: GeometryState;
  definition: ShapeDefinition;
  scope: EvaluationScope;
  linked: ReadonlyMap<string, GeometryReading>;
  bindingScope: EvaluationScope;
  dimensions: ReadonlyMap<string, GeometryReading>;
  outputs: GeometryOutput[];
  variables: string[];
  derivation: Expr[];
  measurementBase?: LengthUnit | undefined;
  triangle?: TriangleProjection | undefined;
  composite?: ReturnType<typeof partitionComposite> | undefined;
}

export function unavailable(
  status: 'incomplete' | 'invalid' | 'unresolved',
  reason: string,
): GeometryReading {
  return {
    status,
    result: { state: status === 'invalid' ? 'undefined' : 'unresolved', reason },
    conditions: [],
  };
}

function reading(
  measurement: Measurement,
  scope: EvaluationScope,
  conditions: string[],
): GeometryReading {
  const result = evaluateStructure(measurement.magnitude, scope, conditions).result;
  if (result.state === 'resolved') {
    if (result.unit && result.unit !== '1') {
      return unavailable(
        'invalid',
        'A dimension magnitude requires unitless variables. Connect a measurement to its dimension port.',
      );
    }
    if (result.value === 0 && result.exact && result.exact.n !== 0n) {
      return unavailable('invalid', 'This magnitude is below the numerical display range.');
    }
    return { status: 'valid', measurement, result: { ...result, unit: measurement.unit }, conditions };
  }
  if (result.state === 'truth')
    return unavailable('invalid', 'Enter a magnitude, rather than a relation.');
  return {
    status: result.state === 'undefined' ? 'invalid' : 'unresolved',
    result,
    measurement,
    conditions,
  };
}

function approximateEquality(expression: Expr, scope: EvaluationScope): boolean {
  if (expression.kind !== 'operation' || expression.op !== '=' || expression.args.length !== 2)
    return false;
  const [left, right] = expression.args.map((operand) => evaluateValue(operand, scope));
  if (left?.state !== 'resolved' || right?.state !== 'resolved' || (left.exact && right.exact))
    return false;
  return (
    Math.abs(left.value - right.value) <= Math.max(Math.abs(left.value), Math.abs(right.value)) * 1e-10
  );
}

export function projectGeometry(
  state: GeometryState,
  linked: ReadonlyMap<string, GeometryReading> = new Map<string, GeometryReading>(),
  outerScope: EvaluationScope = emptyScope,
): GeometryProjection {
  const registered = required(shapes.get(state.shape), 'Unregistered shape');
  const measurementBase = geometryMeasurementBase(state, registered.fields, linked);
  const base = state.triangle?.base;
  const definition =
    state.shape === 'triangle' && base && base !== 'b'
      ? {
          ...registered,
          fields: registered.fields.map((field) => {
            if (field.key === base) return { ...field, label: 'Base (' + base + ')' };
            if (field.key === 'b') return { ...field, label: 'Side b' };
            return field;
          }),
        }
      : registered;
  const values = new Map(outerScope.values);
  for (const [name, written] of Object.entries(state.assignments)) {
    if (!written.trim() || values.has(name) || outerScope.blocked.has(name)) continue;
    try {
      const value = manualQuantity(written);
      if (value) values.set(name, value);
    } catch {
      // Invalid variable entries leave the variable unresolved.
    }
  }
  const scope = { ...outerScope, values };
  let counter = 0;
  const next = () => 'geometry-' + ++counter;
  const trees = geometryTrees(next);
  const names = new Set<string>();
  const dimensions = new Map<string, GeometryReading>();

  function magnitude(written: string) {
    const expression = parse(written);
    const root = ungroup(expression);
    if (root.kind === 'operation' && (isRelation(root.op) || root.op === '∨')) {
      throw new Error('A dimension requires a numerical or algebraic magnitude.');
    }
    variables(expression).forEach((name) => names.add(name));
    return expression;
  }

  const scales = state.scales.map((written) => {
    try {
      const value = magnitude(written);
      return reading(
        { magnitude: value, unit: '1' },
        scope,
        predicateCondition(trees.node('>', copyTree(value, next), trees.number(0))),
      );
    } catch (error) {
      return unavailable('invalid', error instanceof Error ? error.message : 'Invalid scale factor');
    }
  });

  function scaled(value: Expr, exponent: number): Expr {
    let result = value;
    for (const scale of scales) {
      if (!scale.measurement) continue;
      const factor = copyTree(scale.measurement.magnitude, next);
      result = trees.product(result, exponent === 1 ? factor : trees.power(factor, exponent));
    }
    return result;
  }

  function readDimension(field: ShapeDefinition['fields'][number]): GeometryReading {
    const connected = linked.get(field.key);
    if (connected && (connected.status === 'invalid' || !connected.measurement)) return connected;
    const entry = state.dimensions[field.key];
    if (!connected && !entry?.text.trim())
      return unavailable('incomplete', 'Enter ' + field.label.toLowerCase() + '.');

    try {
      const unit = unitFor(measurementBase ?? state.baseUnit, field.dimension);
      let supplied: Measurement;
      if (connected?.measurement) {
        supplied = connected.measurement;
        if (supplied.unit === '1' && (field.dimension === 1 || state.shape === 'triangle')) {
          supplied = { ...supplied, unit: entry?.unit !== '1' ? (entry?.unit ?? unit) : unit };
        }
      } else {
        const authored = required(entry, 'Missing dimension');
        const expression = magnitude(authored.text);
        const result = evaluateValue(expression, scope);
        supplied = { magnitude: expression, unit: authored.unit === '1' ? unit : authored.unit };
        if (
          field.dimension === 4 &&
          result.state === 'resolved' &&
          (result.unit === 'deg' || result.unit === 'rad')
        ) {
          const unitScalar = parse(result.unit === 'rad' ? '1 rad' : '1°');
          supplied = { magnitude: trees.node('/', expression, unitScalar), unit: result.unit };
        }
      }
      variables(supplied.magnitude).forEach((name) => names.add(name));
      const normalized = convertMeasurement(supplied, unit, next);
      const current = evaluateValue(normalized.magnitude, scope);
      if (current.state === 'resolved' && (current.exact ? current.exact.n <= 0n : current.value <= 0)) {
        return unavailable('invalid', field.label + ' must be positive.');
      }
      if (field.dimension === 4 && current.state === 'resolved' && current.value >= 180) {
        return unavailable('invalid', field.label + ' must be less than 180 degrees.');
      }
      if (
        field.key === 'n' &&
        current.state === 'resolved' &&
        (current.exact
          ? current.exact.d !== 1n || current.exact.n < 3n
          : !Number.isSafeInteger(current.value) || current.value < 3)
      ) {
        return unavailable('invalid', 'Number of sides must be an integer of at least three.');
      }

      let conditions = mergeConditions(
        connected?.conditions ?? [],
        predicateCondition(
          trees.node(
            field.key === 'n' ? '>=' : '>',
            copyTree(normalized.magnitude, next),
            trees.number(field.key === 'n' ? 3 : 0),
          ),
        ),
      );
      if (field.key === 'n')
        conditions = mergeConditions(conditions, integerCondition(normalized.magnitude));
      if (field.dimension === 1 || (state.shape === 'triangle' && field.dimension === 2)) {
        const invalidScale = scales.find((scale) => scale.status === 'invalid');
        if (invalidScale)
          return unavailable('invalid', 'Scale factors must be positive finite real values.');
        for (const scale of scales) conditions = mergeConditions(conditions, scale.conditions);
        normalized.magnitude = scaled(normalized.magnitude, field.dimension);
      }
      if (!measurementBase && field.dimension !== 4) normalized.unit = '1';
      return {
        ...reading(normalized, { ...scope, angleMode: connected?.angleMode }, conditions),
        equation: connected?.equation,
        angleMode: connected?.angleMode,
      };
    } catch (error) {
      return unavailable('invalid', error instanceof Error ? error.message : 'Invalid dimension');
    }
  }

  for (const field of definition.fields) dimensions.set(field.key, readDimension(field));

  const triangle =
    state.shape === 'triangle'
      ? projectTriangle(state, definition, dimensions, linked, scope, measurementBase)
      : undefined;

  const read = (key: string) =>
    copyTree(required(dimensions.get(key)?.measurement, 'Missing geometry dimension').magnitude, next);
  const guards = (definition.constraints ?? []).flatMap((guard) => {
    if (!guard.needs.every((key) => dimensions.get(key)?.measurement)) return [];
    const expression = guard.build(read, trees);
    const result = evaluateValue(expression, scope);
    return [{ ...guard, expression, result, approximate: approximateEquality(expression, scope) }];
  });

  let polygonIssue: string | undefined;
  if (state.shape === 'regular-polygon') {
    const count = dimensions.get('n')?.result;
    const side = dimensions.get('s')?.result;
    const apothem = dimensions.get('a')?.result;
    if (count?.state === 'resolved' && side?.state === 'resolved' && apothem?.state === 'resolved') {
      const expected = side.value / (2 * Math.tan(Math.PI / count.value));
      if (Math.abs(expected - apothem.value) > Math.max(expected, apothem.value) * 1e-10) {
        polygonIssue = 'The apothem is inconsistent with the side length and number of sides.';
      }
    }
  }

  function calculated(
    output: OutputDefinition,
    expression: Expr,
    conditions: string[],
    formula?: Expr,
  ): GeometryOutput {
    const unit = unitFor(state.baseUnit, output.dimension);
    try {
      const measurement = convertMeasurement(
        { magnitude: expression, unit },
        state.outputUnits[output.key] ?? unit,
        next,
      );
      return { definition: output, formula, ...reading(measurement, scope, conditions) };
    } catch (error) {
      return {
        definition: output,
        ...unavailable('invalid', error instanceof Error ? error.message : 'Invalid output unit'),
      };
    }
  }

  function formal(recipe: OutputDefinition['recipes'][number]): Expr {
    const symbol = (key: string): Expr => ({
      id: next(),
      kind: 'symbol',
      value: state.symbols?.[key] ?? key,
    });
    return (recipe.formal ?? recipe.build)(symbol, trees);
  }

  const outputs =
    triangle?.outputs ??
    definition.outputs
      .filter((output) => output.recipes.length)
      .map((output): GeometryOutput => {
        const first = output.recipes[0];
        const formula = first && formal(first);
        const recipe = output.recipes.find((item) =>
          item.needs.every((key) => {
            const dimension = dimensions.get(key);
            return dimension?.measurement && dimension.status !== 'invalid';
          }),
        );
        if (!recipe) {
          const blocked = output.recipes[0]?.needs.map((key) => dimensions.get(key));
          const unavailableDimension =
            blocked?.find((value) => value?.status === 'invalid') ??
            blocked?.find((value) => value?.status === 'unresolved' && !value.measurement);
          if (unavailableDimension) return { definition: output, formula, ...unavailableDimension };
          const requiredLabels = output.recipes
            .map((item) =>
              item.needs
                .map((key) => definition.fields.find((field) => field.key === key)?.label ?? key)
                .join(', '),
            )
            .join(' or ');
          return {
            definition: output,
            formula,
            ...unavailable('incomplete', 'Requires ' + requiredLabels + '.'),
          };
        }

        if (polygonIssue)
          return { definition: output, formula, ...unavailable('invalid', polygonIssue) };
        let conditions = recipe.needs.reduce(
          (previous, key) => mergeConditions(previous, dimensions.get(key)?.conditions ?? []),
          new Array<string>(),
        );
        for (const guard of guards) {
          if (guard.approximate || !guard.needs.some((key) => recipe.needs.includes(key))) continue;
          if (
            guard.result.state === 'undefined' ||
            (guard.result.state === 'truth' && !guard.result.value)
          ) {
            return { definition: output, formula, ...unavailable('invalid', guard.message) };
          }
          if (guard.result.state === 'unresolved' || variables(guard.expression).length)
            conditions = mergeConditions(conditions, predicateCondition(guard.expression));
        }
        return calculated(output, recipe.build(read, trees), conditions, formal(recipe));
      });

  let composite: GeometryProjection['composite'];
  if (state.shape === 'composite') {
    let failure: GeometryReading | undefined;
    if (
      state.parts.some(
        (part) =>
          !part.x.trim() ||
          !part.y.trim() ||
          !part.width.trim() ||
          (part.shape === 'rectangle' && !part.height.trim()),
      )
    ) {
      failure = unavailable('incomplete', 'Enter all region coordinates and dimensions.');
    } else {
      try {
        const written = state.parts.flatMap((part) => [
          part.x,
          part.y,
          part.width,
          ...(part.shape === 'rectangle' ? [part.height] : []),
        ]);
        const coordinates = written.map((entry) => evaluateValue(magnitude(entry), scope));
        if (coordinates.some((value) => value.state === 'unresolved')) {
          failure = unavailable(
            'unresolved',
            'Assign values to the coordinates and dimensions to resolve the composite.',
          );
        } else {
          composite = partitionComposite(state.parts, scope, next);
        }
      } catch (error) {
        failure = unavailable(
          'invalid',
          error instanceof Error ? error.message : 'Unresolved composite arrangement',
        );
      }
    }
    const expressions = new Map([
      ['area', composite?.area],
      ['perimeter', composite?.perimeter],
      ['cutout-boundary', composite?.holes],
    ]);
    for (const output of definition.outputs) {
      const expression = expressions.get(output.key);
      const { dimension } = output;
      const invalidScale = scales.find((scale) => scale.status === 'invalid');
      if (expression && !invalidScale) {
        outputs.push(
          calculated(
            output,
            scaled(expression, dimension),
            scales.reduce(
              (previous, scale) => mergeConditions(previous, scale.conditions),
              new Array<string>(),
            ),
          ),
        );
      } else {
        outputs.push({
          definition: output,
          ...(invalidScale ?? failure ?? unavailable('incomplete', 'Enter a region.')),
        });
      }
    }
  }

  const symbols = (key: string): Expr => ({
    id: next(),
    kind: 'symbol',
    value: state.symbols?.[key] ?? key,
  });
  const equation = (symbol: string, expression: Expr) => trees.node('=', symbols(symbol), expression);
  const derivation: Expr[] = [];
  const areaFormula = outputs.find((output) => output.definition.key === 'area')?.formula;
  switch (state.illustration) {
    case 'triangle-pair':
    case 'trapezium-pair': {
      const base =
        state.illustration === 'triangle-pair' ? symbols('b') : trees.sum(symbols('a'), symbols('b'));
      derivation.push(
        trees.node(
          '=',
          trees.product(trees.number(2), symbols('A')),
          trees.rectangle(base, symbols('h')),
        ),
      );
      if (areaFormula) derivation.push(equation('A', areaFormula));
      break;
    }
    case 'parallelogram-cut': {
      derivation.push(equation('A', symbols('A_r')));
      if (areaFormula) derivation.push(equation('A_r', areaFormula));
      break;
    }
    case 'layers': {
      derivation.push(
        equation('V', trees.product(symbols('B'), symbols(state.shape === 'cube' ? 's' : 'h'))),
      );
      break;
    }
    case 'faces': {
      const surface = outputs.find((output) => output.definition.key === 'surface');
      if (surface?.formula) derivation.push(equation('S', surface.formula));
      break;
    }
    case 'decompose': {
      const output = outputs.find((entry) => entry.definition.key === 'area');
      if (output?.measurement && composite && composite.cells.length <= 24) {
        derivation.push(equation('A', copyTree(output.measurement.magnitude, next)));
      }
      break;
    }
  }
  return {
    state,
    definition,
    scope,
    linked,
    bindingScope: outerScope,
    measurementBase,
    dimensions: triangle?.dimensions ?? dimensions,
    triangle: triangle?.triangle,
    outputs,
    variables: [...names].sort(),
    composite,
    derivation: [...derivation, ...(triangle?.derivation ?? [])],
  };
}

export function reverseGeometry(
  output: GeometryOutput,
  written: string,
  unit: Measurement['unit'],
): Expr {
  if (!output.measurement || output.status === 'invalid')
    throw new Error('Enter the dimensions required by the formula.');
  const target = parse(written);
  const known = evaluateValue(target);
  if (known.state !== 'resolved' || variables(target).length) {
    throw new Error('Enter a known numerical measurement.');
  }
  if (known.exact ? known.exact.n < 0n : known.value < 0)
    throw new Error('Enter a nonnegative measurement.');
  let id = 0;
  const next = () => 'geometry-equation-' + ++id;
  const sameUnit = convertMeasurement({ magnitude: target, unit }, output.measurement.unit, next);
  return geometryTrees(next).node(
    '=',
    copyTree(output.measurement.magnitude, next),
    copyTree(sameUnit.magnitude, next),
  );
}

export function geometryLabel(reading: GeometryReading): string {
  if (reading.status === 'unresolved' && reading.measurement)
    return format(reading.measurement.magnitude);
  if ('reason' in reading.result) return reading.result.reason;
  return '';
}
