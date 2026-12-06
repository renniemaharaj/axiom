import { exact, parse, tryExact, ungroup, type Expr } from '../mathematics/expression';
import { multiplicativeScope, pendingShift } from '../mathematics/pending-shift';
import { one, Rational } from '../mathematics/rational';
import { indexExpression, product } from '../mathematics/structure';

export interface NormalizationSettings {
  integer: number;
  decimalPlace: number;
  fraction: number;
  round: number;
  powerOfTen: number;
  digits: number;
  fractionalScale: number;
  balance: number;
  excessImbalance: number;
  baseThreshold: number;
  maximumThreshold: number;
  adaptiveMargin: number;
}

export const normalizationDefaults: NormalizationSettings = {
  integer: 6,
  decimalPlace: 2,
  fraction: 8,
  round: 2,
  powerOfTen: 9,
  digits: 1,
  fractionalScale: 3.5,
  balance: 0.75,
  excessImbalance: 4,
  baseThreshold: 1.5,
  maximumThreshold: 4,
  adaptiveMargin: 0.5,
};

export function numericFactor(node: Expr): Rational | undefined {
  const value = ungroup(node);
  if (value.kind === 'number') return exact(value);
  if (value.kind !== 'operation') return;
  if (value.op === 'neg' && numericFactor(value.args[0])) return exact(value);
  if (value.op === '/' && value.args.every((arg) => ungroup(arg).kind === 'number'))
    return tryExact(value);
  return undefined;
}

export function factorPairs(root: Expr, selected: string): Expr[] {
  const index = indexExpression(root);
  const start = index.get(selected);
  if (!start || !numericFactor(start.node)) return [];

  const region = multiplicativeScope(root, start.node, true);

  function factors(node: Expr): Expr[] {
    if (node.id === selected) return [];
    const containsSelection = node.kind === 'operation' && indexExpression(node).has(selected);
    if (!containsSelection && numericFactor(node)) return [node];
    if (node.kind !== 'operation') return [];
    const shift = pendingShift(node);
    if (shift) return factors(shift.working);
    if (product(node) || ['group', 'neg'].includes(node.op)) return node.args.flatMap(factors);
    return [];
  }

  return factors(region);
}

function magnitudeLog(value: Rational): number {
  const log = (digits: string) =>
    digits.length -
    1 +
    Math.log10(Number(digits.slice(0, 14)) / 10 ** (Math.min(14, digits.length) - 1));
  return log(String(value.n < 0n ? -value.n : value.n)) - log(String(value.d));
}

function decimalPlaces(value: Rational): number | undefined {
  let denominator = value.d;
  let twos = 0;
  let fives = 0;
  while (denominator % 2n === 0n) {
    denominator /= 2n;
    twos++;
  }
  while (denominator % 5n === 0n) {
    denominator /= 5n;
    fives++;
  }
  return denominator === 1n ? Math.max(twos, fives) : undefined;
}

function features(value: Rational) {
  const decimal = decimalPlaces(value);
  const digits = String(value.n < 0n ? -value.n : value.n).replace(/0+$/, '');
  return {
    integer: Number(value.d === 1n),
    decimal: decimal ?? 0,
    fraction: Number(decimal === undefined),
    round: Number(value.d === 1n && digits.length === 1 && value.n % 10n === 0n),
    power: Number(value.d === 1n && digits === '1' && value.n % 10n === 0n),
    digits: digits.length + (value.d === 1n ? 0 : String(value.d).length),
  };
}

export function exactAmount(source: string): Rational | undefined {
  const text = source.trim();
  if (!text || text.length > 140) return;
  return exact(parse(text));
}

export function scaleFactors(
  a: Rational,
  b: Rational,
  scale: Rational,
): { left: Rational; right: Rational } {
  return { left: a.multiply(scale), right: b.divide(scale) };
}

interface NormalizationScore {
  left: Rational;
  right: Rational;
  scale: Rational;
  imbalance: number;
  threshold: number;
  unitFactor: boolean;
  withinThreshold: boolean;
  score: number;
  recommended: boolean;
  reasons: string[];
}

export function describeNormalization(
  first: Expr,
  second: Expr,
  source: string,
): NormalizationScore | undefined {
  try {
    const left = numericFactor(first);
    const right = numericFactor(second);
    const scale = exactAmount(source);
    if (left && right && scale?.n) return scoreNormalization(left, right, scale);
  } catch {
    return undefined;
  }
  return undefined;
}

