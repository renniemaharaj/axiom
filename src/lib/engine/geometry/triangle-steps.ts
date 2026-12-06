import { evaluateValue } from '../mathematics/evaluation';
import { format, parse, type Expr } from '../mathematics/expression';
import { triangleSides } from './triangle-model';
import type { TriangleProjection } from './triangle-projection';
import { cosineRadicand, triangleVertex, triangleVertices } from './triangle-rules';

export function triangleDerivation(triangle: TriangleProjection): Expr[] {
  const { settings, facts } = triangle;
  const relationship = settings.explore;
  if (!relationship) return [];
  const vertex = triangleVertex(settings.base);
  const [left, right] = vertex.peers;
  const reference = triangleVertex(settings.reference);
  const hypotenuse =
    triangleVertices.find(({ angle }) => facts.get(angle)?.value === 90) ??
    triangleVertex(settings.rightAngle);
  const legs = hypotenuse.peers;
  const adjacent = legs[0].angle === settings.reference ? legs[1] : legs[0];
  const written = [];
  switch (relationship) {
    case 'altitude': {
      const base = facts.get(vertex.side);
      const first = facts.get(left.side);
      const second = facts.get(right.side);
      const height = facts.get('h');
      if (!base || !first || !second || !height) return [parse('h^2+x^2=' + right.side + '^2')];
      const baseText = format(base.expression);
      const leftText = format(first.expression);
      const rightText = format(second.expression);
      const run = '(' + baseText + '^2+' + rightText + '^2-' + leftText + '^2)/(2*(' + baseText + '))';
      const numericRun = evaluateValue(parse(run));
      const numericSlope = evaluateValue(second.expression);
      if (
        numericRun.state === 'resolved' &&
        numericRun.exact &&
        numericSlope.state === 'resolved' &&
        numericSlope.exact
      ) {
        const runSquared = numericRun.exact.power(2n);
        const slopeSquared = numericSlope.exact.power(2n);
        const leg = numericRun.exact.n < 0n ? numericRun.exact.negate() : numericRun.exact;
        const square = (value: string) => (value.includes('/') ? '(' + value + ')' : value) + '^2';
        written.push(
          'h^2+' + square(leg.toString()) + '=' + square(numericSlope.exact.toString()),
          'h^2=' + slopeSquared + '-' + runSquared,
          'h^2=' + slopeSquared.subtract(runSquared),
        );
      } else {
        written.push('h^2+(' + run + ')^2=(' + rightText + ')^2');
      }
      written.push('h=' + format(height.expression));
      break;
    }
    case 'pythagoras':
      written.push(legs[0].side + '^2+' + legs[1].side + '^2=' + hypotenuse.side + '^2');
      break;
    case 'right-trig':
      if (reference.angle === hypotenuse.angle) return [];
      written.push(
        'sin(' + reference.angle + '°)=' + reference.side + '/' + hypotenuse.side,
        'cos(' + reference.angle + '°)=' + adjacent.side + '/' + hypotenuse.side,
        'tan(' + reference.angle + '°)=' + reference.side + '/' + adjacent.side,
        reference.angle + '°=arcsin(' + reference.side + '/' + hypotenuse.side + ')°',
        reference.angle + '°=arccos(' + adjacent.side + '/' + hypotenuse.side + ')°',
        reference.angle + '°=arctan(' + reference.side + '/' + adjacent.side + ')°',
      );
      break;
    case 'sine':
      written.push('a/sin(A°)=b/sin(B°)', 'b/sin(B°)=c/sin(C°)');
      break;
    case 'cosine':
      written.push(...triangleSides.map((side) => side + '^2=' + cosineRadicand(side)));
      break;
    case 'angle-sum':
      written.push('A+B+C=180');
      break;
    case 'base-height':
      written.push('K=' + vertex.side + '*h/2', 'h=2K/' + vertex.side);
      break;
    case 'heron':
      written.push('s=(a+b+c)/2', 'K=sqrt(s(s-a)(s-b)(s-c))');
      break;
    case 'trig-area':
      written.push(
        'K=' +
          reference.peers[0].side +
          '*' +
          reference.peers[1].side +
          '*sin(' +
          reference.angle +
          '°)/2',
      );
      break;
    case 'perimeter':
      written.push('P=a+b+c');
      break;
    case 'classification':
      return [];
  }
  const target = [...facts].find(([, fact]) => fact.relationship === relationship);
  if (target && relationship !== 'altitude')
    written.push(target[0] + '=' + format(target[1].expression));
  return written.map((source, index) => parse(source, 'triangle-step-' + index));
}
