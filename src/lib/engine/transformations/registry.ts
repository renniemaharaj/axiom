import { decimalScale, exact, format, isRelation, operator, parse, ungroup, walk, type Expr } from '../mathematics/expression';
import { multiplicativeScope, pendingShift, shiftExpression, withinShiftScope, type ShiftDirection } from '../mathematics/pending-shift';
import { coefficients, symbolic } from '../mathematics/polynomial';
import { one, Rational } from '../mathematics/rational';
import {
  copyTree, decimalTree, freshIdentities, indexExpression, operation, product, rationalTree, replaceNodes,
} from '../mathematics/structure';
import { factorPairs, numericFactor, rankScales } from './normalization';
import type { Correspondence, Transformation } from './transform';

export type Proof = 'equivalent' | 'solution-set' | 'conditional' | 'modification' | 'unverified';

export interface RuleRequest {
  rule: string;
  source: string;
  target?: string;
  placement?: 'before' | 'after' | 'onto';
  argument?: string;
  sourceReference?: { tile: string; step: string; element: string };
}

export interface MathematicalChange extends Transformation {
  rule: string;
  proof: Proof;
  conditions: string[];
  request?: RuleRequest;
  affected?: { before: string[]; after: string[] };
  animation?: string;
}

interface RuleContext {
  root: Expr;
  source: Expr;
  target?: Expr;
  request: RuleRequest;
  id: () => string;
  index: ReturnType<typeof indexExpression>;
}

interface RuleResult {
  after: Expr;
  reason?: string;
  conditions?: string[];
  proof?: Proof;
  lineage?: Correspondence[];
  affected?: string[];
}

interface Rule {
  id: string;
  name: string;
  explanation: string;
  icon: 'play' | 'group' | 'combine' | 'factor' | 'balance' | 'fraction' | 'edit' | 'left' | 'right' | 'normalize' | 'substitute';
  parameter?: string;
  available: (context: RuleContext) => boolean;
  applies: (context: RuleContext) => RuleResult;
}

const rules = new Map<string, Rule>();
export function registerTransformation(rule: Rule): void {
  if (rules.has(rule.id)) throw new Error('Duplicate mathematical rule: ' + rule.id);
  rules.set(rule.id, rule);
}

function requireValue<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new Error(message);
  return value;
}

function exactParameter(context: RuleContext): Rational {
  const text = context.request.argument?.trim();
  if (!text || text.length > 140) throw new Error('Enter an exact numerical amount.');
  return requireValue(exact(parse(text)), 'Enter an exact numerical amount.');
}

const op = (node: Expr, ...tokens: string[]) => node.kind === 'operation' && tokens.includes(node.op);
const grouped = (node: Expr, id: () => string) => operation(id(), 'group', node);
const replaced = (context: RuleContext, after: Expr): RuleResult => ({
  after: replaceNodes(context.root, new Map([[context.source.id, after]])),
});

function replacePair(context: RuleContext, first: Expr, second: Expr): RuleResult {
  if (!context.target) throw new Error('Select a second mathematical element.');
  return { after: replaceNodes(context.root, new Map([
    [context.source.id, first], [context.target.id, second],
  ])) };
}

function knownExact(node: Expr): Rational | undefined {
  try {
    return exact(node);
  } catch {
    return undefined;
  }
}

function isAtomicValue(node: Expr): boolean {
  const value = ungroup(node);
  return value.kind === 'number' || op(value, 'neg') && value.kind === 'operation'
    && ungroup(value.args[0]).kind === 'number';
}

function localResult(node: Expr): Rational | undefined {
  if (node.kind !== 'operation' || !operator(node.op)?.exact || ['group', '%'].includes(node.op)) return;
  const eligible = node.args.every((arg, index) =>
    isAtomicValue(arg) || !!numericFactor(ungroup(arg)) || (node.op === '<<' && index === 0 || node.op === '>>' && index === 1)
      && isAtomicValue(arg),
  );
  if (eligible) return exact(node);
}

registerTransformation({
  id: 'execute', name: 'Execute operation', icon: 'play',
  explanation: 'Evaluate the selected operation once its operands are ready.',
  available: ({ source }) => {
    try {
      const value = localResult(source);
      if (!value || source.kind !== 'operation') return false;
      const result = ['/', ':'].includes(source.op) ? rationalTree(value, () => 'preview') : decimalTree(value, () => 'preview', 'preview');
      return format(source) !== format(result);
    } catch {
      return false;
    }
  },
  applies: context => {
    const { source, id } = context;
    const value = requireValue(localResult(source), 'Complete the inner operations first.');
    const fraction = op(source, '/', ':');
    const after = fraction ? rationalTree(value, id, source.id) : decimalTree(value, id, source.id);
    return {
      ...replaced(context, after),
      lineage: source.kind === 'operation' ? source.args.map(arg => ({ from: arg.id, to: after.id })) : [],
    };
  },
});

registerTransformation({
  id: 'percent', name: 'Write as a fraction', icon: 'fraction',
  explanation: 'A percentage represents the displayed amount divided by 100.',
  available: ({ source }) => op(source, '%'),
  applies: context => {
    const source = context.source as Extract<Expr, { kind: 'operation' }>;
    return replaced(context, operation(source.id, '/', source.args[0], rationalTree(new Rational(100n), context.id)));
  },
});

registerTransformation({
  id: 'translate-percent', name: 'Translate percentage to pending shift', icon: 'left',
  explanation: 'Expose the working factors and defer division by 100.',
  available: ({ source }) => op(source, '%'),
  applies: ({ source, root, id }) => {
    if (source.kind !== 'operation') throw new Error('Select a percentage sign.');
    const scope = multiplicativeScope(root, source);
    const working = replaceNodes(scope, new Map([[source.id, source.args[0]]]));
    const count = rationalTree(new Rational(2n), id);
    const pending = shiftExpression(source.id, 'left', working, count);
    return {
      after: replaceNodes(root, new Map([[scope.id, pending]])),
      lineage: [{ from: source.id, to: pending.id }],
    };
  },
});

export function pendingShiftTargets(node: Expr): Expr[] {
  const pending = pendingShift(node);
  return pending?.places ? withinShiftScope(pending.working, part => !!shiftableValue(part)) : [];
}

function knownNumericFactor(node: Expr): Rational | undefined {
  try {
    return numericFactor(node);
  } catch {
    return undefined;
  }
}

function shiftableValue(node: Expr): Rational | undefined {
  const value = ungroup(node);
  if (product(value) && !walk(value).some(part => pendingShift(part))) return knownExact(value);
  return knownNumericFactor(node);
}

export function matchingPendingShifts(root: Expr, target: string, direction: ShiftDirection): Expr[] {
  const index = indexExpression(root);
  const matches: Expr[] = [];
  let parent = index.get(target)?.parent;
  while (parent) {
    if (pendingShift(parent)?.direction === direction && pendingShiftTargets(parent).some(part => part.id === target)) {
      matches.push(parent);
    }
    parent = index.get(parent.id)?.parent;
  }
  return matches;
}

registerTransformation({
  id: 'consume-shift', name: 'Consume pending shift', icon: 'left', parameter: 'Decimal places',
  explanation: 'Apply some or all of the pending shift to a compatible number in its scope.',
  available: ({ source }) => pendingShiftTargets(source).length > 0,
  applies: context => {
    const shift = requireValue(pendingShift(context.source), 'Select a pending shift.');
    const eligible = pendingShiftTargets(context.source);
    const target = context.target ?? (eligible.length === 1 ? eligible[0] : undefined);
    if (!target || !eligible.includes(target)) {
      throw new Error('Choose a number within the shift’s multiplicative scope.');
    }

    const places = exactParameter(context);
    const scale = decimalScale(places);
    if (places.n === 0n || places.n > BigInt(shift.places)) {
      throw new Error('Choose between 1 and ' + shift.places + ' decimal places.');
    }

    const value = shiftableValue(target)!;
    const adjusted = shift.direction === 'left' ? value.divide(scale) : value.multiply(scale);
    const shifted = decimalTree(adjusted, context.id, target.id);
    const working = replaceNodes(shift.working, new Map([[target.id, shifted]]));
    const remaining = shift.places - Number(places.n);
    const count = rationalTree(new Rational(BigInt(remaining)), context.id, shift.count.id);
    const after = remaining ? shiftExpression(context.source.id, shift.direction, working, count) : working;
    return {
      ...replaced(context, after),
      reason: remaining ? 'Applied ' + places + ' of ' + shift.places + ' places.' : 'Applied the full pending shift.',
      lineage: [{ from: context.source.id, to: remaining ? after.id : shifted.id }],
    };
  },
});

