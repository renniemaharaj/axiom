import { isTrig } from '../mathematics/trigonometry';
import { notationScale } from './notation-typography';
import {
  binaryOperands,
  isCoefficientProduct,
  operator,
  ungroup,
  type Expr,
} from '../mathematics/expression';
import { mathGlyphs } from './mathGlyphs';
import type { Point, Primitive, Scene } from '../scene/model';

interface Box extends Scene {
  baseline: number;
}

function move(elements: Primitive[], x: number, y: number): Primitive[] {
  return elements.map((element) => {
    if (element.kind === 'path') {
      return {
        ...element,
        points: element.points.map((point) => point && { x: point.x + x, y: point.y + y }),
      };
    }
    if (element.kind === 'line') {
      return { ...element, x: element.x + x, y: element.y + y, x2: element.x2 + x, y2: element.y2 + y };
    }

    return { ...element, x: element.x + x, y: element.y + y };
  });
}

function text(id: string, owner: string, value: string, size: number, italic = false): Box {
  const width = [...value].reduce((total, char) => {
    if ('ilj()'.includes(char)) return total + size * 0.34;
    if ('mwMW'.includes(char)) return total + size * 0.76;
    return total + size * 0.57;
  }, 0);

  return {
    width,
    height: size * 1.08,
    baseline: size * 0.81,
    elements: [
      {
        id,
        owner,
        kind: 'text',
        tone: 'ink',
        text: value,
        x: 0,
        y: size * 0.81,
        size,
        italic,
        hit: { width, height: size },
      },
    ],
  };
}

function horizontal(boxes: Box[], gap: number): Box {
  const baseline = Math.max(...boxes.map((box) => box.baseline));
  const height = baseline + Math.max(...boxes.map((box) => box.height - box.baseline));
  let width = 0;
  const elements: Primitive[] = [];

  for (const box of boxes) {
    elements.push(...move(box.elements, width, baseline - box.baseline));
    width += box.width + gap;
  }

  return { width: width - gap, height, baseline, elements };
}

