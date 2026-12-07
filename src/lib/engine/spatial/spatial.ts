import { binaryOperands, exact, parse, ungroup, type Expr } from '../mathematics/expression';
import { rewrite, verify, type Transformation } from '../transformations/transform';
import type { Point, Primitive, Scene, Tone } from '../scene/model';

import { violatesConditions } from '../mathematics/semantics';
import {
  emptyScope,
  evaluateStructure,
  spatialBindingExpression,
  withParameters,
  type EvaluationScope,
} from '../mathematics/evaluation';
import { graphSampler } from '../mathematics/graph';
import { freshIdentities, operation, product, rationalTree } from '../mathematics/structure';
import { Rational } from '../mathematics/rational';
import { arithmeticScene } from './arithmetic';

export interface SpatialSpec {
  kind: string;
  expressionId?: string | undefined;
  followWrittenDenominator?: boolean | undefined;
  parameters: Record<string, number>;
}

export type SpatialBuilder = (
  parameters: Record<string, number>,
  expression?: Expr,
  conditions?: string[],
  scope?: EvaluationScope,
) => Scene;
const builders = new Map<string, SpatialBuilder>();

export function registerSpatial(kind: string, build: SpatialBuilder): void {
  if (builders.has(kind)) throw new Error(`A spatial representation named ${kind} already exists`);
  builders.set(kind, build);
}

export function hasSpatial(kind: string): boolean {
  return builders.has(kind);
}

export function spatialScene(
  spec: SpatialSpec,
  expression?: Expr,
  conditions?: string[],
  scope?: EvaluationScope,
): Scene {
  const build = builders.get(spec.kind);
  if (!build) throw new Error(`Unknown spatial representation ${spec.kind}`);
  if (!scope && conditions && violatesConditions(conditions))
    throw new Error('Undefined under the recorded conditions.');
  const parameters =
    spec.followWrittenDenominator === false
      ? { ...spec.parameters, writtenDenominator: 0 }
      : spec.parameters;
  return build(parameters, expression, conditions, scope);
}

function line(
  id: string,
  x: number,
  y: number,
  x2: number,
  y2: number,
  tone: Tone = 'axis',
  dashed = false,
): Primitive {
  return { id, kind: 'line', x, y, x2, y2, tone, dashed };
}

function label(
  id: string,
  text: string,
  x: number,
  y: number,
  tone: Tone = 'muted',
  anchor: 'middle' | 'end' | 'start' = 'middle',
): Primitive {
  return { id, kind: 'text', x, y, text, tone, size: 12, anchor, family: 'ui' };
}

function valueOf(
  expression: Expr | undefined,
  values: Record<string, number> = {},
  scope = emptyScope,
  conditions?: string[],
): number {
  if (!expression) return NaN;
  const result = evaluateStructure(expression, withParameters(scope, values), conditions).result;
  return result.state === 'resolved' ? result.value : NaN;
}

const decimal = (value: number) => String(Number(value.toFixed(6)));
const positive = (value: number | undefined, fallback: number) => {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;
};

export function rectangleDimensions(
  parameters: Record<string, number>,
  expression?: Expr,
  scope?: EvaluationScope,
  conditions?: string[],
): { base: number; height: number; area: number } {
  const b = positive(parameters.b, 8);
  const h = positive(parameters.h, 6);
  const desired =
    expression && valueOf(spatialBindingExpression(expression), { b, h }, scope, conditions);
  const scale = parameters.scale ?? 1;
  if (desired !== undefined && Number.isFinite(desired) && desired < 0)
    throw new Error('A rectangle requires a nonnegative area.');
  if (expression && !Number.isFinite(desired))
    throw new Error('The bound area must evaluate using b and h.');

  const area = desired !== undefined && Number.isFinite(desired) ? desired : b * h;
  const ratio = Math.sqrt(area / (b * h)) * scale;
  return { base: b * ratio, height: h * ratio, area: area * scale ** 2 };
}