function percentProduct(context: RuleContext) {
  let candidate = ungroup(context.source);
  if (candidate.kind === 'operation' && candidate.op === '%') {
    let parent = context.index.get(candidate.id)?.parent;
    while (parent?.op === 'group') parent = context.index.get(parent.id)?.parent;
    if (!parent) return;
    candidate = parent;
  }
  if (candidate.kind !== 'operation' || !product(candidate)) return;

  const percentIndex = candidate.args.findIndex(child => op(ungroup(child), '%'));
  if (percentIndex === -1) return;
  const other = candidate.args[1 - percentIndex];
  const literal = ungroup(other);
  const magnitude = literal.kind === 'operation' && literal.op === 'neg' ? ungroup(literal.args[0]) : literal;
  if (magnitude.kind !== 'number') return;
  const [whole, fraction] = magnitude.value.split('.');
  const digits = (fraction?.replace(/0+$/, '') ?? '') ? magnitude.value : whole;
  const zeros = /^[1-9]\d*0+$/.test(digits) ? digits.length - digits.replace(/0+$/, '').length : 0;
  if (zeros > 102) return;

  const percent = ungroup(candidate.args[percentIndex]) as typeof candidate;
  return { candidate, percent, other, percentIndex, magnitude, digits, zeros };
}

registerTransformation({
  id: 'defer-percent', name: 'Remove trailing zeros and defer the shift', icon: 'left',
  explanation: 'Remove the percent sign and trailing zeros together, carrying the remaining decimal shift with the product.',
  available: context => !!percentProduct(context),
  applies: context => {
    const { candidate, percent, other, percentIndex, magnitude, digits, zeros } = requireValue(percentProduct(context),
      'Choose a percentage multiplied by a numerical literal.');
    const pending = 2 - zeros;
    const value = zeros ? digits.slice(0, -zeros) : digits || '0';
    const stripped = replaceNodes(other, new Map([[magnitude.id, { ...magnitude, value }]]));
    const args = percentIndex === 0 ? [percent.args[0], stripped] : [stripped, percent.args[0]];
    const inner = operation(candidate.id, candidate.op, ...args);
    const count = rationalTree(new Rational(BigInt(Math.abs(pending))), context.id);
    const shifted = pending > 0
      ? operation(context.id(), '<<', inner, count)
      : operation(context.id(), '>>', count, inner);
    return {
      after: replaceNodes(context.root, new Map([[candidate.id, pending ? shifted : inner]])),
      lineage: [{ from: percent.id, to: shifted.id }],
    };
  },
});

for (const direction of ['left', 'right'] as const) {
  registerTransformation({
    id: 'shift-' + direction, name: 'Shift decimal ' + direction, icon: direction,
    parameter: 'Decimal places',
    explanation: direction === 'left' ? 'Divide the selected number by 10 for each place.' : 'Multiply the selected number by 10 for each place.',
    available: ({ source }) => !!numericFactor(source),
    applies: context => {
      const value = requireValue(numericFactor(context.source), 'Select a numerical element.');
      const scale = decimalScale(exactParameter(context));
      const shifted = direction === 'left' ? value.divide(scale) : value.multiply(scale);
      return { ...replaced(context, decimalTree(shifted, context.id, context.source.id)), proof: 'modification' };
    },
  });
}

for (const direction of ['left', 'right'] as const) {
  registerTransformation({
    id: 'defer-' + direction, name: 'Shift and defer compensation', icon: direction,
    parameter: 'Decimal places',
    explanation: 'Shift this number and keep the inverse shift pending within the same scope.',
    available: ({ source }) => !!knownNumericFactor(source),
    applies: context => {
      const value = requireValue(knownNumericFactor(context.source), 'Select a numerical element.');
      const places = exactParameter(context);
      const scale = decimalScale(places);
      if (!places.n) throw new Error('Choose at least one decimal place.');
      const adjusted = direction === 'left' ? value.divide(scale) : value.multiply(scale);
      const shifted = decimalTree(adjusted, context.id, context.source.id);
      const count = rationalTree(places, context.id);
      const inverse = direction === 'left' ? 'right' : 'left';
      const scope = multiplicativeScope(context.root, context.source);
      const working = replaceNodes(scope, new Map([[context.source.id, shifted]]));
      const pending = shiftExpression(context.id(), inverse, working, count);
      return { after: replaceNodes(context.root, new Map([[scope.id, pending]])) };
    },
  });
}

registerTransformation({
  id: 'normalize', name: 'Normalize paired factors', icon: 'normalize', parameter: 'Multiply first factor by',
  explanation: 'Multiply one factor and divide its partner by the same nonzero amount, preserving the product.',
  available: ({ root, source }) => factorPairs(root, source.id).length > 0,
  applies: context => {
    const { source, target, root, id } = context;
    if (!target || !factorPairs(root, source.id).includes(target)) throw new Error('Choose two numerical factors in the same product.');
    const scale = exactParameter(context);
    if (!scale.n) throw new Error('The normalization factor must be nonzero.');
    const first = numericFactor(source)!.multiply(scale);
    const second = numericFactor(target)!.divide(scale);
    return {
      ...replacePair(context, decimalTree(first, id, source.id), decimalTree(second, id, target.id)),
      reason: `Multiply ${format(source)} by ${scale} and divide ${format(target)} by ${scale}. The product stays the same.`,
    };
  },
});

for (const direction of ['left', 'right'] as const) {
  registerTransformation({
    id: 'compensate-' + direction,
    name: 'Shift ' + direction + ' and compensate',
    icon: direction,
    parameter: 'Decimal places',
    explanation: 'Shift one number and move the other factor by the same number of places in the opposite direction.',
    available: ({ root, source }) => factorPairs(root, source.id).length > 0,
    applies: context => {
      const target = context.target;
      if (!target || !factorPairs(context.root, context.source.id).includes(target)) {
        throw new Error('Choose a compatible factor to compensate the shift.');
      }
      const scale = decimalScale(exactParameter(context));
      const amount = direction === 'left' ? one.divide(scale) : scale;
      const first = numericFactor(context.source)!.multiply(amount);
      const second = numericFactor(target)!.divide(amount);
      return replacePair(context, decimalTree(first, context.id, context.source.id), decimalTree(second, context.id, target.id));
    },
  });
}

registerTransformation({
  id: 'decompose', name: 'Decompose number', icon: 'group', parameter: 'First addend',
  explanation: 'Split the number into a sum with the same value.',
  available: ({ source }) => !!numericFactor(source),
  applies: context => {
    const number = requireValue(numericFactor(context.source), 'Select a number.');
    const first = exactParameter(context);
    const second = number.subtract(first);
    return replaced(context, operation(context.source.id, '+', rationalTree(first, context.id), rationalTree(second, context.id)));
  },
});

registerTransformation({
  id: 'factor-number', name: 'Factor number', icon: 'factor', parameter: 'Integer factor',
  explanation: 'Write this integer as a product of two integer factors.',
  available: ({ source }) => {
    const value = numericFactor(source);
    return !!value?.n && value.d === 1n && value.n !== 1n && value.n !== -1n;
  },
  applies: context => {
    const value = requireValue(numericFactor(context.source), 'Select an integer.');
    const factor = exactParameter(context);
    if (factor.d !== 1n || factor.n === 0n || value.n % factor.n) throw new Error('Enter an exact integer divisor.');
    return replaced(context, operation(context.source.id, '*', rationalTree(factor, context.id), rationalTree(value.divide(factor), context.id)));
  },
});

registerTransformation({
  id: 'negate', name: 'Negate number', icon: 'edit',
  explanation: 'Change the sign of the selected numerical value.',
  available: ({ source }) => !!numericFactor(source)?.n,
  applies: context => ({
    ...replaced(context, decimalTree(numericFactor(context.source)!.negate(), context.id, context.source.id)),
    proof: 'modification',
  }),
});

registerTransformation({
  id: 'decimal-form', name: 'Use simplest exact numeral', icon: 'edit',
  explanation: 'Remove redundant zeros or write a terminating decimal.',
  available: ({ source }) => {
    const value = numericFactor(source);
    return !!value && format(decimalTree(value, () => 'preview', 'preview')) !== format(source);
  },
  applies: context => replaced(context, decimalTree(numericFactor(context.source)!, context.id, context.source.id)),
});

function sameTree(a: Expr, b: Expr): boolean {
  const left = ungroup(a);
  const right = ungroup(b);
  if (left.kind === 'operation' && right.kind === 'operation') {
    return (left.op === right.op || product(left) && product(right)) && left.args.length === right.args.length
      && left.args.every((arg, index) => sameTree(arg, right.args[index]));
  }
  if (left.kind === 'operation' || right.kind === 'operation' || left.kind !== right.kind) return false;
  return left.value === right.value;
}