function measure(expression: Expr, size: number, minimum = 0, suppressGroup = false): Box {
  const { id } = expression;
  if (expression.kind !== 'operation') {
    if (expression.kind === 'symbol' && expression.value.includes('_')) {
      const [variable = '', index = ''] = expression.value.split('_');
      const base = text(id, id, variable, size, true);
      const indexBox = text(`${id}:subscript`, id, index, size * notationScale.script);
      return {
        ...base,
        width: base.width + indexBox.width,
        height: Math.max(base.height, base.baseline + indexBox.height * 0.58),
        elements: [
          ...base.elements,
          ...move(indexBox.elements, base.width, base.baseline - indexBox.baseline * 0.55),
        ],
      };
    }
    return text(id, id, expression.value, size, expression.kind === 'symbol');
  }

  const { args, op } = expression;
  const glyph = (part: string, value: string, font = size) =>
    text(part ? `${id}:${part}` : id, id, value, font);
  const group = (child: Box) => {
    const font = Math.max(size, child.height * 0.86);
    const left = glyph('open', '(', font);
    const right = glyph('close', ')', font);
    const baseline = Math.max(child.baseline, left.baseline);
    const height = baseline + Math.max(child.height - child.baseline, left.height - left.baseline);

    return {
      width: left.width + child.width + right.width + 4,
      height,
      baseline,
      elements: [
        ...move(left.elements, 0, baseline - left.baseline),
        ...move(child.elements, left.width + 2, baseline - child.baseline),
        ...move(right.elements, left.width + child.width + 4, baseline - right.baseline),
      ],
    };
  };

  if (op === 'group') {
    const content = measure(args[0], size);
    return suppressGroup ? content : group(content);
  }

  if (op === '/') {
    const top = measure(args[0], size * notationScale.fraction, 0, true);
    const bottom = measure(binaryOperands(expression)[1], size * notationScale.fraction, 0, true);
    const width = Math.max(top.width, bottom.width) + size * 0.48;
    const bar = top.height + size * 0.12;
    const bottomY = bar + size * 0.13;

    return {
      width,
      height: bottomY + bottom.height,
      baseline: bar + size * 0.26,
      elements: [
        ...move(top.elements, (width - top.width) / 2, 0),
        {
          id,
          owner: id,
          label: 'fraction bar',
          kind: 'line',
          tone: 'ink',
          x: 0,
          y: bar,
          x2: width,
          y2: bar,
          stroke: Math.max(1, size * 0.046),
        },
        ...move(bottom.elements, (width - bottom.width) / 2, bottomY),
      ],
    };
  }

  if (op === '^') {
    const base = measure(args[0], size, 7);
    const power = measure(binaryOperands(expression)[1], size * notationScale.script, 0, true);
    const extra = Math.max(0, power.height - base.baseline * 0.51);
    const box: Box = {
      width: base.width + power.width + 2,
      height: base.height + extra,
      baseline: base.baseline + extra,
      elements: [
        {
          id,
          owner: id,
          label: 'power',
          kind: 'rect',
          tone: 'ink',
          x: base.width - 5,
          y: power.height - 1,
          width: 9,
          height: Math.max(6, size * 0.22),
          radius: 2,
        },
        ...move(base.elements, 0, extra),
        ...move(
          power.elements.map((element) => ({
            ...element,
            tone: element.tone === 'ink' ? ('accent' as const) : element.tone,
          })),
          base.width + 2,
          0,
        ),
      ],
    };
    return minimum > 6 ? group(box) : box;
  }

  if (isTrig(op) || op === 'angle') {
    const argument = group(measure(args[0], size, 0, true));
    return horizontal([glyph('', op), argument], size * 0.07);
  }

  if (op === 'abs') {
    const body = measure(args[0], size, 0, true);
    const height = Math.max(size, body.height);
    return {
      width: body.width + size * 0.46,
      height,
      baseline: body.baseline,
      elements: [
        ...move(body.elements, size * 0.23, 0),
        ...[size * 0.12, body.width + size * 0.34].map((x, index): Primitive => ({
          id: id + ':' + index,
          owner: id,
          label: 'absolute value',
          kind: 'line',
          tone: 'ink',
          x,
          y: 0,
          x2: x,
          y2: height,
          stroke: Math.max(1.4, size * 0.05),
        })),
      ],
    };
  }

  if (op === 'sqrt') {
    const body = measure(args[0], size * 0.92, 0, true);
    const offset = size * 0.62;
    const top = size * 0.12;
    const total = offset + body.width + 2;
    return {
      width: total,
      height: body.height + top,
      baseline: body.baseline + top,
      elements: [
        ...move(body.elements, offset, top),
        {
          id,
          owner: id,
          kind: 'path',
          tone: 'ink',
          stroke: 1.6,
          points: [
            { x: 0, y: top + body.baseline * 0.66 },
            { x: offset * 0.32, y: top + body.baseline * 0.58 },
            { x: offset * 0.56, y: body.height + top - 2 },
            { x: offset * 0.9, y: 2 },
            { x: total, y: 2 },
          ],
        },
      ],
    };
  }

  if (op === '<<' || op === '>>') {
    const left = op === '<<';
    const count = binaryOperands(expression)[left ? 1 : 0];
    const value = binaryOperands(expression)[left ? 0 : 1];
    if (count.kind === 'number' && /^\d+$/.test(count.value)) {
      const height = Math.max(14, size * 0.57);
      const width = height * (0.92 + count.value.length * 0.43);
      const baseline = height * 0.71;
      const badge: Box = {
        width,
        height,
        baseline,
        elements: [
          {
            id,
            owner: id,
            kind: 'pending-shift',
            tone: 'accent',
            label: 'pending decimal shift ' + (left ? 'left' : 'right'),
            x: 0,
            y: 0,
            width,
            height,
            count: count.value,
            direction: left ? 'left' : 'right',
          },
        ],
      };
      const body = horizontal([measure(value, size), badge], size * 0.14);
      return minimum > 2 ? group(body) : body;
    }

    const scale = size * 0.053;
    const parts = left ? mathGlyphs.left.slice(0, 2) : mathGlyphs.right.slice(2);
    const origin = left ? 1 : 11;
    const points = parts.flatMap((part) => [
      ...part.map((point) => ({
        x: (point.x - origin) * scale,
        y: size * 0.5 + (point.y - 12) * scale,
      })),
      null,
    ]);
    const mark: Box = {
      width: 13 * scale,
      height: size * 1.08,
      baseline: size * 0.81,
      elements: [
        {
          id,
          owner: id,
          kind: 'path',
          label: left ? 'pending decimal shift left' : 'pending decimal shift right',
          tone: 'accent',
          points,
          stroke: Math.max(1.3, size * 0.055),
        },
      ],
    };
    const countBox = measure(count, size * 0.74, 3);
    const working = measure(value, size, 3);
    const body = horizontal(left ? [working, mark, countBox] : [countBox, mark, working], size * 0.08);
    return minimum > 2 ? group(body) : body;
  }

  const definition = operator(op);
  const priority = definition?.precedence ?? 0;
  const first = measure(args[0], size, priority);
  const second = args[1] ? measure(binaryOperands(expression)[1], size, priority + 1) : undefined;
  const coefficient = isCoefficientProduct(expression);
  const numericAdjacency =
    op === '·' && args[1] && ungroup(args[0]).kind === 'number' && ungroup(args[1]).kind === 'number';
  const mark = glyph(
    '',
    numericAdjacency ? '×' : definition?.glyph || (op === '·' || op === 'mixed' ? '' : op),
  );
  let box: Box;

  if (definition?.form === 'prefix') box = horizontal([mark, first], size * 0.06);
  else if (definition?.form === 'postfix') box = horizontal([first, mark], size * 0.03);
  else if (second && !numericAdjacency && (coefficient || op === '·' || op === 'mixed')) {
    const gap = coefficient ? 0 : size * (op === 'mixed' ? 0.19 : 0.045);
    box = horizontal([first, second], gap);
    box.elements.unshift({
      id,
      owner: id,
      label: op === 'mixed' ? 'mixed number' : 'implicit multiplication',
      kind: 'rect',
      tone: 'ink',
      x: first.width - 3,
      y: box.baseline + 2,
      width: Math.max(7, size * 0.18),
      height: Math.max(6, size * 0.18),
      radius: 2,
    });
  } else if (second) box = horizontal([first, mark, second], size * notationScale.operatorGap);
  else box = first;

  return priority < minimum ? group(box) : box;
}

export function layoutInlineNotation(expression: Expr, size = 36): Scene {
  const { width, height, elements } = measure(expression, size);
  return {
    width,
    height,
    elements: elements.filter((element) => element.kind !== 'rect' || element.strokeTone),
  };
}

export function layoutNotation(
  expressions: Expr[],
  size = 36,
  offsets: Record<string, Point> = {},
): Scene {
  const boxes = expressions.map((expression) => measure(expression, size));
  const width = Math.max(0, ...boxes.map((box) => box.width));
  const elements: Primitive[] = [];
  let height = 0;

  for (const box of boxes) {
    const positioned = move(box.elements, 8, height + 8);
    elements.push(
      ...positioned.flatMap((element) => {
        const offset =
          element.owner && Object.hasOwn(offsets, element.owner) ? offsets[element.owner] : undefined;
        return offset ? move([element], offset.x, offset.y) : [element];
      }),
    );
    height += box.height + size * 0.3;
  }

  return { width: width + 16, height: Math.max(16, height + 16 - size * 0.3), elements };
}
