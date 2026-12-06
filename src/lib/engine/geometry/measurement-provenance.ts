import type { GeometryReading } from './geometry';

export type MeasurementProvenance =
  'input' | 'local' | 'derived' | 'constraint' | 'unresolved' | 'conflict';

export const provenanceLabel: Record<MeasurementProvenance, string> = {
  input: 'Connected input',
  local: 'Locally defined',
  derived: 'Derived',
  constraint: 'Classification constraint',
  unresolved: 'Unresolved',
  conflict: 'Conflicting or invalid',
};

export function measurementProvenance(reading?: GeometryReading): MeasurementProvenance {
  if (reading?.status === 'invalid') return 'conflict';
  if (reading?.result.state !== 'resolved') return 'unresolved';
  switch (reading.measurementState) {
    case 'connected':
      return 'input';
    case 'explicit':
      return 'local';
    case 'derived':
      return 'derived';
    case 'classification':
      return 'constraint';
    default:
      return 'unresolved';
  }
}