function flatten(node: Expr, match: (value: Expr) => boolean): Expr[] {
  if (node.kind !== 'operation' || !match(node)) return [node];
  return node.args.flatMap(child => flatten(child, match));
}

function chain(items: Expr[], token: string, id: () => string, finalId?: string): Expr {
  if (!items.length) return rationalTree(one, id);
  return items.slice(1).reduce((left, right, index) =>
    operation(index === items.length - 2 && finalId ? finalId : id(), token, left, right), items[0]);
}

function commonContext(context: RuleContext, predicate: (node: Expr) => boolean) {
  if (!context.target) return;
  let location = context.index.get(context.source.id)?.parent;
  while (location) {
    if (predicate(location) && walk(location).some(node => node.id === context.target?.id)) return location;
    location = context.index.get(location.id)?.parent;
  }
}

registerTransformation({
  id: 'ungroup', name: 'Remove redundant parentheses', icon: 'group',
  explanation: 'Remove a written group when precedence still preserves the structure.',
  available: context => {
    if (context.source.kind !== 'operation' || context.source.op !== 'group') return false;
    const parent = context.index.get(context.source.id)?.parent;
    const next = replaced(context, context.source.args[0]).after;
    if (!parent || op(parent, '/', 'sqrt', 'group', '=', '+') && op(context.source.args[0], '+')) return true;
    return !format(next).includes(format(context.source));
  },
  applies: context => replaced(context, (context.source as Extract<Expr, { kind: 'operation' }>).args[0]),
});

registerTransformation({
  id: 'regroup', name: 'Regroup associative terms', icon: 'group',
  explanation: 'Change which terms are grouped first using the associative property.',
  available: ({ source }) => source.kind === 'operation' && (source.op === '+' || product(source))
    && source.args.some(arg => op(ungroup(arg), source.op) || product(source) && product(ungroup(arg))),
  applies: context => {
    const source = context.source as Extract<Expr, { kind: 'operation' }>;
    const [left, right] = source.args.map(ungroup);
    if (left.kind === 'operation' && (left.op === source.op || product(left) && product(source))) {
      return replaced(context, operation(source.id, source.op, left.args[0], grouped(operation(left.id, source.op, left.args[1], source.args[1]), context.id)));
    }
    if (right.kind !== 'operation') throw new Error('Select three associative terms.');
    return replaced(context, operation(source.id, source.op, grouped(operation(right.id, source.op, source.args[0], right.args[0]), context.id), right.args[1]));
  },
});

function distributiveTarget(context: RuleContext) {
  const node = ungroup(context.source);
  const parent = context.index.get(context.source.id)?.parent;
  for (const candidate of [node, parent]) {
    if (!candidate || candidate.kind !== 'operation' || !product(candidate)) continue;
    const position = candidate.args.findIndex(part => op(ungroup(part), '+', '-'));
    if (position >= 0) return { product: candidate, position };
  }
}

registerTransformation({
  id: 'distribute', name: 'Distribute factor', icon: 'group',
  explanation: 'Multiply the outside factor by each term inside the selected sum or difference.',
  available: context => !!distributiveTarget(context),
  applies: context => {
    const distribution = requireValue(distributiveTarget(context), 'Select a product with a grouped sum or difference.');
    const { product: expression, position } = distribution;
    const sum = ungroup(expression.args[position]) as typeof expression;
    const factor = expression.args[1 - position];
    const clone = copyTree(factor, context.id);
    const factors = [factor, clone];
    const terms = sum.args.map((term, index) => operation(context.id(), '*',
      ...(position === 0 ? [term, factors[index]] : [factors[index], term])));
    const after = operation(expression.id, sum.op, ...terms);
    return {
      after: replaceNodes(context.root, new Map([[expression.id, after]])),
      lineage: walk(clone).map((node, index) => ({ from: walk(factor)[index].id, to: node.id })),
    };
  },
});

interface SignedTerm {
  node: Expr;
  sign: 1 | -1;
}

function signedTerms(root: Expr, sign: 1 | -1 = 1): SignedTerm[] {
  if (root.kind !== 'operation' || !['+', '-'].includes(root.op)) return [{ node: root, sign }];
  return [
    ...signedTerms(root.args[0], sign),
    ...signedTerms(root.args[1], root.op === '-' ? sign === 1 ? -1 : 1 : sign),
  ];
}

function termChain(terms: SignedTerm[], id: () => string, last?: string): Expr {
  if (!terms.length) return rationalTree(new Rational(0n), id);
  const first = terms[0].sign === 1 ? terms[0].node : operation(id(), 'neg', terms[0].node);
  return terms.slice(1).reduce((left, term, index) =>
    operation(index === terms.length - 2 && last ? last : id(), term.sign === 1 ? '+' : '-', left, term.node), first);
}

registerTransformation({
  id: 'commute', name: 'Reorder terms or factors', icon: 'combine',
  explanation: 'Reorder terms with their signs or factors in the same product.',
  available: ({ source, target }) => source.id !== target?.id && (!!target || op(source, '+', '*', '·')),
  applies: context => {
    if (!context.target) {
      const source = context.source as Extract<Expr, { kind: 'operation' }>;
      return replaced(context, operation(source.id, source.op, source.args[1], source.args[0]));
    }

    const container = requireValue(commonContext(context, node => op(node, '+', '-') || product(node)),
      'Reorder elements within the same sum or product.');
    const multiplication = product(container);
    const terms = multiplication
      ? flatten(container, product).map((node): SignedTerm => ({ node, sign: 1 }))
      : signedTerms(container);
    const first = terms.findIndex(term => term.node.id === context.source.id);
    const second = terms.findIndex(term => term.node.id === context.target?.id);
    if (first < 0 || second < 0 || first === second) throw new Error('Choose whole terms or factors at the same level.');
    const [removed] = terms.splice(first, 1);
    const destination = terms.findIndex(term => term.node.id === context.target?.id);
    terms.splice(destination + Number(context.request.placement === 'after'), 0, removed);
    const after = multiplication ? chain(terms.map(term => term.node), container.op, context.id, container.id)
      : termChain(terms, context.id, container.id);
    return { after: replaceNodes(context.root, new Map([[container.id, after]])) };
  },
});

function monomial(node: Expr) {
  if (hasPendingShift(node)) return;
  try {
    const form = symbolic(node);
    const denominator = form.denominator.get('');
    if (form.guards.size || form.numerator.size !== 1 || form.denominator.size !== 1 || !denominator) return;
    const [key, value] = [...form.numerator][0];
    return { key, value: value.divide(denominator) };
  } catch {
    return;
  }
}

function monomialTree(key: string, value: Rational, original: Expr, id: () => string): Expr {
  if (!key || !value.n) return rationalTree(value, id, original.id);
  const originalSymbols = walk(original).filter(node => node.kind === 'symbol');
  const variables = key.split(' ');
  const factors = [...new Set(variables)].map(name => {
    const variable = originalSymbols.find(node => node.kind === 'symbol' && node.value === name)
      ?? { kind: 'symbol' as const, id: id(), value: name };
    const count = variables.filter(part => part === name).length;
    return count === 1 ? variable : operation(id(), '^', variable, rationalTree(new Rational(BigInt(count)), id));
  });
  if (value.n === -value.d) return operation(id(), 'neg', chain(factors, '·', id));
  if (value.n !== value.d) factors.unshift(rationalTree(value, id));
  return chain(factors, '·', id);
}

function matchingTerms(context: RuleContext) {
  const container = context.target ? commonContext(context, node => op(node, '+', '-')) : context.source;
  if (!container || !op(container, '+', '-')) return;
  const terms = signedTerms(container);
  const matches = (term: SignedTerm, node: Expr) => walk(term.node).some(part => part.id === node.id);
  const monomials = terms.map(term => monomial(term.node));
  const first = context.target ? terms.findIndex(term => matches(term, context.source))
    : monomials.findIndex((entry, index) => entry && monomials.slice(index + 1).some(other => other?.key === entry.key));
  if (first < 0) return;
  const a = monomials[first];
  const second = terms.findIndex((term, index) => index !== first && monomials[index]?.key === a?.key
    && (!context.target || matches(term, context.target)));
  if (!a || second < 0) return;

  return { container, terms, first, second, a, b: monomial(terms[second].node)! };
}