export function halveRectangleDimensions(
  parameters: Record<string, number>,
  before: Expr,
): Transformation {
  rectangleDimensions(parameters, before);
  const allocate = freshIdentities(before, before.id + '/halve');
  const divide = (body: Expr, divisor: bigint) =>
    operation(
      allocate(),
      '/',
      operation(allocate(), 'group', body),
      rationalTree(new Rational(divisor), allocate),
    );

  if (before.kind === 'operation' && before.op === '=' && before.args[0].kind === 'symbol') {
    const [name, body] = binaryOperands(before);
    let area = divide(body, 4n);
    const dimensionsWritten =
      body.kind === 'operation' &&
      product(body) &&
      ['h', 'b'].every((value) =>
        body.args.some((factor) => factor.kind === 'symbol' && factor.value === value),
      );
    if (dimensionsWritten) {
      const dimensions = ['h', 'b'].map((value) => {
        const dimension: Expr = { id: allocate(), kind: 'symbol', value };
        const half = operation(allocate(), '/', dimension, rationalTree(new Rational(2n), allocate));
        return operation(allocate(), 'group', half);
      });
      area = operation(allocate(), '*', ...dimensions);
    }
    const after = operation(allocate(), '=', name, area);
    return rewrite(before, after, 'Halve dimensions', {
      status: 'valid',
      reason: 'Each dimension is multiplied by ½, so the area is multiplied by ¼.',
    });
  }
  return rewrite(before, divide(before, 4n), 'Halve dimensions', {
    status: 'valid',
    reason: 'The area is multiplied by ¼.',
  });
}

function rectangle(
  parameters: Record<string, number>,
  expression?: Expr,
  conditions?: string[],
  scope?: EvaluationScope,
): Scene {
  const b = positive(parameters.b, 8);
  const h = positive(parameters.h, 6);
  const { base, height, area } = rectangleDimensions(parameters, expression, scope, conditions);
  const unit = Math.min(182 / Math.max(base, b), 111 / Math.max(height, h));
  const heightText = `h = ${decimal(height)}`;
  const baseText = `b = ${decimal(base)}`;
  const areaText = `${decimal(area)} u²`;
  const labelWidth = (text: string) => text.length * 7.5;
  const activeW = base * unit;
  const activeH = height * unit;
  const x = Math.max(54, labelWidth(heightText) + 25, labelWidth(baseText) / 2 + 8);
  const y = 26;
  const width = b * unit;
  const fullHeight = h * unit;
  const dimensionX = x - 10;
  const centerX = x + activeW / 2;
  const areaInside = activeW >= labelWidth(areaText) + 12 && activeH >= 22;
  const areaX = Math.max(centerX, labelWidth(areaText) / 2 + 8);
  const sceneWidth = Math.max(
    282,
    x + Math.max(width, activeW) + 14,
    centerX + labelWidth(baseText) / 2 + 8,
    areaX + labelWidth(areaText) / 2 + 8,
  );
  const elements: Primitive[] = [
    {
      id: 'reference',
      kind: 'rect',
      x,
      y,
      width,
      height: fullHeight,
      tone: 'grid',
      strokeTone: 'guide',
      radius: 2,
    },
    {
      id: 'active',
      kind: 'rect',
      x,
      y,
      width: activeW,
      height: activeH,
      tone: 'region',
      strokeTone: 'accent',
      radius: 2,
    },
    line('guide-x', x + width / 2, y, x + width / 2, y + fullHeight, 'guide', true),
    line('guide-y', x, y + fullHeight / 2, x + width, y + fullHeight / 2, 'guide', true),
    line('dimension-x', x, 149, x + activeW, 149, 'guide'),
    line('dimension-y', dimensionX, y, dimensionX, y + activeH, 'guide'),
    ...[x, x + activeW].map((position, i) =>
      line(`dimension-x-${i}`, position, 145, position, 153, 'guide'),
    ),
    ...[y, y + activeH].map((position, i) =>
      line(`dimension-y-${i}`, dimensionX - 4, position, dimensionX + 4, position, 'guide'),
    ),
    label('base', baseText, centerX, 168),
    label('height', heightText, dimensionX - 7, y + activeH / 2 + 4, 'muted', 'end'),
    label('area', areaText, areaX, areaInside ? y + activeH / 2 + 4 : 15, 'accent'),
  ];

  return { width: sceneWidth, height: 174, elements };
}

