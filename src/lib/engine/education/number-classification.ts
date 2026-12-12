export function factorPairs(value: number): [number, number][] {
  if (!Number.isSafeInteger(value) || value === 0) return [];
  const magnitude = Math.abs(value);
  const pairs: [number, number][] = [];
  for (let divisor = 1; divisor * divisor <= magnitude; divisor++) {
    if (magnitude % divisor === 0) pairs.push([divisor, magnitude / divisor]);
  }
  return pairs;
}

export interface IntegerClassification {
  even: boolean;
  prime: boolean;
  composite: boolean;
  square: number | undefined;
  cube: number | undefined;
  triangular: number | undefined;
  perfect: boolean;
  pairs: [number, number][];
  divisorSum: number;
  properDivisors: number[];
}

export function classifyInteger(value: number): IntegerClassification {
  if (!Number.isSafeInteger(value)) throw new RangeError('Enter a whole number.');

  const pairs = factorPairs(value);
  const properDivisors = [...new Set(pairs.flat())]
    .filter((part) => part > 0 && part < value)
    .sort((a, b) => a - b);
  const divisorSum = properDivisors.reduce((sum, part) => sum + part, 0);
  const squareRoot = Math.floor(Math.sqrt(Math.abs(value)));
  const cubeRoot = Math.round(Math.cbrt(value));
  const triangularIndex = Math.floor((Math.sqrt(8 * value + 1) - 1) / 2);

  return {
    even: value % 2 === 0,
    prime: value > 1 && pairs.length === 1 && pairs[0]?.[0] !== pairs[0]?.[1],
    composite: value > 1 && (pairs.length > 1 || pairs[0]?.[0] === pairs[0]?.[1]),
    square: value >= 0 && squareRoot ** 2 === value ? squareRoot : undefined,
    cube: cubeRoot ** 3 === value ? cubeRoot : undefined,
    triangular:
      value >= 0 && (triangularIndex * (triangularIndex + 1)) / 2 === value
        ? triangularIndex
        : undefined,
    perfect: value > 1 && divisorSum === value,
    pairs,
    divisorSum,
    properDivisors,
  };
}

export function sieve(limit: number, through: number): Map<number, number> {
  const removed = new Map<number, number>();
  for (let base = 2; base <= Math.min(through, Math.floor(Math.sqrt(limit))); base++) {
    if (removed.has(base)) continue;
    for (let multiple = base * base; multiple <= limit; multiple += base) {
      if (!removed.has(multiple)) removed.set(multiple, base);
    }
  }
  return removed;
}