registerTransformation({
  id: 'combine', name: 'Combine like terms', icon: 'combine',
  explanation: 'Add the signed coefficients of matching terms and preserve the shared variables.',
  available: context => !!matchingTerms(context),
  applies: context => {
    const { container, terms, first, second, a, b } = requireValue(matchingTerms(context), 'Choose terms with identical variable factors.');
    const value = a.value.multiply(new Rational(BigInt(terms[first].sign)))
      .add(b.value.multiply(new Rational(BigInt(terms[second].sign))));
    const merged = monomialTree(a.key, value.n < 0n ? value.negate() : value, terms[first].node, context.id);
    const lineage = [first, second].map(index => ({ from: terms[index].node.id, to: merged.id }));
    const result = terms.flatMap((term, index): SignedTerm[] => {
      if (index === Math.min(first, second)) return [{ node: merged, sign: value.n < 0n ? -1 : 1 }];
      return index === Math.max(first, second) ? [] : [term];
    });
    return {
      after: replaceNodes(context.root, new Map([[container.id, termChain(value.n ? result : result.filter(term => term.node !== merged), context.id, container.id)]])),
      reason: value.n ? undefined : 'Opposite terms cancel.',
      lineage,
      affected: [terms[first].node.id, terms[second].node.id],
    };
  },
});

function factorable(context: RuleContext) {
  const sum = context.target ? commonContext(context, node => op(node, '+', '-')) : ungroup(context.source);
  if (!sum || sum.kind !== 'operation' || !['+', '-'].includes(sum.op)) return;
  const [left, right] = sum.args.map(arg => flatten(ungroup(arg), product));
  const first = left.find(factor => right.some(other => sameTree(factor, other)) && (!context.target
    || factor.id === context.source.id || factor.id === context.target.id));
  const second = first && right.find(factor => sameTree(first, factor) && (!context.target
    || factor.id === context.source.id || factor.id === context.target.id));
  return { sum, left, right, first, second };
}

function quadraticCoefficients(node: Expr) {
  const base = ungroup(node);
  if (hasPendingShift(base) || base.kind === 'operation' && (isRelation(base.op) || base.op === '∨' || product(base))) return;
  const variables = [...new Set(walk(node).flatMap(part => part.kind === 'symbol' ? [part.value] : []))];
  if (variables.length !== 1 || ['π', 'e'].includes(variables[0])) return;
  try {
    const [c, b, a] = coefficients(node, variables[0]);
    if (a.n) return { variable: variables[0], a, b, c };
  } catch {
    return;
  }
}

function quadratic(node: Expr) {
  const data = quadraticCoefficients(node);
  if (!data) return;
  const { a, b, c, variable } = data;
  try {
    const root = b.multiply(b).subtract(new Rational(4n).multiply(a).multiply(c)).root();
    if (!root) return;
    const divisor = new Rational(2n).multiply(a);
    return { variable, a, first: b.negate().add(root).divide(divisor), second: b.negate().subtract(root).divide(divisor) };
  } catch {
    return;
  }
}

function splittingTerms(source: Expr) {
  const terms = signedTerms(ungroup(source));
  if (terms.length !== 3 || terms[0].sign !== 1) return;
  const data = quadratic(source);
  if (!data || data.a.n !== data.a.d || !data.first.n || !data.second.n) return;
  const [square, middle, constant] = terms.map(term => monomial(term.node));
  if (square?.key !== data.variable + ' ' + data.variable || square.value.n !== square.value.d
    || middle?.key !== data.variable || constant?.key !== '') return;
  return { terms, data };
}

registerTransformation({
  id: 'split-middle', name: 'Split the middle term', icon: 'factor',
  explanation: 'Split the linear coefficient into two numbers with the required sum and product.',
  available: ({ source }) => !!splittingTerms(source),
  applies: context => {
    const { terms, data } = requireValue(splittingTerms(context.source), 'Select a monic quadratic in standard form.');
    const coefficients = [data.first.negate(), data.second.negate()];
    const middle = coefficients.map((coefficient, index): SignedTerm => ({
      node: monomialTree(data.variable, coefficient.n < 0n ? coefficient.negate() : coefficient,
        index ? copyTree(terms[1].node, context.id) : terms[1].node, context.id),
      sign: coefficient.n < 0n ? -1 : 1,
    }));
    return {
      ...replaced(context, termChain([terms[0], ...middle, terms[2]], context.id, context.source.id)),
      lineage: middle.map(term => ({ from: terms[1].node.id, to: term.node.id })),
      reason: `Split the middle coefficient into ${coefficients.join(' and ')}. Their product is the constant term.`,
      affected: [terms[1].node.id],
    };
  },
});

function groupingTerms(source: Expr) {
  const terms = signedTerms(ungroup(source));
  if (terms.length !== 4 || terms[0].sign !== 1) return;
  const [square, first, second, constant] = terms.map(term => monomial(term.node));
  if (!first?.key || first.key.includes(' ') || first.key !== second?.key
    || square?.key !== first.key + ' ' + first.key || square.value.n !== square.value.d || constant?.key !== '') return;
  const coefficient = (value: Rational, sign: SignedTerm['sign']) => sign < 0 ? value.negate() : value;
  const p = coefficient(first.value, terms[1].sign);
  const q = coefficient(second.value, terms[2].sign);
  if (!p.n || !q.n || p.multiply(q).subtract(coefficient(constant.value, terms[3].sign)).n) return;
  const variable = walk(terms[0].node).find(part => part.kind === 'symbol' && part.value === first.key);
  if (variable) return { terms, p, q, variable };
}

registerTransformation({
  id: 'factor-groups', name: 'Factor each group', icon: 'factor',
  explanation: 'Factor the first two and last two terms to expose the same binomial in both groups.',
  available: ({ source }) => !!groupingTerms(source),
  applies: context => {
    const { terms, p, q, variable } = requireValue(groupingTerms(context.source), 'Select four quadratic terms with a shared binomial.');
    const { id } = context;
    const inner = grouped(operation(id(), p.n < 0n ? '-' : '+', copyTree(variable, id),
      rationalTree(p.n < 0n ? p.negate() : p, id)), id);
    const first = operation(id(), '·', variable, inner);
    const right = copyTree(inner, id);
    const magnitude = q.n < 0n ? q.negate() : q;
    const second = magnitude.n === magnitude.d ? right : operation(id(), '·', rationalTree(magnitude, id), right);
    return {
      ...replaced(context, operation(context.source.id, q.n < 0n ? '-' : '+', first, second)),
      affected: terms.map(term => term.node.id),
      lineage: [
        { from: terms[0].node.id, to: first.id },
        { from: terms[2].node.id, to: second.id },
      ],
    };
  },
});

registerTransformation({
  id: 'factor', name: 'Factor expression', icon: 'factor',
  explanation: 'Extract a common factor or write a rationally factorable quadratic as linear factors.',
  available: context => {
    const parts = factorable(context);
    return !!(parts?.first && parts.second) || !context.target && !!quadratic(context.source);
  },
  applies: context => {
    const parts = factorable(context);
    if (parts?.first && parts.second) {
      const { sum, first, second, left, right } = parts;
      const rest = operation(context.id(), sum.op, chain(left.filter(part => part !== first), '·', context.id),
        chain(right.filter(part => part !== second), '·', context.id));
      const after = operation(sum.id, '·', first, grouped(rest, context.id));
      return {
        after: replaceNodes(context.root, new Map([[sum.id, after]])),
        lineage: [{ from: second.id, to: first.id }],
      };
    }

    const data = requireValue(quadratic(context.source), 'No supported common or quadratic factors were found.');
    const factors = [data.first, data.second].map(value => {
      const variable: Expr = { kind: 'symbol', value: data.variable, id: context.id() };
      if (!value.n) return variable;
      const offset = value.n < 0n ? value.negate() : value;
      return grouped(operation(context.id(), value.n < 0n ? '+' : '-', variable, rationalTree(offset, context.id)), context.id);
    });
    if (data.a.n !== data.a.d) factors.unshift(rationalTree(data.a, context.id));
    return replaced(context, chain(factors, '·', context.id, context.source.id));
  },
});