interface GraphProjection {
  bottom: number;
  top: number;
  samples?: number[] | undefined;
  markerValue?: number;
  missing?: string | undefined;
}

const graphSampleIntervals = 160;

function graphProjection(
  parameters: Record<string, number>,
  expression?: Expr,
  conditions: string[] = [],
  scope = emptyScope,
): GraphProjection {
  const min = parameters.xMin ?? -2;
  const max = Math.max(min + 1, parameters.xMax ?? 6);
  const graph = expression && graphSampler(expression, conditions, scope, parameters);
  const vertex = graph?.vertex?.(min, max);
  const bottom = parameters.yMin ?? Math.min(-3, Math.floor((vertex ?? 0) - 1));
  const top = Math.max(bottom + 1, parameters.yMax ?? Math.max(6, Math.ceil((vertex ?? 0) + 1)));
  if (!graph) return { bottom, top };

  const { sample, missing } = graph;
  return {
    bottom,
    top,
    missing,
    samples: Array.from({ length: graphSampleIntervals + 1 }, (_, index) =>
      sample(min + (max - min) * (index / graphSampleIntervals)),
    ),
    markerValue: sample(parameters.marker ?? 2),
  };
}

function graph(
  parameters: Record<string, number>,
  expression?: Expr,
  conditions: string[] = [],
  scope?: EvaluationScope,
): Scene {
  return renderGraph(parameters, graphProjection(parameters, expression, conditions, scope));
}

export function planGraphTransition(
  spec: SpatialSpec,
  before: { expression?: Expr | undefined; domain: string[]; scope?: EvaluationScope },
  after: { expression?: Expr | undefined; domain: string[]; scope?: EvaluationScope },
): (progress: number) => Scene {
  const from = graphProjection(spec.parameters, before.expression, before.domain, before.scope);
  const to = graphProjection(spec.parameters, after.expression, after.domain, after.scope);
  return (progress) => {
    const blend = (a: number, b: number) =>
      Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * progress : progress < 0.5 ? a : b;
    const destinationSamples = to.samples;
    const samples =
      from.samples && destinationSamples
        ? from.samples.map((value, index) => blend(value, destinationSamples[index] ?? NaN))
        : progress < 0.5
          ? from.samples
          : to.samples;
    return renderGraph(spec.parameters, {
      bottom: blend(from.bottom, to.bottom),
      top: blend(from.top, to.top),
      samples,
      missing: progress < 0.5 ? from.missing : to.missing,
      markerValue: blend(from.markerValue ?? NaN, to.markerValue ?? NaN),
    });
  };
}

const graphIntervals = 12;

function graphTicks(min: number, max: number): number[] {
  const step = Math.max(1, Math.ceil((max - min) / graphIntervals));
  const first = Math.ceil(min / step) * step;
  const ticks = new Set<number>();
  // Near the precision limit, adding one step can round back to the same value.
  for (let index = 0; index <= graphIntervals; index++) {
    const value = first + index * step;
    if (value > max) break;
    if (value >= min) ticks.add(value);
  }
  return [...ticks];
}

