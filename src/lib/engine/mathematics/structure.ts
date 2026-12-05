import { walk, type Expr } from './expression';
import type { Rational } from './rational';

export interface ElementLocation {
  node: Expr;
  parent?: Extract<Expr, { kind: 'operation' }>;
  argument?: number;
}

export const product = (node: Expr) => node.kind === 'operation' && ['*', '·'].includes(node.op);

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

export function operation(id: string, op: string, ...args: Expr[]): Expr {
  return { kind: 'operation', id, op, args };
}

export function rationalTree(value: Rational, allocate: () => string, id = allocate()): Expr {
  const magnitude = value.n < 0n ? -value.n : value.n;
  const number = (digits: bigint, identity: string): Expr => ({
    kind: 'number', id: identity, value: String(digits),
  });
  const numerator = number(magnitude, value.d === 1n && value.n >= 0n ? id : allocate());
  const absolute = value.d === 1n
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
    kind: 'number', id: value.n < 0n ? allocate() : id, value: digits ? whole + '.' + digits : whole,
  };
  return value.n < 0n ? operation(id, 'neg', literal) : literal;
}

export function replaceNodes(root: Expr, changes: ReadonlyMap<string, Expr>): Expr {
  const replacement = changes.get(root.id);
  if (replacement) return replacement;
  if (root.kind !== 'operation') return root;

  const args = root.args.map(node => replaceNodes(node, changes));
  return args.every((arg, index) => arg === root.args[index]) ? root : { ...root, args };
}

export function copyTree(root: Expr, allocate: () => string): Expr {
  const id = allocate();
  return root.kind === 'operation'
    ? { ...root, id, args: root.args.map(arg => copyTree(arg, allocate)) }
    : { ...root, id };
}

export function freshIdentities(root: Expr, prefix: string): () => string {
  const used = new Set(walk(root).map(node => node.id));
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
