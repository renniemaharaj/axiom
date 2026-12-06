import { operation, ungroup, walk, type Expr } from './expression';
import { one, Rational } from './rational';

export interface ElementLocation {
  node: Expr;
  parent?: Extract<Expr, { kind: 'operation' }> | undefined;
  argument?: number | undefined;
}

export const product = (node: Expr): boolean =>
  node.kind === 'operation' && ['*', '·'].includes(node.op);

const indexes = new WeakMap<Expr, Map<string, ElementLocation>>();

export function indexExpression(root: Expr): Map<string, ElementLocation> {
  const cached = indexes.get(root);
  if (cached) return cached;
  const index = new Map<string, ElementLocation>();

  function visit(node: Expr, parent?: ElementLocation['parent'], argument?: number) {
    index.set(node.id, { node, parent, argument });
    if (node.kind === 'operation') {
      node.args.forEach((child, position) => visit(child, node, position));
    }
  }

  visit(root);
  indexes.set(root, index);
  return index;
}

export { operation } from './expression';

export function rationalTree(value: Rational, allocate: () => string, id = allocate()): Expr {
  const magnitude = value.n < 0n ? -value.n : value.n;
  const number = (digits: bigint, identity: string): Expr => ({
    kind: 'number',
    id: identity,
    value: String(digits),
  });
  const numerator = number(magnitude, value.d === 1n && value.n >= 0n ? id : allocate());
  const absolute =
    value.d === 1n
      ? numerator
      : operation(value.n >= 0n ? id : allocate(), '/', numerator, number(value.d, allocate()));

  return value.n < 0n ? operation(id, 'neg', absolute) : absolute;
}

export function decimalTree(value: Rational, allocate: () => string, id: string): Expr {
  let remainder = value.d;
  while (remainder % 2n === 0n) remainder /= 2n;
  while (remainder % 5n === 0n) remainder /= 5n;
  if (remainder !== 1n) return rationalTree(value, allocate, id);

  const magnitude = value.n < 0n ? -value.n : value.n;
  let residue = magnitude % value.d;
  let digits = '';
  while (residue) {
    residue *= 10n;
    digits += String(residue / value.d);
    residue %= value.d;
  }

  const whole = String(magnitude / value.d);
  const literal: Expr = {
    kind: 'number',
    id: value.n < 0n ? allocate() : id,
    value: digits ? whole + '.' + digits : whole,
  };
  return value.n < 0n ? operation(id, 'neg', literal) : literal;
}

export function replaceNodes(root: Expr, changes: ReadonlyMap<string, Expr>): Expr {
  const replacement = changes.get(root.id);
  if (replacement) return replacement;
  if (root.kind !== 'operation') return root;

  const args = root.args.map((node) => replaceNodes(node, changes));
  return args.every((arg, index) => arg === root.args[index])
    ? root
    : operation(root.id, root.op, ...args);
}

export function copyTree(root: Expr, allocate: () => string): Expr {
  const id = allocate();
  return root.kind === 'operation'
    ? operation(id, root.op, ...root.args.map((arg) => copyTree(arg, allocate)))
    : { ...root, id };
}

export function freshIdentities(root: Expr, prefix: string): () => string {
  const used = new Set(walk(root).map((node) => node.id));
  let next = 0;
  return () => {
    let id: string;
    do {
      id = prefix + ':' + ++next;
    } while (used.has(id));
    used.add(id);
    return id;
  };
}

export function substituteSymbols(
  root: Expr,
  values: ReadonlyMap<string, Expr>,
  allocate: () => string = freshIdentities(root, root.id + '/substitution'),
): Expr {
  const replacements = new Map<string, Expr>();
  for (const node of walk(root)) {
    if (node.kind !== 'symbol') continue;
    const value = values.get(node.value);
    if (value) replacements.set(node.id, { ...copyTree(value, allocate), id: node.id });
  }
  return replaceNodes(root, replacements);
}

export function sameExpression(first: Expr, second: Expr): boolean {
  const left = ungroup(first);
  const right = ungroup(second);
  if (left.kind === 'operation' && right.kind === 'operation') {
    return (
      (left.op === right.op || (product(left) && product(right))) &&
      left.args.length === right.args.length &&
      left.args.every((child, index) => {
        const counterpart = right.args[index];
        return counterpart !== undefined && sameExpression(child, counterpart);
      })
    );
  }
  return (
    left.kind !== 'operation' &&
    right.kind !== 'operation' &&
    left.kind === right.kind &&
    left.value === right.value
  );
}

export function operationChain(
  items: Expr[],
  token: string,
  allocate: () => string,
  finalId?: string,
): Expr {
  const [first, ...rest] = items;
  if (!first) return rationalTree(one, allocate);
  return rest.reduce((left, right, index) => {
    const id = index === items.length - 2 && finalId ? finalId : allocate();
    return operation(id, token, left, right);
  }, first);
}
