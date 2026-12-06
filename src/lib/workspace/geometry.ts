import { triangleSides } from '../engine/geometry/triangle-model';
import { required } from '../invariant';
import {
  editGeometry,
  newGeometry,
  type GeometryEdit,
  type GeometryState,
} from '../engine/geometry/state';
import {
  projectGeometry,
  reverseGeometry,
  type GeometryOutput,
  type GeometryProjection,
} from '../engine/geometry/geometry';
import type { ShapeId } from '../engine/geometry/definitions';
import { format, parse, type Expr } from '../engine/mathematics/expression';
import { magnitudeTree, scopedMagnitude } from './signals';
import type { UnitId } from '../engine/measurement/units';
import type { Point } from '../engine/scene/model';
import { rewrite, verify } from '../engine/transformations/transform';
import { beginDerivation, legacyChange, recordStep, stepAt, type DerivationStep } from './derivations';
import type { ExpressionItem } from './project';

export function geometryItem(shape: ShapeId, id: string, position: Point): ExpressionItem {
  const state = newGeometry(shape);
  const projection = projectGeometry(state);
  const expressions = [projection.outputs[0]?.measurement?.magnitude ?? parse('0', id)];
  return {
    id,
    position,
    kind: 'expression',
    name: projection.definition.name,
    expressions,
    derivation: beginDerivation(expressions, { geometry: state }),
  };
}

const operationLabels = {
  triangle: 'Change triangle constraint',
  'triangle-clear': 'Clear explicit triangle measurements',
  dimension: 'Change dimension',
  'dimension-source': 'Change dimension',
  'rename-dimension': 'Rename dimension symbol',
  'base-unit': 'Change default measurement unit',
  'automatic-units': 'Use automatic measurement units',
  unit: 'Set dimension unit',
  'output-unit': 'Convert measurement',
  assignment: 'Substitute variable',
  parts: 'Decompose composite region',
  pose: 'Transform shape',
  scale: 'Scale shape',
  derive: 'Derive geometry formula',
};

export function recordGeometry(
  item: ExpressionItem,
  base: string,
  edit: GeometryEdit,
  id: string,
  branch?: string,
  outputKey?: string,
  current?: GeometryProjection,
): ExpressionItem {
  const history = required(item.derivation, 'This shape has no geometry history.');
  const previous = stepAt(history, base);
  const state = required(previous.geometry, 'Geometry is absent at this step.');
  if (edit.kind === 'dimension-source' && current?.linked.has(edit.key)) {
    throw new Error('Disconnect the input before editing this dimension.');
  }
  if (edit.kind === 'triangle' && edit.settings.base && current?.linked.has('h')) {
    throw new Error('Disconnect the altitude input before changing the base.');
  }
  let editable = state;
  if (
    state.shape === 'triangle' &&
    state.starterSides === undefined &&
    edit.kind === 'triangle' &&
    edit.settings.classification
  ) {
    const original = history.steps[0]?.geometry;
    const sample = newGeometry('triangle');
    const starterSides = triangleSides.filter((side) => {
      const entry = original?.dimensions[side];
      if (
        !entry ||
        entry.text !== sample.dimensions[side]?.text ||
        (entry.unit !== '1' && entry.unit !== original?.baseUnit)
      )
        return false;
      let step = previous;
      while (step.parent) {
        const parent = stepAt(history, step.parent);
        if (
          JSON.stringify(step.geometry?.dimensions[side]) !==
          JSON.stringify(parent.geometry?.dimensions[side])
        )
          return false;
        step = parent;
      }
      return true;
    });
    editable = { ...state, starterSides };
  }
  const change =
    edit.kind === 'triangle' && Object.hasOwn(edit.settings, 'solution')
      ? {
          ...edit,
          settings: {
            ...edit.settings,
            solutionBasis:
              edit.settings.solution === undefined ? undefined : current?.triangle?.solutionBasis,
          },
        }
      : edit;
  const next = editGeometry(editable, change);
  if (JSON.stringify(state) === JSON.stringify(next)) return item;
  const before = required(previous.expressions[0], 'The shape has no formula snapshot.');
  const projection = projectGeometry(next, current?.linked, current?.bindingScope);
  if (edit.kind === 'dimension-source' && next.shape !== 'triangle') {
    const reading = projection.dimensions.get(edit.key);
    if (reading?.status === 'invalid' && 'reason' in reading.result)
      throw new Error(reading.result.reason);
  }
  const output =
    projection.outputs.find((candidate) => candidate.definition.key === outputKey) ??
    projection.outputs[0];
  const illustrated =
    edit.kind === 'derive' || (edit.kind === 'triangle' && edit.settings.explore)
      ? projection.derivation.at(-1)
      : undefined;
  const after = illustrated ?? output?.measurement?.magnitude ?? output?.formula ?? before;
  const label =
    edit.kind === 'pose' || edit.kind === 'triangle' ? edit.label : operationLabels[edit.kind];
  return recordGeometrySnapshot(item, previous, {
    geometry: next,
    after,
    label,
    rule: 'geometry-' + edit.kind,
    id,
    branch,
  });
}