function renderGraph(parameters: Record<string, number>, projection: GraphProjection): Scene {
  const min = parameters.xMin ?? -2;
  const max = Math.max(min + 1, parameters.xMax ?? 6);
  const { bottom, top, samples, markerValue, missing } = projection;
  if (max <= min || top <= bottom || !Number.isFinite(max - min) || !Number.isFinite(top - bottom)) {
    throw new RangeError('The graph requires distinguishable, finite axis bounds.');
  }
  const width = 336;
  const height = 252;
  const margin = 22;
  const originX = (x: number) => margin + ((x - min) / (max - min)) * (width - 2 * margin);
  const originY = (y: number) =>
    height - margin - ((y - bottom) / (top - bottom)) * (height - 2 * margin);
  const elements: Primitive[] = [];
  const axisX = originX(Math.min(max, Math.max(min, 0)));
  const axisY = originY(Math.min(top, Math.max(bottom, 0)));

  for (const x of graphTicks(min, max)) {
    const position = originX(x);
    elements.push(line(`grid-x-${x}`, position, margin, position, height - margin, 'grid'));
    if (x) elements.push(label(`tick-x-${x}`, String(x), position, Math.min(axisY + 15, height - 4)));
  }

  for (const y of graphTicks(bottom, top)) {
    const position = originY(y);
    elements.push(line(`grid-y-${y}`, margin, position, width - margin, position, 'grid'));
    if (y)
      elements.push(
        label(`tick-y-${y}`, String(y), Math.max(axisX - 6, 17), position + 4, 'muted', 'end'),
      );
  }

  elements.push(
    line('axis-x', margin - 4, axisY, width - margin + 4, axisY),
    line('axis-y', axisX, margin - 4, axisX, height - margin + 4),
    label('axis-label-x', 'x', width - 9, axisY - 7),
    label('axis-label-y', 'y', axisX + 11, margin - 8),
  );
  if (missing) elements.push(label('missing-variable', missing, width / 2, 16));
  if (!samples || missing) return { width, height, elements };

  const points: (Point | null)[] = [];
  let previous: number | undefined;

  for (const [index, y] of samples.entries()) {
    const x = min + (max - min) * (index / (samples.length - 1));
    const visible = y >= bottom && y <= top;

    if (visible && previous !== undefined && Math.abs(y - previous) > (top - bottom) * 0.65) {
      points.push(null);
    }

    points.push(visible ? { x: originX(x), y: originY(y) } : null);
    previous = visible ? y : undefined;
  }

  if (!points.some(Boolean)) {
    elements.push(label('empty-curve', 'No real values in this view', width / 2, 16));
  }

  elements.push({ id: 'curve', kind: 'path', points, tone: 'accent', stroke: 2.8 });

  const marker = parameters.marker ?? 2;
  const y = markerValue ?? NaN;
  if (marker >= min && marker <= max && y >= bottom && y <= top) {
    const x = originX(marker);
    const position = originY(y);
    elements.push(
      line('sample-guide', x, axisY, x, position, 'guide', true),
      { id: 'sample', kind: 'circle', x, y: position, radius: 4, tone: 'accent', strokeTone: 'region' },
      label(
        'sample-label',
        `(${decimal(marker)}, ${decimal(y)})`,
        x + 11,
        Math.min(position + 22, height - 4),
        'accent',
        'start',
      ),
    );
  }

  return { width, height, elements };
}

export function writtenDenominator(expression: Expr): bigint | undefined {
  if (expression.kind !== 'operation' || !['/', ':'].includes(expression.op)) return;
  const [numerator, denominator] = expression.args.map((argument) => exact(argument));
  if (numerator?.d === 1n && denominator?.d === 1n && denominator.n !== 0n) {
    return denominator.n < 0n ? -denominator.n : denominator.n;
  }
  return undefined;
}