registerTransformation({
  id: 'complete-square', name: 'Complete the square', icon: 'group',
  explanation: 'Write a quadratic as a shifted square plus its constant adjustment.',
  available: ({ source }) => {
    const node = ungroup(source);
    if (node.kind !== 'operation' || !['+', '-'].includes(node.op)) return false;
    if (node.args.some(arg => walk(arg).some(part => part.kind === 'operation' && part.op === '^'
      && op(ungroup(part.args[0]), '+', '-')))) return false;
    return !!quadraticCoefficients(node)?.b.n;
  },
  applies: context => {
    const { a, b, c, variable } = requireValue(quadraticCoefficients(context.source), 'Select a single-variable quadratic expression.');
    const offset = b.divide(a.multiply(new Rational(2n)));
    const remainder = c.subtract(a.multiply(offset.power(2n)));
    const symbol: Expr = { id: context.id(), kind: 'symbol', value: variable };
    const magnitude = offset.n < 0n ? offset.negate() : offset;
    const inside = operation(context.id(), offset.n < 0n ? '-' : '+', symbol, rationalTree(magnitude, context.id));
    const square = operation(context.id(), '^', grouped(inside, context.id), rationalTree(new Rational(2n), context.id));
    const leading = a.n === a.d ? square : operation(context.id(), '*', rationalTree(a, context.id), square);
    if (!remainder.n) return replaced(context, leading);
    const rest = rationalTree(remainder.n < 0n ? remainder.negate() : remainder, context.id);
    return replaced(context, operation(context.source.id, remainder.n < 0n ? '-' : '+', leading, rest));
  },
});

function fractions(context: RuleContext) {
  const node = context.target ? commonContext(context, part => op(part, '/', ':')) : ungroup(context.source);
  if (!node || node.kind !== 'operation' || !['/', ':'].includes(node.op)) return;
  const [top, bottom] = node.args.map(arg => flatten(ungroup(arg), product));
  const selected = (part: Expr) => !context.target || [context.source.id, context.target.id].includes(part.id);
  const numerator = top.find(factor => selected(factor) && bottom.some(other => selected(other) && sameTree(factor, other)));
  const denominator = numerator && bottom.find(factor => selected(factor) && sameTree(numerator, factor));
  return { node, top, bottom, numerator, denominator };
}

registerTransformation({
  id: 'cancel', name: 'Cancel common factor', icon: 'fraction',
  explanation: 'Cancel a matching numerator and denominator factor while retaining its nonzero condition.',
  available: context => {
    const pair = fractions(context);
    return !!pair?.numerator && knownExact(pair.numerator)?.n !== 0n;
  },
  applies: context => {
    const fraction = requireValue(fractions(context), 'Select a fraction with matching factors.');
    const { node, top, bottom, numerator, denominator } = fraction;
    if (!numerator || !denominator) throw new Error('Only common multiplicative factors can cancel.');
    const constant = exact(numerator);
    if (constant?.n === 0n) throw new Error('A zero factor cannot cancel.');
    const left = chain(top.filter(factor => factor.id !== numerator.id), '·', context.id);
    const remaining = bottom.filter(factor => factor.id !== denominator.id);
    const after = remaining.length ? operation(node.id, node.op, left, chain(remaining, '·', context.id)) : left;
    const condition = format(numerator) + ' ≠ 0';
    return {
      after: replaceNodes(context.root, new Map([[node.id, after]])),
      proof: constant ? undefined : 'conditional',
      conditions: constant ? undefined : [condition],
      reason: constant ? undefined : 'Keep the original restriction ' + condition + ' after cancellation.',
      lineage: [{ from: numerator.id, to: after.id }, { from: denominator.id, to: after.id }],
    };
  },
});

registerTransformation({
  id: 'fraction-scale', name: 'Scale numerator and denominator', icon: 'fraction', parameter: 'Nonzero scale',
  explanation: 'Multiply both parts of this fraction by the same nonzero number.',
  available: ({ source }) => op(source, '/', ':') && source.kind === 'operation' && knownExact(source.args[1])?.n !== 0n,
  applies: context => {
    const source = context.source as Extract<Expr, { kind: 'operation' }>;
    const value = exactParameter(context);
    if (!value.n || exact(source.args[1])?.n === 0n) throw new Error('The scale and denominator must be nonzero.');
    const parts = source.args.map(arg => operation(context.id(), '*', arg, rationalTree(value, context.id)));
    return replaced(context, operation(source.id, source.op, ...parts));
  },
});

function fractionSum(node: Expr) {
  if (!op(node, '+', '-') || node.kind !== 'operation') return;
  const [left, right] = node.args.map(ungroup);
  if (left.kind !== 'operation' || right.kind !== 'operation' || !op(left, '/') || !op(right, '/')) return;
  const a = knownExact(left.args[1]);
  const b = knownExact(right.args[1]);
  if (!a?.n || !b?.n || a.d !== 1n || b.d !== 1n) return;
  return { left, right, a, b };
}

registerTransformation({
  id: 'common-denominator', name: 'Find common denominator', icon: 'fraction',
  explanation: 'Scale both fractions to the same denominator while preserving their values.',
  available: ({ source }) => {
    const data = fractionSum(source);
    return !!data && data.a.n !== data.b.n;
  },
  applies: context => {
    const { left, right, a, b } = requireValue(fractionSum(context.source), 'Select two fractions joined by addition or subtraction.');
    const abs = (n: bigint) => n < 0n ? -n : n;
    const denominator = new Rational(abs(a.n) * new Rational(a.n, b.n).d);
    const rewriteFraction = (fraction: typeof left, old: Rational) => {
      const scale = denominator.divide(old);
      const numerator = scale.n === scale.d ? fraction.args[0] : operation(context.id(), '*', fraction.args[0], rationalTree(scale, context.id));
      return operation(fraction.id, '/', numerator, rationalTree(denominator, context.id, fraction.args[1].id));
    };
    if (context.source.kind !== 'operation') throw new Error('Denominators must be nonzero.');
    return replaced(context, operation(context.source.id, context.source.op, rewriteFraction(left, a), rewriteFraction(right, b)));
  },
});

function powerPair(context: RuleContext) {
  const node = context.target ? commonContext(context, product) : ungroup(context.source);
  if (!node || node.kind !== 'operation' || !product(node)) return;
  const [a, b] = node.args.map(ungroup);
  if (a.kind !== 'operation' || b.kind !== 'operation' || !op(a, '^') || !op(b, '^') || !sameTree(a.args[0], b.args[0])) return;
  const left = knownExact(a.args[1]);
  const right = knownExact(b.args[1]);
  if (!left || !right || left.d !== 1n || right.d !== 1n || left.n <= 0n || right.n <= 0n) return;
  return { node, a, b };
}

registerTransformation({
  id: 'combine-powers', name: 'Combine powers with the same base', icon: 'combine',
  explanation: 'Add positive integer exponents when multiplying powers of the same base.',
  available: context => !!powerPair(context),
  applies: context => {
    const { node, a, b } = requireValue(powerPair(context), 'Select powers of the same base with positive integer exponents.');
    const exponent = grouped(operation(context.id(), '+', a.args[1], b.args[1]), context.id);
    return {
      after: replaceNodes(context.root, new Map([[node.id, operation(node.id, '^', a.args[0], exponent)]])),
      lineage: [{ from: b.args[0].id, to: a.args[0].id }],
    };
  },
});

function relation(root: Expr) {
  const node = ungroup(root);
  return node.kind === 'operation' && isRelation(node.op) ? node : undefined;
}

const reverse: Record<string, string> = {
  '=': '=', '<': '>', '>': '<', '≤': '≥', '≥': '≤', '<=': '>=', '>=': '<=',
};

function relationSyntax(node: Expr): boolean {
  return walk(node).some(part => part.kind === 'operation' && (isRelation(part.op) || part.op === '∨'));
}

function quantitySign(node: Expr): -1 | 0 | 1 | undefined {
  const exact = knownExact(node);
  if (exact) return exact.n < 0n ? -1 : exact.n > 0n ? 1 : 0;
  const value = ungroup(node);
  if (op(value, 'neg') && value.kind === 'operation') {
    const sign = quantitySign(value.args[0]);
    return sign === 1 ? -1 : sign === -1 ? 1 : sign;
  }
  const quadratic = quadraticCoefficients(node);
  if (!quadratic) return;
  const { a, b, c } = quadratic;
  const discriminant = b.multiply(b).subtract(new Rational(4n).multiply(a).multiply(c));
  if (discriminant.n < 0n) return a.n > 0n ? 1 : -1;
}

function applyBoth(context: RuleContext, root: NonNullable<ReturnType<typeof relation>>, token: string, amount: Expr): RuleResult {
  if (relationSyntax(amount)) throw new Error('Enter a quantity, such as 2 or x.');
  const scale = token === '*' || token === '/';
  const sign = scale ? quantitySign(amount) : undefined;
  if (scale && !sign) {
    throw new Error('Multiplying or dividing both sides requires a provably nonzero quantity with a fixed sign.');
  }
  if (!knownExact(amount) && !walk(root).includes(amount)) {
    try {
      const form = symbolic(amount);
      if (form.guards.size) throw new Error();
    } catch {
      throw new Error('Use a quantity defined over the current domain.');
    }
  }

  const flipped = scale && sign === -1;
  const original = walk(amount);
  const copies = root.args.map(() => copyTree(amount, context.id));
  const sides = root.args.map((side, index) => operation(context.id(), token, side, copies[index]));
  const lineage = copies.flatMap(copy => walk(copy).map((node, index) => ({ from: original[index].id, to: node.id })));
  return {
    after: replaceNodes(context.root, new Map([[root.id, operation(root.id, flipped ? reverse[root.op] : root.op, ...sides)]])),
    proof: 'solution-set',
    lineage,
    reason: flipped && root.op !== '='
      ? 'A negative scale reverses the inequality while preserving its solutions.'
      : 'Apply the same operation to each side to preserve the solution set.',
  };
}

