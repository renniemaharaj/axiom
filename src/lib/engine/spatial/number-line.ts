import {
  assignment,
  evaluateStructure,
  type Evaluation,
  type EvaluationScope,
} from '../mathematics/evaluation';
import type { Expr } from '../mathematics/expression';
import type { Primitive, Scene, Tone } from '../scene/model';

export const numberLineLimit = 1_000_000;
export const lineWidth = 320;
export const axisInset = 26;

export const roundPosition = (value: number): number => Number(value.toFixed(6));

interface NumberLineState {
  position: number;
  comparison: number | undefined;
  minimum: number;
  maximum: number;
  subdivisions: number;
  discrete: boolean;
}

export function numberLineState(parameters: Record<string, number>, bound?: number): NumberLineState {
  const position = bound ?? parameters.position ?? 0;
  const comparison = parameters.comparison;
  const extent = Math.max(5, Math.ceil(Math.abs(position)), Math.ceil(Math.abs(comparison ?? 0)));
  const minimum = Math.min(0, parameters.minimum ?? -extent);
  const maximum = Math.max(0, parameters.maximum ?? extent);
  const subdivisions = Math.min(20, Math.max(1, Math.round(parameters.subdivisions ?? 1)));
  return {
    position,
    comparison,
    minimum: minimum === maximum ? -1 : minimum,
    maximum: minimum === maximum ? 1 : maximum,
    subdivisions,
    discrete: parameters.discrete === 1,
  };
}

export function linePosition(value: number, discrete: boolean): number {
  return roundPosition(
    Math.max(-numberLineLimit, Math.min(numberLineLimit, discrete ? Math.round(value) : value)),
  );
}

export function linePositionExpression(expression: Expr): Expr {
  return assignment(expression)?.body ?? expression;
}

export function evaluateLinePosition(
  expression: Expr,
  scope: EvaluationScope,
  conditions: string[] | undefined,
): Evaluation {
  return evaluateStructure(linePositionExpression(expression), scope, conditions).result;
}

export function numberLineScene(state: NumberLineState): Scene {
  const { minimum, maximum, position, comparison, subdivisions, discrete } = state;
  const width = lineWidth;
  const scale = Math.max(1, Math.abs(minimum), Math.abs(maximum));
  const start = minimum / scale;
  const span = maximum / scale - start;
  const x = (value: number) => axisInset + (width - 2 * axisInset) * ((value / scale - start) / span);
  const elements: Primitive[] = [];
  const line = (id: string, x1: number, y: number, x2: number, y2: number, tone: Tone = 'axis') =>
    elements.push({ id, kind: 'line', x: x1, y, x2, y2, tone });
  const label = (id: string, text: string, at: number, y: number, tone: Tone = 'muted') =>
    elements.push({ id, kind: 'text', text, x: at, y, tone, size: 11, anchor: 'middle', family: 'ui' });

  line('axis', 12, 52, width - 12, 52);
  line('left-up', 12, 52, 18, 47);
  line('left-down', 12, 52, 18, 57);
  line('right-up', width - 12, 52, width - 18, 47);
  line('right-down', width - 12, 52, width - 18, 57);

  const step = Math.max(0.000001, (scale / (discrete ? 10 : 7)) * span);
  const power = 10 ** Math.floor(Math.log10(step));
  const stride = Math.max(discrete ? 1 : 0.000001, Math.ceil(step / power) * power);
  const interval = stride / subdivisions;
  for (let index = Math.ceil(minimum / interval); index <= Math.floor(maximum / interval); index++) {
    const value = index * interval;
    if (!Number.isFinite(value)) continue;
    const tick = roundPosition(value);
    if (discrete && !Number.isInteger(tick)) continue;
    const major = index % subdivisions === 0;
    line(
      'tick-' + index,
      x(tick),
      major ? 47 : 50,
      x(tick),
      major ? 57 : 54,
      tick === 0 ? 'accent' : 'axis',
    );
    if (major) {
      const labelValue = tick.toPrecision(5);
      const readable =
        Math.abs(tick) >= 100_000 || (tick !== 0 && Math.abs(tick) < 0.001)
          ? tick.toExponential(1)
          : String(Number(labelValue));
      label('label-' + index, readable, x(tick), 73, tick === 0 ? 'accent' : 'muted');
    }
  }

  function marker(id: string, value: number, y: number, tone: Tone) {
    const visible = Math.min(maximum, Math.max(minimum, value));
    elements.push({ id, kind: 'circle', x: x(visible), y: 52, radius: id === 'position' ? 5 : 4, tone });
    const direction = value < minimum ? '← ' : value > maximum ? ' →' : '';
    const number = String(roundPosition(value));
    label(id + '-value', value < minimum ? direction + number : number + direction, x(visible), y, tone);
  }

  line('distance', x(0), 44, x(Math.min(maximum, Math.max(minimum, position))), 44, 'guide');
  if (comparison !== undefined) marker('comparison', comparison, 89, 'negative');
  marker('position', position, 33, 'accent');
  return { width, height: 100, elements };
}
