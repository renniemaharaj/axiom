export const trigFunctions = ['sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan'] as const;
export type TrigFunction = (typeof trigFunctions)[number];
export type AngleUnit = 'deg' | 'rad';

export function isTrig(op: string): op is TrigFunction {
  return (trigFunctions as readonly string[]).includes(op);
}

export function isAngleUnit(unit: string | undefined): unit is AngleUnit {
  return unit === 'deg' || unit === 'rad';
}

const sine = ['0', 'sqrt(6)/4-sqrt(2)/4', '1/2', 'sqrt(2)/2', 'sqrt(3)/2', 'sqrt(6)/4+sqrt(2)/4', '1'];

export function specialTrig(op: TrigFunction, degrees: number): string | undefined {
  if (op === 'cos') return specialTrig('sin', 90 - degrees);
  if (op === 'tan') {
    const angle = ((degrees % 180) + 180) % 180;
    if (angle % 15 !== 0) return;
    return [
      '0',
      '2-sqrt(3)',
      'sqrt(3)/3',
      '1',
      'sqrt(3)',
      '2+sqrt(3)',
      undefined,
      '-(2+sqrt(3))',
      '-sqrt(3)',
      '-1',
      '-sqrt(3)/3',
      'sqrt(3)-2',
    ][angle / 15];
  }
  if (op !== 'sin') return;
  const angle = ((degrees % 360) + 360) % 360;
  if (angle % 15 !== 0) return;
  const step = angle / 15;
  const half = step % 12;
  const value = sine[Math.min(half, 12 - half)];
  return step >= 12 && value !== '0' ? '-(' + value + ')' : value;
}

export function inverseSpecialAngle(op: TrigFunction, value: number): number | undefined {
  const angles = Array.from({ length: 13 }, (_, index) => index * 15 - (op === 'arccos' ? 0 : 90));
  const direct = op === 'arccos' ? Math.cos : op === 'arcsin' ? Math.sin : Math.tan;
  return angles.find(
    (angle) =>
      (op !== 'arctan' || Math.abs(angle) !== 90) &&
      Math.abs(direct((angle * Math.PI) / 180) - value) <=
        2 * Number.EPSILON * Math.max(1, Math.abs(value)),
  );
}