interface GeometrySnapshot {
  geometry: GeometryState;
  after: Expr;
  label: string;
  rule: string;
  id: string;
  branch?: string | undefined;
  conditions?: string[];
  modification?: boolean;
}

export function recordGeometrySnapshot(
  item: ExpressionItem,
  previous: DerivationStep,
  snapshot: GeometrySnapshot,
): ExpressionItem {
  const history = required(item.derivation, 'This shape has no geometry history.');
  const line = 0;
  const before = required(previous.expressions[line], 'The shape has no formula snapshot.');
  const { after, label, rule, id, branch, conditions = [], modification = true } = snapshot;
  const change = legacyChange(
    rewrite(before, after, label, { status: 'valid', reason: label }),
    rule,
    modification || verify(before, after).status !== 'valid',
  );
  const derivation = recordStep(
    history,
    previous.id,
    id,
    [{ line, change: { ...change, conditions } }],
    branch,
    undefined,
    undefined,
    { geometry: snapshot.geometry },
  );
  return { ...item, expressions: stepAt(derivation).expressions, derivation };
}

export function geometryCalculation(
  geometry: GeometryProjection,
  output: GeometryOutput,
  id: string,
  position: Point,
  target?: { text: string; unit: UnitId },
): ExpressionItem {
  if (!output.measurement || output.status === 'invalid')
    throw new Error('This formula needs valid dimensions.');
  const scoped = target
    ? scopedMagnitude(output.measurement.magnitude, output.conditions, geometry.scope)
    : { expression: output.measurement.magnitude, conditions: output.conditions };
  const manualBindings = !target
    ? Object.fromEntries(
        [...geometry.scope.values].flatMap(([name, value]) =>
          !value.unit || value.unit === '1' ? [[name, format(magnitudeTree(value))]] : [],
        ),
      )
    : undefined;
  const measured = { ...output, measurement: { ...output.measurement, magnitude: scoped.expression } };
  const expression = target ? reverseGeometry(measured, target.text, target.unit) : scoped.expression;
  const original: Expr = { id: id + '-output', kind: 'symbol', value: output.definition.symbol };
  const label = target ? 'Construct geometry equation' : 'Construct geometry formula';
  const change = {
    ...legacyChange(
      rewrite(original, expression, label, { status: 'valid', reason: label }),
      'geometry-construction',
      true,
    ),
    conditions: scoped.conditions,
  };
  const derivation = recordStep(
    beginDerivation([original]),
    'original',
    id + '-formula',
    [{ line: 0, change }],
    undefined,
    undefined,
    undefined,
    { unit: target ? undefined : output.measurement.unit },
  );
  const expressions = stepAt(derivation).expressions;
  return {
    id,
    kind: 'expression',
    name: geometry.definition.name + ' ' + output.definition.label.toLowerCase(),
    position,
    expressions,
    manualBindings,
    derivation,
  };
}