export function scoreNormalization(
  a: Rational,
  b: Rational,
  scale: Rational,
  settings = normalizationDefaults,
): NormalizationScore {
  if (!scale.n) throw new RangeError('Normalization requires a nonzero scale.');
  const { left, right } = scaleFactors(a, b, scale);
  const previous = [features(a), features(b)] as const;
  const next = [features(left), features(right)] as const;
  const delta = (key: keyof ReturnType<typeof features>) =>
    next[0][key] + next[1][key] - previous[0][key] - previous[1][key];
  const zero = !a.n || !b.n;
  const originalImbalance = zero ? 0 : Math.abs(magnitudeLog(a) - magnitudeLog(b));
  const imbalance = zero ? Infinity : Math.abs(magnitudeLog(left) - magnitudeLog(right));
  const threshold = Math.max(
    settings.baseThreshold,
    Math.min(settings.maximumThreshold, originalImbalance + settings.adaptiveMargin),
  );
  const unitFactor = [left, right].some((value) => value.n === value.d || value.n === -value.d);
  const withinThreshold = imbalance <= threshold;
  const cleanliness =
    delta('integer') * settings.integer -
    delta('decimal') * settings.decimalPlace -
    delta('fraction') * settings.fraction +
    delta('round') * settings.round +
    delta('power') * settings.powerOfTen -
    delta('digits') * settings.digits;
  const balance =
    (originalImbalance - imbalance) * settings.balance -
    Math.max(0, imbalance - threshold) * settings.excessImbalance;

  return {
    left,
    right,
    scale,
    imbalance,
    threshold,
    unitFactor,
    withinThreshold,
    score: cleanliness + balance - (scale.d === 1n ? 0 : settings.fractionalScale),
    recommended: !zero && withinThreshold && !unitFactor && scale.n !== scale.d,
    reasons: [
      ...(delta('power') > 0 ? ['Produces a power of ten'] : []),
      ...(delta('integer') > 0 ? ['Produces more integers'] : []),
      ...(delta('digits') < 0 ? ['Uses fewer significant digits'] : []),
      ...(imbalance < originalImbalance ? ['Balances the factor magnitudes'] : []),
      ...(zero
        ? ['A zero factor has no useful magnitude balance']
        : !withinThreshold
          ? ['Exceeds the recommended factor balance']
          : []),
      ...(unitFactor ? ['Reduces a factor to 1 or −1'] : []),
    ],
  };
}

export function rankScales(
  a: Rational,
  b: Rational,
  settings = normalizationDefaults,
): NormalizationScore[] {
  const scales = new Map<string, Rational>();
  function add(value: Rational) {
    if (value.n > 0n && value.n !== value.d) scales.set(value.toString(), value);
  }

  for (const factor of [2, 3, 4, 5, 6, 8, 10, 16, 20, 25, 50, 100, 1000]) {
    const value = new Rational(BigInt(factor));
    add(value);
    add(one.divide(value));
  }

  const absolute = (value: Rational) => (value.n < 0n ? value.negate() : value);
  for (const benchmark of [5, 10, 25, 50, 100, 250, 1000, 10000]) {
    const target = new Rational(BigInt(benchmark));
    if (a.n) add(target.divide(absolute(a)));
    add(absolute(b).divide(target));
  }

  return [...scales.values()]
    .map((scale) => scoreNormalization(a, b, scale, settings))
    .sort(
      (left, right) =>
        Number(right.recommended) - Number(left.recommended) ||
        right.score - left.score ||
        left.scale.toString().length - right.scale.toString().length ||
        left.scale.toString().localeCompare(right.scale.toString(), 'en'),
    );
}

export function normalizationCandidates(
  root: Expr,
  selected: string,
  settings = normalizationDefaults,
): { node: Expr; scales: NormalizationScore[] }[] {
  const source = indexExpression(root).get(selected)?.node;
  const value = source && numericFactor(source);
  if (!value) return [];

  const candidates = factorPairs(root, selected).flatMap((node) => {
    const factor = numericFactor(node);
    return factor ? [{ node, scales: rankScales(value, factor, settings) }] : [];
  });
  return candidates.sort(
    (first, second) =>
      Number(second.scales[0]?.recommended ?? false) - Number(first.scales[0]?.recommended ?? false) ||
      (second.scales[0]?.score ?? -Infinity) - (first.scales[0]?.score ?? -Infinity),
  );
}