registerTransformation({
  id: 'balance', name: 'Apply operation to both sides', icon: 'balance', parameter: 'Operation, for example −3 or /2',
  explanation: 'Use the same quantity on both sides. A negative scale reverses inequalities.',
  available: context => !!containingRelation(context),
  applies: context => {
    const root = requireValue(containingRelation(context), 'Select an equation or inequality.');
    const match = context.request.argument?.trim().replace(/^−/, '-').match(/^([+*/-])\s*(.+)$/);
    if (!match) throw new Error('Enter an operation such as −3 or /2.');
    return applyBoth(context, root, match[1], parse(match[2]));
  },
});

registerTransformation({
  id: 'swap-sides', name: 'Swap relation sides', icon: 'balance',
  explanation: 'Exchange the sides and reverse the comparison direction when applicable.',
  available: ({ source }) => source.kind === 'operation' && isRelation(source.op),
  applies: context => {
    const root = requireValue(relation(context.root), 'Select the relation sign.');
    return {
      after: replaceNodes(context.root, new Map([[root.id, operation(root.id, reverse[root.op], root.args[1], root.args[0])]])),
      proof: 'solution-set',
    };
  },
});

function containingRelation(context: RuleContext) {
  let node: Expr | undefined = context.source;
  while (node) {
    const equation = relation(node);
    if (equation) return equation;
    node = context.index.get(node.id)?.parent;
  }
}

export function containingTerm(root: Expr, source: string): { node: Expr; sign: 1 | -1; side: Expr } | undefined {
  const context = ruleContext(root, { rule: '', source });
  const equation = containingRelation(context);
  const side = equation?.args.find(side => walk(side).some(node => node.id === source)) ?? root;
  const term = signedTerms(ungroup(side)).find(term => walk(term.node).some(node => node.id === source));
  return term && { ...term, side };
}

function equationTerm(context: RuleContext) {
  const root = containingRelation(context);
  if (!root) return;
  const term = root.args.flatMap(side => signedTerms(ungroup(side))).find(part => part.node.id === context.source.id);
  if (term) return { root, term };
}

for (const [rule, name, token] of [
  ['add-both', 'Add selected term to both sides', '+'],
  ['subtract-both', 'Subtract selected term from both sides', '-'],
  ['multiply-both', 'Multiply both sides by selection', '*'],
  ['divide-both', 'Divide both sides by selection', '/'],
] as const) {
  registerTransformation({
    id: rule, name, icon: 'balance',
    explanation: 'Apply the same operation to both sides of the relation.',
    available: context => token === '+' || token === '-' ? !!equationTerm(context)
      : !!containingRelation(context) && !!quantitySign(context.source),
    applies: context => {
      const root = requireValue(containingRelation(context), 'Select a quantity in a relation.');
      const signed = equationTerm(context)?.term.sign === -1;
      const operation = signed && token === '+' ? '-' : signed && token === '-' ? '+' : token;
      const amount = signed && (token === '*' || token === '/') ? {
        kind: 'operation' as const, id: context.id(), op: 'neg', args: [context.source],
      } : context.source;
      return applyBoth(context, root, operation, amount);
    },
  });
}

function transferable(context: RuleContext) {
  const root = containingRelation(context);
  if (!root) return;
  const side = root.args.findIndex(part => walk(part).some(node => node.id === context.source.id));
  if (side < 0 || context.target && context.target.id !== root.id
    && !walk(root.args[1 - side]).some(node => node.id === context.target?.id)) return;

  const sideTree = ungroup(root.args[side]);
  const terms = signedTerms(sideTree);
  const source = context.source;
  const term = terms.find(part => part.node.id === source.id);
  if (term && knownExact(source)?.n !== 0n) return { root, token: term.sign === 1 ? '-' : '+', amount: term.node };
  const factor = flatten(sideTree, product).find(part => part.id === source.id);
  if (factor && factor !== sideTree && quantitySign(factor)) return { root, token: '/', amount: factor };
}

registerTransformation({
  id: 'transfer', name: 'Apply inverse across the relation', icon: 'balance',
  explanation: 'Use the inverse of the selected term or factor on both sides.',
  available: context => !!transferable(context),
  applies: context => {
    const transfer = requireValue(transferable(context), 'Choose a movable additive term or a known nonzero factor.');
    return applyBoth(context, transfer.root, transfer.token, transfer.amount);
  },
});

function zeroProduct(root: Expr) {
  const relationNode = relation(root);
  if (relationNode?.op !== '=') return;
  const [left, right] = relationNode.args;
  const productSide = knownExact(right)?.n === 0n ? ungroup(left) : knownExact(left)?.n === 0n ? ungroup(right) : undefined;
  if (!productSide || !product(productSide)) return;
  const terms = flatten(productSide, product);
  if (terms.some(factor => knownExact(factor)?.n === 0n)) return;
  const factors = terms.filter(factor => knownExact(factor) === undefined);
  return factors.length > 1 ? { relationNode, factors } : undefined;
}

registerTransformation({
  id: 'zero-product', name: 'Apply zero-product rule', icon: 'balance',
  explanation: 'A product of real factors is zero when at least one defined factor is zero.',
  available: ({ source }) => !!zeroProduct(source),
  applies: context => {
    const result = requireValue(zeroProduct(context.source), 'Select an equation with a product equal to zero.');
    for (const factor of result.factors) {
      try {
        if (symbolic(factor).guards.size) throw new Error();
      } catch {
        throw new Error('The zero-product rule requires real factors defined over the original domain.');
      }
    }
    const alternatives = result.factors.map(factor => operation(context.id(), '=', ungroup(factor), rationalTree(new Rational(0n), context.id)));
    return { ...replaced(context, chain(alternatives, '∨', context.id, result.relationNode.id)), proof: 'solution-set' };
  },
});

function squareEquation(source: Expr) {
  const root = relation(source);
  if (!root || root.op !== '=') return;
  const [left, right] = root.args.map(ungroup);
  const index = op(left, '^') ? 0 : op(right, '^') ? 1 : -1;
  if (index === -1) return;
  const power = (index === 0 ? left : right) as typeof root;
  const target = root.args[1 - index];
  const degree = knownExact(power.args[1]);
  const value = knownExact(target);
  return degree?.n === 2n && degree.d === 1n && value && value.n >= 0n
    ? { root, power, base: power.args[0], target, zero: !value.n } : undefined;
}

registerTransformation({
  id: 'inverse-square', name: 'Take both square roots', icon: 'balance',
  explanation: 'Isolate the squared quantity using both real square roots.',
  available: ({ root, source }) => {
    const equation = squareEquation(root);
    return !!equation && (equation.root.id === source.id || equation.power.id === source.id);
  },
  applies: context => {
    const { root, base, target, zero } = requireValue(squareEquation(context.root), 'Select a square equal to a nonnegative exact quantity.');
    const radical = operation(context.id(), 'sqrt', target);
    const positive = operation(zero ? root.id : context.id(), '=', base, radical);
    const negative = operation(context.id(), '=', copyTree(base, context.id), operation(context.id(), 'neg', copyTree(radical, context.id)));
    const replacement = zero ? positive : operation(root.id, '∨', positive, negative);
    return {
      after: replaceNodes(context.root, new Map([[root.id, replacement]])),
      proof: 'solution-set',
    };
  },
});

registerTransformation({
  id: 'square-root-of-square', name: 'Write principal root as absolute value', icon: 'group',
  explanation: 'The principal square root of a real square is the magnitude of its base.',
  available: ({ source }) => source.kind === 'operation' && source.op === 'sqrt'
    && (() => {
      const power = ungroup(source.args[0]);
      return power.kind === 'operation' && power.op === '^' && knownExact(power.args[1])?.toString() === '2';
    })(),
  applies: context => {
    const root = context.source as Extract<Expr, { kind: 'operation' }>;
    const power = ungroup(root.args[0]) as typeof root;
    return replaced(context, operation(root.id, 'abs', power.args[0]));
  },
});

