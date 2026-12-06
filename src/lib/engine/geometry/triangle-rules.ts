import { required } from '../../invariant';
import { evaluateValue, type EvaluationScope } from '../mathematics/evaluation';
import { parse, type Expr } from '../mathematics/expression';
import { simplifiedMagnitude } from '../mathematics/exact-display';
import { substituteSymbols } from '../mathematics/structure';
import type { ConstraintRule } from './constraint-solver';
import {
  triangleAngles,
  triangleSides,
  type TriangleKey,
  type TriangleSide,
  type TriangleAngle,
  type TriangleRelationship,
  type TriangleSettings,
} from './triangle-model';

interface TriangleVertex {
  side: TriangleSide;
  angle: TriangleAngle;
  peers: readonly [
    { side: TriangleSide; angle: TriangleAngle },
    { side: TriangleSide; angle: TriangleAngle },
  ];
}

const oppositePairs = triangleSides.map((side, index) => ({
  side,
  angle: required(triangleAngles[index], 'Missing opposite angle'),
}));

export const triangleVertices: readonly TriangleVertex[] = oppositePairs.map((vertex, index) => ({
  ...vertex,
  peers: [
    required(oppositePairs[(index + 1) % 3], 'Missing adjacent vertex'),
    required(oppositePairs[(index + 2) % 3], 'Missing adjacent vertex'),
  ],
}));

export function triangleVertex(key: TriangleSide | TriangleAngle): TriangleVertex {
  return required(
    triangleVertices.find(({ side, angle }) => key === side || key === angle),
    'Unknown triangle vertex',
  );
}

export const heron = 'sqrt(((a+b+c)/2)*((b+c-a)/2)*((a+c-b)/2)*((a+b-c)/2))';
const sine = (angle: string) => 'sin(' + angle + '°)';
const cosine = (angle: string) => 'cos(' + angle + '°)';
export function cosineRadicand(side: TriangleSide): string {
  const { angle } = triangleVertex(side);
  const [first, second] = triangleSides.filter((key) => key !== side);
  const left = required(first, 'Missing adjacent side');
  const right = required(second, 'Missing adjacent side');
  return left + '^2+' + right + '^2-2' + left + right + cosine(angle);
}

const scalarAngle = (fn: string, ratio: string) => '(' + fn + '(' + ratio + ')°/1°)';

const formulaTemplates = new Map<string, { expression: Expr; equation: Expr }>();

function formulaTemplate(target: TriangleKey, source: string): { expression: Expr; equation: Expr } {
  const written = target + '=' + source;
  const cached = formulaTemplates.get(written);
  if (cached) return cached;
  const namespace = 'triangle-rule-' + formulaTemplates.size;
  const template = {
    expression: parse(source, namespace),
    equation: parse(written, namespace + '-equation'),
  };
  formulaTemplates.set(written, template);
  return template;
}

