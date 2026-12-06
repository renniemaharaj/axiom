import { ungroup, type Expr } from './expression';
import { coefficients } from './polynomial';
import { Rational } from './rational';
import { freshIdentities, operation, rationalTree } from './structure';

export type Solutions = { kind: 'all' | 'none' } | { kind: 'finite'; values: Expr[] };

export function quadraticDiscriminant(a: Rational, b: Rational, c: Rational): Rational {
  return b.multiply(b).subtract(new Rational(4n).multiply(a).multiply(c));
}

export function rationalQuadraticRoots(
  a: Rational,
  b: Rational,
  c: Rational,
): [Rational, Rational] | undefined {
  const discriminant = quadraticDiscriminant(a, b, c);
  if (discriminant.n < 0n) return;
  const radical = discriminant.root();
  if (!radical) return;

  const divisor = new Rational(2n).multiply(a);
  return [b.negate().add(radical).divide(divisor), b.negate().subtract(radical).divide(divisor)];
}

export function solveEquation(expression: Expr, variable = 'x'): Solutions {
  if (variable === 'π' || variable === 'e')
    throw new Error('Expected a variable, not a mathematical constant');
  const node = ungroup(expression);
  if (node.kind !== 'operation' || node.op !== '=') throw new Error('Expected an equation');
  const [c, b, a] = coefficients(node, variable);
  const allocate = freshIdentities(expression, expression.id + '/solution');

  if (!a.n) {
    if (!b.n) return { kind: c.n ? 'none' : 'all' };
    return { kind: 'finite', values: [rationalTree(c.negate().divide(b), allocate)] };
  }

  const discriminant = quadraticDiscriminant(a, b, c);
  if (discriminant.n < 0n) return { kind: 'none' };

  const roots = rationalQuadraticRoots(a, b, c);
  if (roots) {
    const [largerBranch, smallerBranch] = roots;
    const values = [rationalTree(smallerBranch, allocate)];
    if (discriminant.n) values.push(rationalTree(largerBranch, allocate));
    return { kind: 'finite', values };
  }

  const divisor = new Rational(2n).multiply(a);
  const values = ['-', '+'].map((token) => {
    const radical = operation(allocate(), 'sqrt', rationalTree(discriminant, allocate));
    const numerator = operation(allocate(), token, rationalTree(b.negate(), allocate), radical);
    return operation(
      allocate(),
      '/',
      operation(allocate(), 'group', numerator),
      operation(allocate(), 'group', rationalTree(divisor, allocate)),
    );
  });
  return { kind: 'finite', values };
}
