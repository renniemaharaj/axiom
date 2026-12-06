import { findUnit, type LengthUnit } from '../measurement/units';
import type { DimensionField } from './definitions';
import type { GeometryReading } from './geometry';
import type { GeometryState } from './state';

export function geometryMeasurementBase(
  state: GeometryState,
  fields: readonly DimensionField[],
  linked: ReadonlyMap<string, GeometryReading>,
): LengthUnit | undefined {
  if (state.shape !== 'triangle' || !state.automaticUnits) return state.baseUnit;

  for (const field of fields) {
    const inputUnit = linked.get(field.key)?.measurement?.unit;
    const localUnit = state.dimensions[field.key]?.unit;
    const id = inputUnit && inputUnit !== '1' ? inputUnit : localUnit;
    const unit = id && findUnit(id);
    if (unit && unit.dimension === field.dimension && unit.base) return unit.base;
  }
  return undefined;
}