registerTransformation({
  id: 'substitute', name: 'Substitute variable', icon: 'substitute', parameter: 'Replacement expression',
  explanation: 'Replace this variable throughout the line using the value or expression you provide.',
  available: ({ source }) => source.kind === 'symbol' && !['e', 'π'].includes(source.value),
  applies: context => {
    const source = context.source;
    if (source.kind !== 'symbol') throw new Error('Select a variable.');
    const text = context.request.argument?.trim();
    if (!text) throw new Error('Enter a replacement expression.');
    const value = parse(text);
    if (relationSyntax(value) || walk(value).some(node => node.kind === 'symbol' && node.value === source.value)) {
      throw new Error('Use an expression without the selected variable.');
    }

    const changes = walk(context.root).filter(node => node.kind === 'symbol' && node.value === source.value);
    const replacements = new Map(changes.map(node => [node.id, { ...copyTree(value, context.id), id: node.id }]));
    return {
      after: replaceNodes(context.root, replacements),
      proof: 'modification',
      reason: 'Substitute ' + format(value) + ' for every occurrence of ' + source.value + ' on this line.',
    };
  },
});

registerTransformation({
  id: 'replace-operator', name: 'Replace operator', icon: 'edit', parameter: 'New operator (+, −, ×, ÷, ^)',
  explanation: 'Edit the written operation while keeping the same operands.',
  available: ({ source }) => source.kind === 'operation' && ['+', '-', '*', '·', '/', ':', '^'].includes(source.op),
  applies: context => {
    const token = context.request.argument?.trim().replace('−', '-').replace('×', '*').replace('÷', '/');
    if (!token || !['+', '-', '*', '/', '^'].includes(token) || context.source.kind !== 'operation') {
      throw new Error('Enter one of +, −, ×, ÷ or ^.');
    }
    return { ...replaced(context, operation(context.source.id, token, ...context.source.args)), proof: 'modification' };
  },
});

function hasPendingShift(node: Expr) {
  return walk(node).some(part => pendingShift(part) !== undefined);
}

function everywhereDefined(node: Expr) {
  if (hasPendingShift(node)) return false;
  if (knownExact(node)) return true;
  try {
    return symbolic(node).guards.size === 0;
  } catch {
    return false;
  }
}

function cleanup(context: RuleContext): RuleResult | undefined {
  const { source, id } = context;
  if (source.kind !== 'operation') return;
  const [left, right] = source.args;
  const a = !hasPendingShift(left) ? knownExact(left) : undefined;
  const b = right && !hasPendingShift(right) ? knownExact(right) : undefined;
  const zero = () => rationalTree(new Rational(0n), id, source.id);
  if (op(source, '+', '-')) {
    if (op(source, '-') && sameTree(left, right) && everywhereDefined(left)) {
      return { ...replaced(context, zero()), reason: 'Opposite terms cancel.', affected: [left.id, right.id] };
    }
    const terms = signedTerms(source);
    const first = terms.findIndex((term, index) => everywhereDefined(term.node)
      && terms.slice(index + 1).some(other => other.sign !== term.sign && sameTree(term.node, other.node)));
    if (first >= 0) {
      const term = terms[first];
      const second = terms.findIndex((other, index) => index > first && other.sign !== term.sign && sameTree(term.node, other.node));
      return {
        ...replaced(context, termChain(terms.filter((_, index) => index !== first && index !== second), id, source.id)),
        reason: 'Opposite terms cancel.',
        affected: [term.node.id, terms[second].node.id],
      };
    }
    if (b?.n === 0n && everywhereDefined(right)) return { ...replaced(context, left), affected: [right.id] };
    if (a?.n === 0n && everywhereDefined(left)) {
      return { ...replaced(context, op(source, '+') ? right : operation(id(), 'neg', right)), affected: [left.id] };
    }
  }
  if (product(source)) {
    if (a?.n === 0n && everywhereDefined(right) || b?.n === 0n && everywhereDefined(left)) return replaced(context, zero());
    if (a?.n === a?.d && a) return replaced(context, right);
    if (b?.n === b?.d && b) return replaced(context, left);
  }
  if (op(source, '/', ':') && b?.n) {
    if (b.n === b.d) return replaced(context, left);
    const numerator = ungroup(left);
    if (numerator.kind === 'operation' && product(numerator)) {
      const factor = numerator.args.findIndex(part => sameTree(part, right));
      if (factor >= 0) {
        return { ...replaced(context, numerator.args[1 - factor]), affected: [numerator.args[factor].id, right.id] };
      }
    }
  }
}

registerTransformation({
  id: 'cleanup', name: 'Remove redundant structure', icon: 'combine',
  explanation: 'Remove the additive zero or multiplicative identity.',
  available: context => !!cleanup(context),
  applies: context => requireValue(cleanup(context), 'There is no redundant structure at this selection.'),
});

registerTransformation({
  id: 'additive-group', name: 'Remove additive parentheses', icon: 'group',
  explanation: 'Carry the sign outside parentheses to each term inside.',
  available: ({ source }) => source.kind === 'operation' && op(source, '+', '-')
    && op(source.args[1], 'group') && op(ungroup(source.args[1]), '+', '-'),
  applies: context => {
    const source = context.source as Extract<Expr, { kind: 'operation' }>;
    const [left, right] = source.args;
    const terms = signedTerms(ungroup(right), source.op === '-' ? -1 : 1);
    return replaced(context, termChain([{ node: left, sign: 1 }, ...terms], context.id, source.id));
  },
});

registerTransformation({
  id: 'expand-power', name: 'Write power as repeated factors', icon: 'group',
  explanation: 'Replace a positive integer power with repeated copies of its base.',
  available: ({ source }) => source.kind === 'operation' && source.op === '^'
    && op(ungroup(source.args[0]), '+', '-')
    && (() => {
      const exponent = knownExact(source.args[1]);
      return !!exponent && exponent.d === 1n && exponent.n >= 2n && exponent.n <= 5n;
    })(),
  applies: context => {
    const [base, power] = (context.source as Extract<Expr, { kind: 'operation' }>).args;
    const factors = Array.from({ length: Number(exact(power)!.n) }, (_, index) => index ? copyTree(base, context.id) : base);
    return {
      ...replaced(context, chain(factors, '*', context.id, context.source.id)),
      lineage: factors.slice(1).flatMap(factor => walk(factor).map((node, index) => ({ from: walk(base)[index].id, to: node.id }))),
    };
  },
});

registerTransformation({
  id: 'simplify-monomial', name: 'Collect monomial factors', icon: 'combine',
  explanation: 'Multiply the coefficients and collect repeated variable factors.',
  available: ({ source }) => source.kind === 'operation' && (product(source) || op(source, 'neg')) && !!monomial(source)?.key,
  applies: context => {
    const { key, value } = requireValue(monomial(context.source), 'Select a monomial.');
    return replaced(context, monomialTree(key, value, context.source, context.id));
  },
});

function solvedQuadratic(context: RuleContext): RuleResult | undefined {
  const equation = relation(context.source);
  if (!equation || equation.op !== '=') return;
  const [left, right] = equation.args;
  if (knownExact(right)?.n !== 0n || product(ungroup(left))) return;
  const data = quadraticCoefficients(left);
  if (!data) return;
  const { a, b, c } = data;
  const discriminant = b.multiply(b).subtract(new Rational(4n).multiply(a).multiply(c));
  if (discriminant.n >= 0n) return;
  return {
    ...replaced(context, operation(equation.id, '=', rationalTree(new Rational(0n), context.id), rationalTree(one, context.id))),
    proof: 'solution-set',
    reason: 'The discriminant is ' + discriminant + '. A negative discriminant gives no real solutions.',
  };
}

registerTransformation({
  id: 'negative-discriminant', name: 'Show there are no real solutions', icon: 'balance',
  explanation: 'Use the negative discriminant to show that this quadratic cannot equal zero over the reals.',
  available: context => !!solvedQuadratic(context),
  applies: context => requireValue(solvedQuadratic(context), 'Select a quadratic with negative discriminant equal to zero.'),
});

function firstApplicable(root: Expr, scope: Expr, candidates: string[]) {
  for (const rule of candidates) {
    const nodes = rule === 'combine' ? walk(scope) : walk(scope).reverse();
    for (const node of nodes) {
      const change = tryRule(root, { rule, source: node.id });
      if (change) return change;
    }
  }
}

const simplificationRules = ['combine', 'cleanup', 'additive-group', 'execute', 'simplify-monomial', 'ungroup'];
const expansionRules = ['expand-power', 'distribute', 'additive-group'];

