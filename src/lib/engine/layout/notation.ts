import { isCoefficientProduct, operator, type Expr } from '../mathematics/expression';
import type { Point, Primitive, Scene, Tone } from '../scene/model';

interface Box extends Scene {
  baseline: number;
}

function move(elements: Primitive[], x: number, y: number): Primitive[] {
  return elements.map(element => {
    if (element.kind === 'path') {
      return { ...element, points: element.points.map(point => point && ({ x: point.x + x, y: point.y + y })) };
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
    width, height: size * 1.08, baseline: size * 0.81,
    elements: [{
      id, owner, kind: 'text', tone: 'ink', text: value, x: 0, y: size * 0.81, size, italic,
      hit: { width, height: size },
    }],
  };
}

function horizontal(boxes: Box[], gap: number): Box {
  const baseline = Math.max(...boxes.map(box => box.baseline));
  const height = baseline + Math.max(...boxes.map(box => box.height - box.baseline));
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
      const [variable, index] = expression.value.split('_');
      const base = text(id, id, variable, size, true);
      const indexBox = text(`${id}:subscript`, id, index, size * 0.62);
      return {
        ...base,
        width: base.width + indexBox.width,
        height: Math.max(base.height, base.baseline + indexBox.height * 0.58),
        elements: [...base.elements, ...move(indexBox.elements, base.width, base.baseline - indexBox.baseline * 0.55)],
      };
    }
    return text(id, id, expression.value, size, expression.kind === 'symbol');
  }

  const { args, op } = expression;
  const glyph = (part: string, value: string, font = size) => text(part ? `${id}:${part}` : id, id, value, font);
  const group = (child: Box) => {
    const font = Math.max(size, child.height * 0.86);
    const left = glyph('open', '(', font);
    const right = glyph('close', ')', font);
    const baseline = Math.max(child.baseline, left.baseline);
    const height = baseline + Math.max(child.height - child.baseline, left.height - left.baseline);

    return {
      width: left.width + child.width + right.width + 4, height, baseline,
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
    const top = measure(args[0], size * 0.84, 0, true);
    const bottom = measure(args[1], size * 0.84, 0, true);
    const width = Math.max(top.width, bottom.width) + size * 0.48;
    const bar = top.height + size * 0.12;
    const bottomY = bar + size * 0.13;

    return {
      width, height: bottomY + bottom.height, baseline: bar + size * 0.26,
      elements: [
        ...move(top.elements, (width - top.width) / 2, 0),
        { id, owner: id, kind: 'line', tone: 'ink', x: 0, y: bar, x2: width, y2: bar, stroke: Math.max(1, size * 0.046) },
        ...move(bottom.elements, (width - bottom.width) / 2, bottomY),
      ],
    };
  }

  if (op === '^') {
    const base = measure(args[0], size, 7);
    const power = measure(args[1], size * 0.62, 0, true);
    const extra = Math.max(0, power.height - base.baseline * 0.51);
    const box: Box = {
      width: base.width + power.width + 2, height: base.height + extra, baseline: base.baseline + extra,
      elements: [
        { id, owner: id, label: 'power', kind: 'rect', tone: 'ink',
          x: base.width - 5, y: power.height - 1, width: 9, height: Math.max(6, size * 0.22), radius: 2 },
        ...move(base.elements, 0, extra), ...move(power.elements.map(element => ({
        ...element,
        tone: element.tone === 'ink' ? 'accent' as Tone : element.tone,
      })), base.width + 2, 0)],
    };
    return minimum > 6 ? group(box) : box;
  }

  if (op === 'sqrt') {
    const body = measure(args[0], size * 0.92, 0, true);
    const offset = size * 0.62;
    const top = size * 0.12;
    const total = offset + body.width + 2;
    return {
      width: total, height: body.height + top, baseline: body.baseline + top,
      elements: [
        ...move(body.elements, offset, top),
        { id, owner: id, kind: 'path', tone: 'ink', stroke: 1.6, points: [
          { x: 0, y: top + body.baseline * 0.66 }, { x: offset * 0.32, y: top + body.baseline * 0.58 },
          { x: offset * 0.56, y: body.height + top - 2 }, { x: offset * 0.9, y: 2 }, { x: total, y: 2 },
        ] },
      ],
    };
  }

  const definition = operator(op);
  const priority = definition?.precedence ?? 0;
  const first = measure(args[0], size, priority);
  const second = args[1] ? measure(args[1], size, priority + 1) : undefined;
  const coefficient = isCoefficientProduct(expression);
  const mark = glyph('', definition?.glyph || (op === '·' || op === 'mixed' ? '' : op));
  let box: Box;

  if (definition?.form === 'prefix') box = horizontal([mark, first], size * 0.06);
  else if (definition?.form === 'postfix') box = horizontal([first, mark], size * 0.03);
  else if (second && (coefficient || op === '·' || op === 'mixed')) {
    const gap = coefficient ? 0 : size * (op === 'mixed' ? 0.19 : 0.045);
    box = horizontal([first, second], gap);
    box.elements.unshift({
      id, owner: id, label: op === 'mixed' ? 'mixed number' : 'implicit multiplication',
      kind: 'rect', tone: 'ink', x: first.width - 3, y: box.baseline + 2,
      width: Math.max(7, size * 0.18), height: Math.max(6, size * 0.18), radius: 2,
    });
  }
  else if (second) box = horizontal([first, mark, second], size * 0.18);
  else box = first;

  return priority < minimum ? group(box) : box;
}

export function layoutNotation(expressions: Expr[], size = 36, offsets: Record<string, Point> = {}): Scene {
  const boxes = expressions.map(expression => measure(expression, size));
  const width = Math.max(0, ...boxes.map(box => box.width));
  const elements: Primitive[] = [];
  let height = 0;

  for (const box of boxes) {
    const positioned = move(box.elements, 8, height + 8);
    elements.push(...positioned.flatMap(element => {
      const offset = element.owner && Object.hasOwn(offsets, element.owner) ? offsets[element.owner] : undefined;
      return offset ? move([element], offset.x, offset.y) : [element];
    }));
    height += box.height + size * 0.3;
  }

  return { width: width + 16, height: Math.max(16, height + 16 - size * 0.3), elements };
}