export function triangleRules(
  settings: TriangleSettings,
  scope: EvaluationScope,
): ConstraintRule<TriangleKey>[] {
  const rules: ConstraintRule<TriangleKey>[] = [];
  const { base, classification } = settings;
  const baseVertex = triangleVertex(base);
  const apex = triangleVertex(settings.apex);
  let serial = 0;
  const allocate = () => 'triangle-expr-' + ++serial;
  const solveScope = { ...scope, allowInverseRoundoff: true };

  function rule(
    relationship: TriangleRelationship,
    target: TriangleKey,
    needs: TriangleKey[],
    ...formulas: string[]
  ): ConstraintRule<TriangleKey> {
    const trees = formulas.map((formula) => formulaTemplate(target, formula));
    const constraint: ConstraintRule<TriangleKey> = {
      target,
      needs,
      relationship,
      derive(facts) {
        const known = new Map(
          needs.map((key) => [key, required(facts.get(key), 'Missing constraint input').expression]),
        );
        return trees.flatMap(({ expression: tree, equation }) => {
          const original = substituteSymbols(tree, known, allocate);
          const expression = simplifiedMagnitude(original, allocate, solveScope);
          const result = evaluateValue(expression, solveScope);
          const calculation = { expression, equation, substitution: original };
          if (result.state === 'unresolved' && trees.length === 1) return [calculation];
          if (result.state !== 'resolved' || result.value <= 0) return [];
          return [{ ...calculation, value: result.value }];
        });
      },
    };
    rules.push(constraint);
    return constraint;
  }

  if (classification === 'equilateral') {
    rule('altitude', 'h', [base], base + '*sqrt(3)/2');
  }
  if (classification === 'isosceles' && base === apex.side) {
    const [first, second] = apex.peers;
    const reference = settings.reference === second.angle ? second : first;
    rule('altitude', first.side, [base, 'h'], 'sqrt(h^2+(' + base + '/2)^2)');
    rule('altitude', base, [first.side, 'h'], '2sqrt(' + first.side + '^2-h^2)');
    rule('altitude', 'h', [base, first.side], 'sqrt(' + first.side + '^2-(' + base + '/2)^2)');
    rule('altitude', reference.angle, [base, 'h'], scalarAngle('arctan', '2h/' + base));
    rule('altitude', 'h', [base, reference.angle], base + '*tan(' + reference.angle + '°)/2');
    rule('altitude', base, ['h', reference.angle], '2h/tan(' + reference.angle + '°)');
  }

  for (const {
    side,
    angle,
    peers: [left, right],
  } of triangleVertices) {
    const { side: l } = left;
    const { side: r } = right;
    if (classification === 'equilateral') {
      rule('classification', angle, [], '60');
      rule('classification', side, [l], l);
      rule('classification', side, [r], r);
      rule('classification', side, ['P'], 'P/3');
      rule('classification', side, ['h'], '2h/sqrt(3)');
      rule('classification', side, ['K'], 'sqrt(4K/sqrt(3))');
    }
    if (classification === 'isosceles' && angle !== settings.apex) {
      const equal = left.angle === settings.apex ? right : left;
      rule('classification', side, [equal.side], equal.side);
      rule('classification', angle, [equal.angle], equal.angle);
      rule('perimeter', side, ['P', apex.side], '(P-' + apex.side + ')/2');
    }
    if (classification === 'isosceles' && angle === settings.apex) {
      rule('perimeter', side, ['P', l], 'P-2' + l);
      rule('perimeter', side, ['P', r], 'P-2' + r);
    }
    if (classification === 'right' && angle === settings.rightAngle) {
      rule('classification', angle, [], '90');
    }
  }

  for (const endpoint of baseVertex.peers) {
    const opposite = baseVertex.peers[0] === endpoint ? baseVertex.peers[1] : baseVertex.peers[0];
    const rightAtEndpoint = (facts: Parameters<ConstraintRule<TriangleKey>['derive']>[0]) =>
      facts.get(endpoint.angle)?.value === 90;
    rule('altitude', opposite.side, ['h', endpoint.angle], 'h').when = rightAtEndpoint;
    rule('altitude', 'h', [opposite.side, endpoint.angle], opposite.side).when = rightAtEndpoint;
  }

  for (const { angle, peers } of triangleVertices) {
    const first = peers.find((vertex) => vertex.angle === settings.reference) ?? peers[0];
    const second = first === peers[0] ? peers[1] : peers[0];
    const rightAtVertex = (facts: Parameters<ConstraintRule<TriangleKey>['derive']>[0]) =>
      facts.get(angle)?.value === 90;
    rule('angle-sum', first.angle, [angle, second.angle], '90-' + second.angle).when = rightAtVertex;
    rule('angle-sum', second.angle, [angle, first.angle], '90-' + first.angle).when = rightAtVertex;
  }

  for (const endpoint of baseVertex.peers) {
    const opposite = baseVertex.peers[0] === endpoint ? baseVertex.peers[1] : baseVertex.peers[0];
    const atApex = settings.reference === baseVertex.angle;
    rule(
      'right-trig',
      atApex ? baseVertex.angle : opposite.angle,
      ['h', base, endpoint.angle],
      scalarAngle('arctan', atApex ? base + '/h' : 'h/' + base),
    );
  }

  for (const { angle, peers } of triangleVertices) {
    const first = peers.find((vertex) => vertex.angle === settings.reference) ?? peers[0];
    const second = first === peers[0] ? peers[1] : peers[0];
    rule(
      'right-trig',
      first.angle,
      [first.side, second.side, angle],
      scalarAngle('arctan', first.side + '/' + second.side),
    );
    rule(
      'right-trig',
      second.angle,
      [second.side, first.side, angle],
      scalarAngle('arctan', second.side + '/' + first.side),
    );
  }

  for (const {
    angle,
    peers: [left, right],
  } of triangleVertices) {
    rule('angle-sum', angle, [left.angle, right.angle], '180-' + left.angle + '-' + right.angle);
  }

  for (const {
    side,
    angle,
    peers: [left, right],
  } of triangleVertices) {
    const { side: l } = left;
    const { side: r } = right;
    rule('pythagoras', side, [l, r, angle], 'sqrt(' + l + '^2+' + r + '^2)');
    const hypotenuse = (right: typeof left, leg: typeof left) =>
      rule(
        'pythagoras',
        side,
        [right.side, leg.side, right.angle],
        'sqrt(' + right.side + '^2-' + leg.side + '^2)',
      );
    hypotenuse(left, right);
    hypotenuse(right, left);
    rule('cosine', side, [l, r, angle], 'sqrt(' + cosineRadicand(side) + ')');
    rule(
      'cosine',
      angle,
      [side, l, r],
      scalarAngle('arccos', '(' + l + '^2+' + r + '^2-' + side + '^2)/(2' + l + '*' + r + ')'),
    );
    rule('perimeter', side, ['P', l, r], 'P-' + l + '-' + r);
    const rightPerimeter = (hypotenuse: typeof left, knownLeg: typeof left) => {
      const rest = '(P-' + knownLeg.side + ')';
      const remainingLeg = rule(
        'perimeter',
        side,
        ['P', knownLeg.side, hypotenuse.angle],
        '(' + rest + '^2-' + knownLeg.side + '^2)/(2*' + rest + ')',
      );
      remainingLeg.when = (facts) => facts.get(hypotenuse.angle)?.value === 90;
    };
    rightPerimeter(left, right);
    rightPerimeter(right, left);
  }

  rule('heron', 'K', [...triangleSides], heron);
  rule('perimeter', 'P', [...triangleSides], 'a+b+c');

  for (const { side, angle, peers } of triangleVertices) {
    for (const peer of peers) {
      const remaining = peers[0] === peer ? peers[1] : peers[0];
      const hypotenuse = peer.side;
      const leg = remaining.side;
      rule('right-trig', side, [hypotenuse, angle, peer.angle], hypotenuse + '*' + sine(angle));
      rule(
        'right-trig',
        side,
        [hypotenuse, remaining.angle, peer.angle],
        hypotenuse + '*' + cosine(remaining.angle),
      );
      rule('right-trig', side, [leg, angle, peer.angle], leg + '*tan(' + angle + '°)');
      rule(
        'right-trig',
        side,
        [leg, remaining.angle, peer.angle],
        leg + '/tan(' + remaining.angle + '°)',
      );
      rule(
        'right-trig',
        angle,
        [side, hypotenuse, peer.angle],
        scalarAngle('arcsin', side + '/' + hypotenuse),
      );
      rule(
        'right-trig',
        angle,
        [leg, hypotenuse, peer.angle],
        scalarAngle('arccos', leg + '/' + hypotenuse),
      );
      rule('right-trig', angle, [side, leg, peer.angle], scalarAngle('arctan', side + '/' + leg));
    }
  }

  for (const { side, angle, peers } of triangleVertices) {
    for (const peer of peers) {
      const equalSides = rule('sine', side, [peer.side, peer.angle, angle], peer.side);
      equalSides.when = (facts) => {
        const first = facts.get(peer.angle)?.value;
        const second = facts.get(angle)?.value;
        return first !== undefined && first === second;
      };
      rule(
        'sine',
        side,
        [peer.side, peer.angle, angle],
        peer.side + '*' + sine(angle) + '/' + sine(peer.angle),
      );
      const inverse = scalarAngle('arcsin', side + '*' + sine(peer.angle) + '/' + peer.side);
      rule('sine', angle, [side, peer.side, peer.angle], inverse, '180-' + inverse);
    }
    const [left, right] = peers;
    const sum = [angle, left.angle, right.angle].map(sine).join('+');
    rule('sine', side, ['P', angle, left.angle, right.angle], 'P*' + sine(angle) + '/(' + sum + ')');
    rule(
      'trig-area',
      side,
      ['K', angle, left.angle, right.angle],
      'sqrt(2K*' + sine(angle) + '/(' + sine(left.angle) + '*' + sine(right.angle) + '))',
    );
    const remainingLength = '(P-' + side + ')';
    const product = '(' + remainingLength + '^2-' + side + '^2)/(2*(1+' + cosine(angle) + '))';
    const difference = 'sqrt(' + remainingLength + '^2-4*(' + product + '))';
    rule(
      'perimeter',
      left.side,
      ['P', side, angle],
      '(' + remainingLength + '-' + difference + ')/2',
      '(' + remainingLength + '+' + difference + ')/2',
    );
    const areaAngle = scalarAngle('arcsin', '2K/(' + left.side + '*' + right.side + ')');
    rule('trig-area', angle, ['K', left.side, right.side], areaAngle, '180-' + areaAngle);
    rule(
      'trig-area',
      'K',
      [left.side, right.side, angle],
      left.side + '*' + right.side + '*' + sine(angle) + '/2',
    );
    rule(
      'trig-area',
      left.side,
      ['K', right.side, angle],
      '2K/(' + right.side + '*' + sine(angle) + ')',
    );
    rule('trig-area', right.side, ['K', left.side, angle], '2K/(' + left.side + '*' + sine(angle) + ')');
  }

  // Keep formulas independent of height when the three sides already establish the area.
  const [left, right] = baseVertex.peers;
  for (const [endpoint, slant] of [
    [left, right],
    [right, left],
  ] as const) {
    const fromAngle = rule(
      'right-trig',
      'h',
      [slant.side, endpoint.angle],
      slant.side + '*' + sine(endpoint.angle),
    );
    fromAngle.when = (facts) => {
      const angle = facts.get(endpoint.angle);
      return (
        angle?.value !== undefined && (!angle.relationship || angle.relationship === 'classification')
      );
    };
  }
  const run = '(' + base + '^2+' + right.side + '^2-' + left.side + '^2)/(2' + base + ')';
  rule('altitude', 'h', [...triangleSides], 'sqrt(' + right.side + '^2-(' + run + ')^2)');
  rule('base-height', 'K', [base, 'h'], base + '*h/2');
  rule('base-height', 'h', [base, 'K'], '2K/' + base);
  rule('base-height', base, ['K', 'h'], '2K/h');

  const semiMajor = '(P-' + base + ')/2';
  const semiMinorSquared = '((' + semiMajor + ')^2-(' + base + '/2)^2)';
  const horizontal = '(' + semiMajor + ')*sqrt(1-h^2/' + semiMinorSquared + ')';
  const slant = (op: '+' | '-') => 'sqrt((' + base + '/2' + op + horizontal + ')^2+h^2)';
  rule('perimeter', right.side, ['P', base, 'h'], slant('+'), slant('-'));

  for (const endpoint of baseVertex.peers) {
    const slant = baseVertex.peers[0] === endpoint ? baseVertex.peers[1] : baseVertex.peers[0];
    rule('right-trig', 'h', [slant.side, endpoint.angle], slant.side + '*' + sine(endpoint.angle));
    rule('right-trig', slant.side, ['h', endpoint.angle], 'h/' + sine(endpoint.angle));
    const inverse = scalarAngle('arcsin', 'h/' + slant.side);
    rule('altitude', endpoint.angle, ['h', slant.side], inverse, '180-' + inverse);
  }

  return rules.map((entry) => {
    const angle =
      entry.relationship === 'pythagoras'
        ? entry.needs[2]
        : entry.relationship === 'right-trig' && entry.needs.length === 3
          ? entry.needs[2]
          : undefined;
    if (!angle) return entry;
    return {
      ...entry,
      derive: entry.derive,
      when: (facts: Parameters<typeof entry.derive>[0]) =>
        Math.abs((facts.get(angle)?.value ?? 0) - 90) <= 1e-8,
    };
  });
}