function fractions(circle: boolean): SpatialBuilder {
  return (parameters, expression, conditions, scope) => {
    if (!expression) throw new Error('A fraction representation requires a finite numeric value.');
    const node = ungroup(expression);
    const fraction =
      node.kind === 'operation' && node.op === '=' && node.args[0].kind === 'symbol'
        ? ungroup(binaryOperands(node)[1])
        : node;
    const result = evaluateStructure(expression, scope, conditions).result;
    if (result.state !== 'resolved')
      throw new Error('A fraction representation requires a finite numeric value.');
    const { exact: rational, value } = result;
    if (rational ? rational.n < 0n || rational.n > rational.d : value < 0 || value > 1) {
      throw new Error('Fraction bars and circles represent values from 0 to 1.');
    }

    const override = parameters.parts;
    const totalParts =
      override !== undefined && Number.isFinite(override) && override > 0
        ? BigInt(Math.max(1, Math.round(override)))
        : ((parameters.writtenDenominator === 0 ? undefined : writtenDenominator(fraction)) ??
          rational?.d ??
          4n);
    // Dense subdivisions merge visually at this size. Keep the fill and report the total.
    const showDividers = totalParts <= 120n;
    const count = showDividers ? Number(totalParts) : 1;
    const elements: Primitive[] = [];
    const dividers: Primitive[] = [];

    for (let i = 0; i < count; i++) {
      let part = Math.max(0, Math.min(1, value * count - i));
      if (rational) {
        const remaining = rational.n * BigInt(count) - BigInt(i) * rational.d;
        if (remaining <= 0n) part = 0;
        else if (remaining >= rational.d) part = 1;
      }

      if (circle) {
        const sector = (fraction: number): Point[] => {
          const points = [{ x: 140, y: 77 }];
          const samples = Math.max(4, Math.ceil(72 / count));
          for (let sample = 0; sample <= samples; sample++) {
            const angle = ((i + (sample / samples) * fraction) / count) * 2 * Math.PI - Math.PI / 2;
            points.push({ x: 140 + 59 * Math.cos(angle), y: 77 + 59 * Math.sin(angle) });
          }
          return points;
        };

        elements.push({
          id: `part-${i}`,
          kind: 'path',
          points: sector(1),
          tone: 'grid',
          filled: true,
          stroke: 1,
        });
        if (part)
          elements.push({
            id: `fill-${i}`,
            kind: 'path',
            points: sector(part),
            tone: 'region',
            filled: true,
            stroke: 1,
          });
        if (count > 1) {
          const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
          const edge = { x: 140 + 59 * Math.cos(angle), y: 77 + 59 * Math.sin(angle) };
          dividers.push(line(`divider-${i}`, 140, 77, edge.x, edge.y, 'guide'));
        }
      } else {
        const width = 236 / count;
        elements.push({
          id: `part-${i}`,
          kind: 'rect',
          x: 22 + i * width,
          y: 54,
          width,
          height: 43,
          tone: 'grid',
          strokeTone: 'guide',
        });
        if (part)
          elements.push({
            id: `fill-${i}`,
            kind: 'rect',
            x: 22 + i * width,
            y: 54,
            width: width * part,
            height: 43,
            tone: 'region',
          });
        if (i) dividers.push(line(`divider-${i}`, 22 + i * width, 54, 22 + i * width, 97, 'guide'));
      }
    }

    elements.push(...dividers);
    if (circle)
      elements.push({
        id: 'outline',
        kind: 'circle',
        x: 140,
        y: 77,
        radius: 59,
        tone: 'ink',
        opacity: 1,
        strokeTone: 'guide',
      });
    const percentage = `${decimal(value * 100)}%`;
    const parts = totalParts < 1_000_000_000_000n ? `${totalParts} parts` : 'Dividers hidden';
    elements.push(
      label(
        'fraction',
        showDividers ? percentage : `${percentage} · ${parts}`,
        140,
        circle ? 156 : 123,
        'accent',
      ),
    );
    return { width: 280, height: circle ? 166 : 138, elements };
  };
}

registerSpatial('rectangle', rectangle);
registerSpatial('square', (parameters, expression, conditions, scope) =>
  rectangle({ ...parameters, h: parameters.b ?? 8 }, expression, conditions, scope),
);
registerSpatial('graph', graph);
registerSpatial('plane', graph);
registerSpatial('fraction-bar', fractions(false));
registerSpatial('fraction-circle', fractions(true));
registerSpatial('circle', (parameters, expression, conditions, scope) => {
  const area = valueOf(expression, {}, scope, conditions);
  if (expression && (!Number.isFinite(area) || area < 0))
    throw new Error('The bound circle area must be nonnegative and finite.');
  const radius = Number.isFinite(area) ? Math.sqrt(area / Math.PI) : positive(parameters.radius, 4);
  const pixels = Math.min(radius * 14, 62);
  return {
    width: 280,
    height: 174,
    elements: [
      {
        id: 'circle',
        kind: 'circle',
        x: 140,
        y: 76,
        radius: pixels,
        tone: 'region',
        strokeTone: 'accent',
      },
      line('radius', 140, 76, 140 + pixels, 76, 'accent'),
      label('radius-label', `r = ${decimal(radius)}`, 140, 156),
    ],
  };
});

