import { parse, ungroup, type Expr } from './expression';
import { coefficients } from './polynomial';
import { Rational } from './rational';

export type Solutions =
  | { kind: 'all' | 'none' }
  | { kind: 'finite'; values: Expr[] };

export function solveEquation(expression: Expr, variable = 'x'): Solutions {
  if (variable === 'π' || variable === 'e') throw new Error('Expected a variable, not a mathematical constant');
  const node = ungroup(expression);
  if (node.kind !== 'operation' || node.op !== '=') throw new Error('Expected an equation');
  const [c, b, a] = coefficients(node, variable);

  if (!a.n) {
    if (!b.n) return { kind: c.n ? 'none' : 'all' };
    return { kind: 'finite', values: [parse(c.negate().divide(b).toString())] };
  }

  const discriminant = b.multiply(b).subtract(new Rational(4n).multiply(a).multiply(c));
  if (discriminant.n < 0n) return { kind: 'none' };

  const divisor = new Rational(2n).multiply(a);
  const center = b.negate();
  const root = discriminant.root();

  if (root) {
    const first = parse(center.subtract(root).divide(divisor).toString());
    const second = parse(center.add(root).divide(divisor).toString());
    return { kind: 'finite', values: root.n ? [first, second] : [first] };
  }

  const radical = `sqrt(${discriminant})`;
  return { kind: 'finite', values: [parse(`(${center}-${radical})/(${divisor})`), parse(`(${center}+${radical})/(${divisor})`)] };
}
