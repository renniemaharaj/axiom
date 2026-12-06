import { required } from '../invariant';
import { assignment } from '../engine/mathematics/evaluation';
import { isRelation, ungroup } from '../engine/mathematics/expression';
import { freshIdentities, replaceNodes } from '../engine/mathematics/structure';
import { convertMeasurement } from '../engine/measurement/measurement';
import type { UnitId } from '../engine/measurement/units';
import { rewrite } from '../engine/transformations/transform';
import { legacyChange, recordStep, stepAt } from './derivations';
import type { ExpressionItem } from './project';

export function recordMeasurementConversion(
  item: ExpressionItem,
  step: string,
  id: string,
  unit: UnitId,
  branch?: string,
): ExpressionItem {
  const history = required(item.derivation, 'The expression has no measurement history.');
  const source = stepAt(history, step);
  if (source.unit === unit) return item;

  const previous = required(source.expressions[0], 'No measurement magnitude is available.');
  const from = required(source.unit, 'This expression has no measurement unit.');
  const named = assignment(previous);
  const root = ungroup(previous);
  if (!named && root.kind === 'operation' && (isRelation(root.op) || root.op === '∨')) {
    throw new Error('Select a measurement magnitude to convert.');
  }
  const converted = convertMeasurement(
    { magnitude: named?.body ?? previous, unit: from },
    unit,
    freshIdentities(previous, id + '-conversion'),
  );
  const expression = named
    ? replaceNodes(previous, new Map([[named.body.id, converted.magnitude]]))
    : converted.magnitude;
  const label = 'Convert ' + from + ' to ' + unit;
  const change = legacyChange(
    rewrite(previous, expression, label, {
      status: 'valid',
      reason: 'The unit conversion preserves the physical magnitude.',
    }),
    'measurement-conversion',
    true,
  );
  const derivation = recordStep(
    history,
    source.id,
    id,
    [{ line: 0, change }],
    branch,
    undefined,
    undefined,
    { unit },
  );
  return { ...item, derivation, expressions: stepAt(derivation).expressions };
}