registerSpatial('number-line', (_parameters, expression, conditions, scope) => {
  const value = valueOf(expression, {}, scope, conditions);
  if (!Number.isFinite(value)) throw new Error('A number line requires a finite numeric value.');
  const extent = Math.max(5, Math.ceil(Math.abs(value)));
  const x = (n: number): number => 140 + 112 * (n / extent);
  const elements = [line('axis', 18, 53, 262, 53)];
  for (let i = -5; i <= 5; i++) {
    const tick = Math.round((i / 5) * extent);
    elements.push(
      line(`tick-${i}`, x(tick), 48, x(tick), 58),
      label(`n-${i}`, String(tick), x(tick), 76),
    );
  }
  elements.push({ id: 'dot', kind: 'circle', x: x(value), y: 53, radius: 5, tone: 'accent' });
  elements.push(label('value', decimal(value), x(value), 33, 'accent'));
  return { width: 280, height: 96, elements };
});

registerSpatial('blocks', (_parameters, expression, conditions, scope) => {
  const inputs = expression
    ? [{ result: evaluateStructure(expression, scope, conditions).result, trees: [], structural: false }]
    : [];
  return arithmeticScene(inputs);
});

const areaPattern = parse('(a+b)^2', 'algebra-area-pattern');

registerSpatial('algebra-area', (parameters, expression, conditions, scope) => {
  if (expression && verify(areaPattern, expression).status !== 'valid') {
    throw new Error('This area model represents (a + b)² and equivalent expressions.');
  }
  const a = positive(scope?.values.get('a')?.value ?? parameters.a, 3);
  const b = positive(scope?.values.get('b')?.value ?? parameters.b, 2);
  const body = expression && ungroup(expression);
  const expanded = !body || body.kind !== 'operation' || body.op !== '^';
  const sizes: [number, number] = [(146 * a) / (a + b), (146 * b) / (a + b)];
  const elements: Primitive[] = [];

  elements.push({
    id: 'whole',
    kind: 'rect',
    x: 70,
    y: 33,
    width: 146,
    height: 146,
    tone: 'region',
    strokeTone: 'accent',
    opacity: expanded ? 0 : 1,
  });

  for (const row of [0, 1] as const) {
    if (!expanded) break;
    for (const column of [0, 1] as const) {
      const x = 70 + (column ? sizes[0] : 0);
      const y = 33 + (row ? sizes[0] : 0);
      const name = row === column ? (row ? 'b²' : 'a²') : 'ab';
      elements.push({
        id: `region-${row}-${column}`,
        kind: 'rect',
        x,
        y,
        width: sizes[column],
        height: sizes[row],
        tone: row === column ? 'region' : 'region-alt',
        strokeTone: 'accent',
      });
      if (sizes[row] > 20 && sizes[column] > 22) {
        elements.push(
          label(`label-${row}-${column}`, name, x + sizes[column] / 2, y + sizes[row] / 2 + 4, 'accent'),
        );
      }
    }
  }

  elements.push(label('a', `a = ${a}`, 70 + sizes[0] / 2, 24));
  elements.push(label('b', `b = ${b}`, 70 + sizes[0] + sizes[1] / 2, 24));
  elements.push(
    label(
      'total',
      `(a + b)² = ${decimal(expression ? valueOf(expression, { a, b }, scope, conditions) : (a + b) ** 2)}`,
      143,
      199,
    ),
  );
  return { width: 280, height: 211, elements };
});