for (const [id, name, explanation, candidates] of [
  ['simplify', 'Simplify', 'Combine like terms, evaluate exact operations and remove redundant structure.', simplificationRules],
  ['expand', 'Expand', 'Expand powers and distribute multiplication one operation at a time.', expansionRules],
] as const) {
  registerTransformation({
    id, name, explanation, icon: 'group',
    available: ({ root, source }) => !!firstApplicable(root, source, candidates),
    applies: () => { throw new Error('Replay this operation as a reasoning trace.'); },
  });
}

function tryRule(root: Expr, request: RuleRequest): MathematicalChange | undefined {
  try {
    return previewRule(root, request);
  } catch {
    return undefined;
  }
}

export function traceRule(root: Expr, request: RuleRequest): MathematicalChange[] {
  if (request.rule === 'factor' && !request.target) {
    const split = tryRule(root, { ...request, rule: 'split-middle' });
    const grouping = split && tryRule(split.after, { ...request, rule: 'factor-groups' });
    const extract = grouping && tryRule(grouping.after, request);
    if (split && grouping && extract) return [split, grouping, extract];
  }
  const compound = request.rule === 'simplify' ? simplificationRules : request.rule === 'expand' ? expansionRules : undefined;
  if (!compound) {
    const first = previewRule(root, request);
    if (!['subtract-both', 'add-both', 'multiply-both', 'divide-both', 'balance', 'transfer'].includes(request.rule)) return [first];
    const trace = [first];
    while (trace.length < 64) {
      const next = firstApplicable(trace.at(-1)!.after, trace.at(-1)!.after, ['cleanup']);
      if (!next) break;
      trace.push(next);
    }
    return trace;
  }

  const trace: MathematicalChange[] = [];
  const initialIndex = indexExpression(root);
  requireValue(initialIndex.get(request.source), 'The selected element is unavailable.');
  let scopeId = request.source;
  const parentId = initialIndex.get(scopeId)?.parent?.id;
  const slot = initialIndex.get(scopeId)?.argument;
  const seen = new Set([format(root)]);
  let current = root;
  while (trace.length < 64) {
    const index = indexExpression(current);
    const parent = parentId ? index.get(parentId)?.node : undefined;
    const scope = parent?.kind === 'operation' && slot !== undefined ? parent.args[slot] : index.get(scopeId)?.node ?? current;
    const change = firstApplicable(current, scope, compound);
    if (!change || seen.has(format(change.after))) break;
    trace.push(change);
    current = change.after;
    scopeId = indexExpression(current).has(scope.id) ? scope.id : change.provenance.find(pair => pair.from === scope.id)?.to ?? scope.id;
    seen.add(format(current));
  }
  if (!trace.length) throw new Error('This action leaves the expression unchanged.');
  return trace;
}

function ruleContext(root: Expr, request: RuleRequest): RuleContext {
  const index = indexExpression(root);
  const source = requireValue(index.get(request.source)?.node, 'The selected element is unavailable.');
  const target = request.target ? requireValue(index.get(request.target)?.node, 'The destination is unavailable.') : undefined;
  return { root, source, target, request, index, id: freshIdentities(root, root.id + '/m') };
}

export function actionsFor(root: Expr, source: string, target?: string): Rule[] {
  const context = ruleContext(root, { rule: '', source, target });
  return [...rules.values()].filter(rule => {
    try {
      if (!rule.available(context)) return false;
      if (rule.parameter || rule.id === 'simplify' || rule.id === 'expand') return true;
      return !!tryRule(root, { rule: rule.id, source, target, placement: target ? 'onto' : undefined });
    } catch {
      return false;
    }
  });
}

export function previewRule(root: Expr, request: RuleRequest): MathematicalChange {
  const rule = requireValue(rules.get(request.rule), 'The mathematical action is unavailable.');
  const context = ruleContext(root, request);
  if (!rule.available(context)) throw new Error('This action is unavailable for those elements.');
  const result = rule.applies(context);
  const relationResult = (node: Expr) => relation(node) || op(ungroup(node), '∨');
  if (relationResult(root) && result.proof !== 'modification' && !relationResult(result.after)) {
    throw new Error('This action would remove the equation or inequality.');
  }
  const beforeText = format(root);
  if (format(result.after) === beforeText) throw new Error('This action leaves the expression unchanged.');
  const afterIndex = indexExpression(result.after);
  const affectedBefore = result.affected ?? [request.source, ...request.target ? [request.target] : []];
  const affectedAfter = new Set((result.lineage ?? []).map(pair => pair.to).filter(id => afterIndex.has(id)));
  for (const id of affectedBefore) {
    const location = context.index.get(id);
    if (afterIndex.has(id)) affectedAfter.add(id);
    else if (location?.parent && location.argument !== undefined) {
      const parent = afterIndex.get(location.parent.id)?.node;
      if (parent?.kind === 'operation' && parent.args[location.argument]) affectedAfter.add(parent.args[location.argument].id);
    }
  }
  const retained = [...context.index.keys()].filter(id => afterIndex.has(id)).map(id => ({ from: id, to: id }));
  const reason = result.reason ?? rule.explanation;
  return {
    before: root,
    after: result.after,
    label: rule.name,
    rule: rule.id,
    request,
    proof: result.proof ?? (relation(root) ? 'solution-set' : 'equivalent'),
    conditions: result.conditions ?? [],
    verdict: { status: 'valid', reason },
    provenance: [...retained, ...result.lineage ?? []],
    affected: {
      before: affectedBefore,
      after: affectedAfter.size ? [...affectedAfter] : [result.after.id],
    },
    animation: rule.id,
  };
}

export function dragRules(root: Expr, source: string, target: string, placement: RuleRequest['placement']) {
  const index = indexExpression(root);
  if (source === target || !index.has(source) || !index.has(target)) return [];
  const context = ruleContext(root, { rule: '', source, target, placement });
  const distribute = distributiveTarget(context);
  const intoGroup = distribute && walk(distribute.product.args[distribute.position]).some(part => part.id === target)
    && walk(distribute.product.args[1 - distribute.position]).some(part => part.id === source);
  const requests: RuleRequest[] = (placement === 'onto'
    ? ['cancel', 'combine', 'factor', 'combine-powers', ...(intoGroup ? ['distribute'] : []), 'transfer']
    : ['commute', 'transfer']).map(rule => ({ rule, source, target, placement }));

  if (placement === 'onto') {
    const pending = pendingShift(context.source);
    if (pending) requests.unshift({ rule: 'consume-shift', source, target, argument: String(pending.places) });
    const parent = context.index.get(source)?.parent;
    if (parent && context.index.get(target)?.parent === parent && product(parent)) {
      requests.unshift({ rule: 'execute', source: parent.id });
    }
    if (context.target && factorPairs(root, source).includes(context.target)) {
      const scale = rankScales(numericFactor(context.source)!, numericFactor(context.target)!).find(value => value.recommended);
      if (scale) requests.push({ rule: 'normalize', source, target, placement, argument: scale.scale.toString() });
    }
  }

  return requests.flatMap(request => {
    try {
      return [previewRule(root, request)];
    } catch {
      return [];
    }
  });
}

export function explainElement(node: Expr): { explanation: string; inverse?: string } {
  if (node.kind !== 'operation') {
    if (node.kind === 'number') return { explanation: 'This numeral represents an exact value.' };
    return { explanation: 'Matching variable names represent the same quantity within the expression.' };
  }

  const properties: Record<string, [string, string?]> = {
    '+': ['Addition combines addends. Their order and grouping can change.', 'Subtraction removes an addend.'],
    '-': ['Subtraction takes the right quantity away from the left.', 'Addition restores the subtracted quantity.'],
    '*': ['Multiplication forms a product. Factors can be reordered and regrouped.', 'Division undoes multiplication by a nonzero factor.'],
    '/': ['A fraction divides its numerator by a nonzero denominator.', 'Multiplication by the denominator reverses division on its original domain.'],
    '^': ['A power raises its base to its exponent.', 'An inverse depends on the exponent and the domain of the base.'],
    sqrt: ['The square root returns the nonnegative root.', 'Squaring reverses this root over nonnegative real numbers.'],
    '=': ['An equation identifies values for which the two sides agree.'],
    '%': ['A percentage is a number of hundredths.'],
    group: ['Parentheses keep the enclosed expression together.'],
    '<<': ['The pending shift divides the whole enclosed quantity by a power of ten.', 'Shift right by the same number of places.'],
    '>>': ['The pending shift multiplies the whole enclosed quantity by a power of ten.', 'Shift left by the same number of places.'],
  };
  const key = node.op === '·' ? '*' : node.op === ':' ? '/' : node.op;
  const [explanation, inverse] = properties[key] ?? ['The selected relation compares the values of its two sides.'];
  return { explanation, inverse };
}

