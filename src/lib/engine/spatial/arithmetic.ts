import { evaluationLabel, type Evaluation, type StructureNode } from '../mathematics/evaluation';
import { format, operator, parse, requireOperator, type Expr } from '../mathematics/expression';
import { operation, rationalTree } from '../mathematics/structure';
import { layoutInlineNotation } from '../layout/notation';
import { animationFrame, planAnimation, type AnimationPlan, type Easing } from '../animation/animation';
import type { Primitive, Scene, Tone } from '../scene/model';

export interface ArithmeticSignal {
  id?: string;
  result: Evaluation;
  trees: StructureNode[];
  structural: boolean;
}

export interface ArithmeticFrame {
  signals: ArithmeticSignal[];
  playback: boolean;
  transition?: { to: ArithmeticSignal[]; easing: Easing; progress: number };
}

interface Size {
  width: number;
  height: number;
}

interface Layout extends Size {
  elements: Primitive[];
}

interface Budget {
  units: number;
  nodes: number;
}

interface QuantityStyle {
  subtractive?: boolean;
  tone?: Tone;
}

export const arithmeticViewport = { width: 298, height: 160 };
const gap = 0.19;
const unitLimit = 40;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function compact(text: string, limit = 24): string {
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}

function describe(result: Evaluation): string {
  const label = evaluationLabel(result);
  if (result.state === 'resolved' && label.length > 24) return result.value.toExponential(5);
  return label;
}

function text(
  id: string,
  value: string,
  size = 0.64,
  tone: Tone = 'muted',
  family: 'math' | 'ui' = 'math',
): Layout {
  const width = Math.max(size * 0.7, value.length * size * 0.58);
  return {
    width,
    height: size * 1.22,
    elements: [
      {
        id,
        kind: 'text',
        x: width / 2,
        y: size * 0.91,
        text: value,
        size,
        anchor: 'middle',
        family,
        tone,
      },
    ],
  };
}

function place(layout: Layout, x: number, y: number, scale = 1, scaleStroke = false): Primitive[] {
  const point = (x0: number, y0: number) => ({ x: x + x0 * scale, y: y + y0 * scale });
  return layout.elements.map((element) => {
    if (element.kind === 'path') {
      return {
        ...element,
        points: element.points.map((position) => position && point(position.x, position.y)),
        stroke: scaleStroke && element.stroke !== undefined ? element.stroke * scale : element.stroke,
      };
    }

    const origin = point(element.x, element.y);
    if (element.kind === 'text') return { ...element, ...origin, size: element.size * scale };
    if (element.kind === 'line') {
      const end = point(element.x2, element.y2);
      return {
        ...element,
        ...origin,
        x2: end.x,
        y2: end.y,
        stroke: scaleStroke && element.stroke !== undefined ? element.stroke * scale : element.stroke,
      };
    }
    if (element.kind === 'rect' || element.kind === 'pending-shift') {
      return {
        ...element,
        ...origin,
        width: element.width * scale,
        height: element.height * scale,
        ...(element.kind === 'rect' && { radius: Math.min(6, (element.radius ?? 0) * scale) }),
      };
    }
    return { ...element, ...origin, radius: element.radius * scale };
  });
}

function math(id: string, expression: Expr, size = 0.62, tone: Tone = 'ink', maxWidth = 10): Layout {
  const scene = layoutInlineNotation(expression);
  const scale = Math.min(size / 36, maxWidth / scene.width);
  return {
    width: scene.width * scale,
    height: scene.height * scale,
    elements: place(scene, 0, 0, scale, true).map((element) => ({
      ...element,
      id: id + ':notation:' + element.id,
      owner: undefined,
      label: undefined,
      tone: element.tone === 'ink' ? tone : element.tone,
    })),
  };
}

function valueLabel(id: string, result: Evaluation, size = 0.58, tone: Tone = 'ink'): Layout {
  if (result.state === 'resolved' && result.exact && result.exact.toString().length <= 24) {
    let serial = 0;
    return math(
      id,
      rationalTree(result.exact, () => 'value:' + ++serial),
      size,
      tone,
    );
  }
  if (result.state === 'resolved') {
    const [mantissa = '0', exponent] = String(Number(result.value.toPrecision(10))).split('e');
    const decimal = exponent === undefined ? mantissa : mantissa + '*10^(' + exponent + ')';
    return row(
      [
        text(id + ':approximation', '≈', size, tone),
        math(id, parse(decimal, 'approximate-value'), size, tone),
      ],
      0.09,
    );
  }

  return text(id, describe(result), size, tone);
}

function expressionLabel(id: string, expression: Expr, result?: Evaluation, tone: Tone = 'ink'): Layout {
  const formula = math(id + ':expression', expression, 0.62, tone);
  if (result?.state !== 'resolved') return formula;
  return row(
    [
      formula,
      text(id + ':equals', requireOperator('=').glyph, 0.54, tone),
      valueLabel(id + ':value', result, 0.56, tone),
    ],
    0.1,
  );
}

function row(items: Layout[], spacing: number): Layout {
  const height = Math.max(0, ...items.map((item) => item.height));
  let x = 0;
  const elements = items.flatMap((item) => {
    const marks = place(item, x, (height - item.height) / 2);
    x += item.width + spacing;
    return marks;
  });

  return { width: Math.max(0, x - spacing), height, elements };
}

function stack(items: Layout[], spacing: number): Layout {
  const width = Math.max(0, ...items.map((item) => item.width));
  let y = 0;
  const elements = items.flatMap((item) => {
    const marks = place(item, (width - item.width) / 2, y);
    y += item.height + spacing;
    return marks;
  });

  return { width, height: Math.max(0, y - spacing), elements };
}

function fitScore(size: Size, aspect: number): number {
  return Math.min(aspect / Math.max(0.01, size.width), 1 / Math.max(0.01, size.height));
}

function wrap(items: Layout[], aspect: number, spacing = 0.42, operators: Layout[] = []): Layout {
  const vertical = items.flatMap((item, index) => {
    const mark = operators[index - 1];
    return mark ? [mark, item] : [item];
  });
  const verticalSize = {
    width: Math.max(0, ...vertical.map((item) => item.width)),
    height:
      vertical.reduce((height, item) => height + item.height, 0) +
      Math.max(0, vertical.length - 1) * spacing,
  };

  function entries(start: number, columns: number) {
    return items.slice(start, start + columns).flatMap((item, index) => {
      const mark = operators[start + index - 1];
      return mark ? [mark, item] : [item];
    });
  }

  let columns = 1;
  let score = fitScore(verticalSize, aspect);
  for (let candidate = items.length; candidate > 1; candidate--) {
    let width = 0;
    let height = 0;
    for (let start = 0; start < items.length; start += candidate) {
      const values = entries(start, candidate);
      const rowWidth = values.reduce((sum, item) => sum + item.width, 0) + (values.length - 1) * spacing;
      width = Math.max(width, rowWidth);
      height += Math.max(...values.map((item) => item.height)) + (start ? spacing : 0);
    }

    const fit = fitScore({ width, height }, aspect);
    if (fit > score * 1.015) {
      columns = candidate;
      score = fit;
    }
  }

  if (columns === 1) return stack(vertical, spacing);
  const rows: Layout[] = [];
  for (let start = 0; start < items.length; start += columns)
    rows.push(row(entries(start, columns), spacing));
  return stack(rows, spacing);
}

function captioned(body: Layout, captions: Layout[], aspect: number, spacing = 0.28): Layout {
  if (!captions.length) return body;

  const below = stack([body, ...captions], spacing);
  if (aspect < 1.75) return below;
  const beside = row([body, stack(captions, spacing)], spacing * 1.6);
  return fitScore(beside, aspect) > fitScore(below, aspect) * 1.13 ? beside : below;
}

function outline(
  content: Layout,
  id: string,
  tone: Tone = 'guide',
  padding = 0.19,
  opacity = 0.8,
): Layout {
  const width = content.width + padding * 2;
  const height = content.height + padding * 2;
  const radius = Math.min(0.18, width / 3, height / 3);
  const points = [
    { x: radius, y: 0 },
    { x: width - radius, y: 0 },
    { x: width, y: radius },
    { x: width, y: height - radius },
    { x: width - radius, y: height },
    { x: radius, y: height },
    { x: 0, y: height - radius },
    { x: 0, y: radius },
    { x: radius, y: 0 },
  ];
  return {
    width,
    height,
    elements: [
      { id, kind: 'path', points, tone, stroke: 1.15, opacity },
      ...place(content, padding, padding),
    ],
  };
}

function gridColumns(units: number, aspect: number): number {
  let best = 1;
  let score = 0;
  for (let columns = 1; columns <= units; columns++) {
    const rows = Math.ceil(units / columns);
    const fit =
      fitScore({ width: columns, height: rows }, aspect) * (0.86 + (0.14 * units) / (columns * rows));
    if (fit > score) {
      best = columns;
      score = fit;
    }
  }
  return best;
}

function grid(
  magnitude: number,
  columns: number,
  id: string,
  negative: boolean,
  style: QuantityStyle = {},
): Layout {
  const count = Math.ceil(magnitude);
  const rows = Math.ceil(count / columns);
  const tone = style.subtractive ? 'negative-region' : (style.tone ?? 'region');
  const stroke: Tone = negative || style.subtractive ? 'negative' : 'accent';
  const width = columns + (columns - 1) * gap;
  const height = rows + (rows - 1) * gap;
  const elements: Primitive[] = [];

  for (let index = 0; index < count; index++) {
    const column = index % columns;
    const rowIndex = Math.floor(index / columns);
    const occupied = Math.min(columns, count - rowIndex * columns);
    const x = (column + (columns - occupied) / 2) * (1 + gap);
    const y = rowIndex * (1 + gap);
    const portion = Math.min(1, magnitude - index);
    const unit = id + ':unit:' + index;
    if (portion < 1) {
      elements.push({
        id: unit + ':outline',
        kind: 'rect',
        x,
        y,
        width: 1,
        height: 1,
        radius: 0.11,
        tone: 'grid',
        strokeTone: stroke,
      });
    }
    elements.push({
      id: unit,
      owner: portion === 1 ? unit : undefined,
      kind: 'rect',
      x,
      y,
      width: portion,
      height: 1,
      radius: 0.11,
      tone: negative && !style.subtractive ? 'region-alt' : tone,
      strokeTone: stroke,
    });
  }
  return { width, height, elements };
}

function unitScale(magnitude: number, limit: number): number {
  if (magnitude <= limit) return 1;
  const power = Math.ceil(Math.log10(magnitude / limit));
  return power > 308 ? magnitude / limit : 10 ** power;
}

function scaleLabel(scale: number): string {
  return '1 block = ' + (scale >= 1e8 ? scale.toExponential() : String(scale));
}

function quantity(
  result: Evaluation,
  id: string,
  aspect: number,
  budget: Budget,
  style: QuantityStyle = {},
  caption?: Layout | false,
): Layout {
  if (result.state !== 'resolved') return caption || text(id + ':empty', '—', 0.72, 'muted');

  const magnitude = Math.abs(result.value);
  if (magnitude === 0 || budget.units <= 0) return caption || valueLabel(id + ':value', result);
  const negative = result.value < 0;
  const scale = unitScale(magnitude, Math.min(unitLimit, budget.units));
  const shown = magnitude / scale;
  budget.units -= Math.ceil(shown);
  const blocks = grid(shown, gridColumns(Math.ceil(shown), aspect), id, negative, style);
  const annotations: Layout[] = [];
  const signed = negative || style.subtractive;
  if (caption) annotations.push(caption);
  else if (caption !== false || signed)
    annotations.push(valueLabel(id + ':value', result, 0.65, signed ? 'negative' : 'ink'));
  if (scale > 1) annotations.push(text(id + ':scale', scaleLabel(scale), 0.48, 'muted', 'ui'));

  return captioned(blocks, annotations, aspect, 0.2);
}

function symbolicTile(expression: Expr, id: string, style: QuantityStyle, power = 0): Layout {
  const dimensional = power === 2 || power === 3;
  const width = dimensional ? 1.22 : 1.42;
  const height = dimensional ? 1.22 : 0.78;
  const tone = style.subtractive ? 'negative' : 'accent';
  const label = math(id + ':label', expression, power >= 2 ? 0.52 : 0.48, 'ink', width * 0.72);
  const x = (width - label.width) / 2;
  const y = (height - label.height) / 2;
  const elements: Primitive[] = [];
  if (power === 3) {
    elements.push({
      id: id + ':depth',
      kind: 'path',
      tone,
      stroke: 1.15,
      points: [
        { x: 0, y: 0 },
        { x: 0.16, y: -0.16 },
        { x: width + 0.16, y: -0.16 },
        { x: width + 0.16, y: height - 0.16 },
        { x: width, y: height },
      ],
    });
  }

  elements.push({
    id,
    owner: id,
    label: format(expression),
    kind: 'rect',
    x: 0,
    y: 0,
    width,
    height,
    radius: 0.1,
    tone: style.subtractive ? 'negative-region' : 'region',
    strokeTone: tone,
  });
  elements.push(...place(label, x, y));
  const tile = { width, height, elements };
  return power === 3
    ? { width: width + 0.16, height: height + 0.16, elements: place(tile, 0, 0.16) }
    : tile;
}

function nodeOp(node: StructureNode): string | undefined {
  return node.expression.kind === 'operation' ? node.expression.op : undefined;
}

function multiply(op?: string): boolean {
  return op === '*' || op === '·';
}

function divide(op?: string): boolean {
  return op === '/' || op === ':';
}

function glyph(op: string): string {
  if (multiply(op)) return '×';
  if (divide(op)) return '÷';
  return operator(op)?.glyph || op;
}

function whole(node: StructureNode | undefined, limit: number): number | undefined {
  const result = node?.result;
  if (
    result?.state === 'resolved' &&
    Number.isInteger(result.value) &&
    result.value >= 1 &&
    result.value <= limit
  ) {
    return result.value;
  }
  return undefined;
}

function leftOperands(node: StructureNode, matches: (op?: string) => boolean): StructureNode[] {
  const terms: StructureNode[] = [];
  let current = node;
  while (matches(nodeOp(current))) {
    const [left, right] = current.children;
    if (!left || !right) break;
    terms.push(right);
    current = left;
  }
  return [current, ...terms.reverse()];
}

function expressionLayout(root: StructureNode, prefix: string, aspect: number, budget: Budget): Layout {
  function matrix(dimensions: number[], key: string, target: number, style: QuantityStyle): Layout {
    const [columns = 1, rows = 1, ...layers] = dimensions;
    function layer(level: number, id: string): Layout {
      if (level === 0) return grid(columns * rows, columns, id + ':grid:', false, style);

      const groups = Array.from({ length: layers[level - 1] ?? 0 }, (_, index) =>
        outline(layer(level - 1, id + ':layer:' + index), id + ':layer-outline:' + index, 'guide', 0.16),
      );
      return wrap(groups, target, 0.27);
    }
    return layer(layers.length, key);
  }

  function draw(
    node: StructureNode,
    target: number,
    depth: number,
    style: QuantityStyle = {},
    scope = prefix,
    caption = true,
  ): Layout {
    const key = scope + ':' + node.identity;
    const op = nodeOp(node);
    const { expression, result } = node;
    const tone = style.subtractive ? 'negative' : 'ink';
    const boundary = style.subtractive ? 'negative' : 'guide';
    const label = () => expressionLabel(key + ':caption', expression, result, tone);

    if (--budget.nodes < 0 || depth >= 7) return quantity(result, key, target, budget, style, label());
    const [firstChild, secondChild] = node.children;
    if (op === 'group' && firstChild) {
      return outline(draw(firstChild, target, depth + 1, style, scope), key + ':parentheses', boundary);
    }

    if (expression.kind === 'symbol') {
      const body =
        result.state === 'unresolved'
          ? symbolicTile(expression, key + ':symbol', style)
          : quantity(result, key, target, budget, style, false);
      const framed = outline(body, key + ':symbol-group', boundary, 0.14, 0);
      return caption && result.state === 'resolved' ? captioned(framed, [label()], target) : framed;
    }

    if (!op || op === 'neg') {
      let annotation: Layout | false = false;
      if (caption && (op === 'neg' || style.subtractive)) {
        const signed =
          style.subtractive && op === 'neg'
            ? operation(key + ':signed', 'group', expression)
            : expression;
        annotation = math(key + ':caption', signed, 0.62, tone);
      }
      if (op === 'neg' && firstChild && result.state !== 'resolved') {
        return row(
          [
            text(key + ':negative', requireOperator('neg').glyph, 0.9, 'negative'),
            draw(firstChild, target, depth + 1, { subtractive: !style.subtractive }, scope),
          ],
          0.25,
        );
      }
      return quantity(result, key, target, budget, style, annotation);
    }

    if (op === '+' || op === '-') {
      const terms = leftOperands(node, (current) => current === op);
      const visible = terms.slice(0, Math.min(12, budget.nodes + 1));
      const operandAspect = clamp(target / Math.sqrt(visible.length), 0.58, 2.3);
      const groups = visible.map((term, index) => {
        const subtractive = style.subtractive || (op === '-' && index > 0);
        const group = draw(term, operandAspect, depth + 1, { ...style, subtractive }, scope);
        return outline(group, scope + ':' + term.identity + ':term', subtractive ? 'negative' : 'guide');
      });
      if (visible.length < terms.length) groups.push(text(key + ':remaining', '…'));
      const marks = groups
        .slice(1)
        .map((_, index) =>
          text(
            key + ':operator:' + (visible[index + 1]?.identity ?? index),
            glyph(op),
            0.9,
            op === '-' ? 'negative' : 'accent',
          ),
        );
      return wrap(groups, target, 0.28, marks);
    }

    if (op === '^' && firstChild && secondChild) {
      const base = firstChild;
      const power = secondChild;
      const exponent = whole(power, 6);
      const dimension = whole(base, unitLimit);
      if (
        exponent &&
        exponent >= 2 &&
        dimension &&
        result.state === 'resolved' &&
        result.value >= 1 &&
        result.value <= Math.min(64, budget.units)
      ) {
        budget.units -= result.value;
        const grid = matrix(Array<number>(exponent).fill(dimension), key, target, style);
        const baseGroup = nodeOp(base) === 'group' ? base.children[0] : base;
        if (exponent === 2 && baseGroup && nodeOp(baseGroup) === '+') {
          const lengths = leftOperands(baseGroup, (op) => op === '+').map((term) =>
            whole(term, dimension),
          );
          if (lengths.every((length) => length !== undefined)) {
            let offset = -gap / 2;
            lengths.slice(0, -1).forEach((length, index) => {
              offset += length * (1 + gap);
              grid.elements.push(
                {
                  id: key + ':base-x:' + index,
                  kind: 'line',
                  x: offset,
                  y: 0,
                  x2: offset,
                  y2: grid.height,
                  tone: boundary,
                  dashed: true,
                },
                {
                  id: key + ':base-y:' + index,
                  kind: 'line',
                  x: 0,
                  y: offset,
                  x2: grid.width,
                  y2: offset,
                  tone: boundary,
                  dashed: true,
                },
              );
            });
          }
        }
        const group = outline(grid, key + ':power-group', boundary, 0.16);
        return caption ? captioned(group, [label()], target) : group;
      }

      if (exponent && exponent >= 2 && result.state === 'unresolved') {
        const shape = symbolicTile(expression, key + ':symbol', style, exponent);
        const grouped = nodeOp(base) === 'group' && exponent <= 3 ? base.children[0] : undefined;
        const body = grouped
          ? stack(
              [draw(grouped, target, depth + 1, style, scope), math(key + ':power-label', expression)],
              0.18,
            )
          : shape;
        return outline(body, key + ':power-group', boundary, 0.16, grouped ? 0.8 : 0);
      }

      return quantity(result, key, target, budget, style, label());
    }

    if (multiply(op)) {
      const factors = leftOperands(node, multiply);
      const [first, second] = factors;
      const count = whole(first, 12);
      const shaped =
        second &&
        (second.expression.kind === 'symbol' || nodeOp(second) === '^' || nodeOp(second) === 'group');
      const copies =
        factors.length === 2 &&
        count &&
        shaped &&
        result.state !== 'undefined' &&
        (result.state !== 'resolved' || Math.abs(result.value) <= budget.units)
          ? count
          : undefined;
      if (second && copies && budget.nodes >= copies) {
        const groups = Array.from({ length: copies }, (_, index) => {
          const copy = key + ':copy:' + index;
          const content = draw(
            second,
            clamp(target / Math.sqrt(copies), 0.68, 2.1),
            depth + 1,
            style,
            copy,
            false,
          );
          const grouped =
            nodeOp(second) === 'group' ||
            (nodeOp(second) === '^' && (whole(second.children[1], 6) ?? 0) >= 2);
          if (grouped) return content;

          return outline(
            content,
            copy + ':outline',
            boundary,
            0.15,
            second.result.state === 'unresolved' ? 0 : 0.8,
          );
        });
        return captioned(wrap(groups, target, 0.26), [label()], target);
      }

      const dimensions = factors.map((factor) => whole(factor, unitLimit));
      const scalarFactors = factors.every((factor) => !nodeOp(factor));
      if (
        scalarFactors &&
        factors.length <= 8 &&
        dimensions.every((dimension) => dimension !== undefined) &&
        result.state === 'resolved' &&
        result.value <= Math.min(unitLimit, budget.units) &&
        result.value >= 1
      ) {
        budget.units -= result.value;
        return captioned(matrix(dimensions, key, target, style), [label()], target);
      }
    }

    if (divide(op) && firstChild && secondChild) {
      const dividend = firstChild;
      const divisor = secondChild;
      const denominator = divisor.result.state === 'resolved' ? Math.abs(divisor.result.value) : 0;
      if (denominator > 0 && result.state === 'resolved') {
        const quotient = Math.abs(result.value);
        const measurement = denominator < 1 && Number.isInteger(quotient) && quotient >= 1;
        const shares = measurement ? quotient : denominator;
        const amount = measurement ? denominator : quotient;
        if (amount > 0 && Number.isInteger(shares) && shares <= Math.min(12, budget.units)) {
          const shareAspect = clamp(target / Math.sqrt(shares), 0.65, 1.9);
          const unit = unitScale(
            amount,
            Math.max(1, Math.floor(Math.min(unitLimit, budget.units) / shares)),
          );
          const shown = amount / unit;
          budget.units -= Math.ceil(shown) * shares;

          const columns = gridColumns(Math.ceil(shown), shareAspect);
          const groups = Array.from({ length: shares }, (_, index) =>
            outline(
              grid(shown, columns, key + ':partition:' + index, result.value < 0, style),
              key + ':share:' + index,
              'negative',
              0.17,
            ),
          );
          const division = row(
            [
              text(key + ':division', glyph(op), 0.7, 'negative'),
              math(key + ':divisor', divisor.expression, 0.58, 'negative'),
              text(key + ':partition-arrow', '→', 0.64, 'muted'),
              valueLabel(key + ':partition-value', result),
            ],
            0.16,
          );
          const captions =
            unit === 1
              ? [division]
              : [division, text(key + ':scale', scaleLabel(unit), 0.48, 'muted', 'ui')];
          const partitions = captioned(wrap(groups, target, 0.28), captions, target);
          if (divide(nodeOp(dividend))) {
            const earlier = draw(dividend, target > 1.6 ? target / 2 : target, depth + 1, style, scope);
            return wrap([earlier, partitions], target, 0.45, [text(key + ':next', '→', 0.9, 'accent')]);
          }
          return partitions;
        }
      }

      return quantity(result, key, target, budget, style, label());
    }

    if (node.children.length === 2 && (multiply(op) || op === '=')) {
      const groups = node.children.map((child) =>
        draw(child, clamp(target / 1.6, 0.65, 2), depth + 1, style, scope),
      );
      return wrap(groups, target, 0.3, [text(key + ':operator', glyph(op), 0.9, 'accent')]);
    }

    return quantity(result, key, target, budget, style, label());
  }

  return draw(root, aspect, 0);
}

function statusMessage(signals: ArithmeticSignal[]): string {
  if (!signals.length) return 'Connect an expression signal';
  const missing = new Set<string>();
  const issues = new Set<string>();
  function inspect(node: StructureNode) {
    if (node.result.state === 'unresolved' && node.result.reason.startsWith('Missing ')) {
      missing.add(node.result.reason.slice(8));
    }
    node.children.forEach(inspect);
  }

  for (const signal of signals) {
    const result = signal.result;
    if (result.state !== 'unresolved' && result.state !== 'undefined') continue;
    if (result.state === 'unresolved' && result.reason.startsWith('Missing ')) {
      missing.add(result.reason.slice(8));
      signal.trees.forEach(inspect);
    } else {
      issues.add(result.reason);
    }
  }
  if (issues.size) return [...issues].join(' · ');
  return missing.size ? 'Awaiting value for ' + [...missing].join(', ') : '';
}

export function arithmeticScene(signals: ArithmeticSignal[], size: Size = arithmeticViewport): Scene {
  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);
  const padding = Math.min(width, height) * 0.04;
  const message = statusMessage(signals);
  const statusHeight = message ? Math.min(18, height * 0.36) : 0;
  const area = { width: width - padding * 2, height: height - padding * 2 - statusHeight };
  const aspect = area.width / area.height;
  const layouts = signals
    .slice(0, 12)
    .map((signal, index) => {
      const id = signal.id ?? 'signal:' + index;
      const target =
        signals.length === 1 ? aspect : clamp(aspect / Math.sqrt(signals.length), 0.65, 2.5);
      const signalsShown = Math.min(12, signals.length);
      const budget = {
        units: Math.min(104, Math.floor(180 / signalsShown)),
        nodes: Math.min(36, Math.floor(100 / signalsShown)),
      };
      if (!signal.structural || !signal.trees.length) {
        if (signal.result.state === 'unresolved' || signal.result.state === 'undefined') return;
        return quantity(signal.result, id, target, budget);
      }

      const diagrams = signal.trees
        .slice(0, 6)
        .map((tree) => expressionLayout(tree, id, target, budget));
      const body = wrap(diagrams, target);
      if (signal.result.state === 'unresolved' || signal.result.state === 'undefined') return body;

      const title = text(id + ':total', 'Result', 0.43, 'muted', 'ui');
      const [titleText] = title.elements;
      if (titleText) titleText.label = evaluationLabel(signal.result);
      const summary = row([title, valueLabel(id + ':total:value', signal.result, 0.55)], 0.18);
      return captioned(body, [summary], target, 0.35);
    })
    .filter((layout) => layout !== undefined);
  if (signals.length > 12)
    layouts.push(text('more-signals', '+' + (signals.length - 12) + ' signals', 0.45, 'muted', 'ui'));
  const elements: Primitive[] = [];
  if (layouts.length) {
    const content = wrap(layouts, aspect, 0.6);
    const hasBlocks = content.elements.some((element) => element.kind === 'rect');
    const scale = Math.min(
      area.width / content.width,
      area.height / content.height,
      hasBlocks ? Infinity : 35,
    );
    const x = (width - content.width * scale) / 2;
    const y = (height - statusHeight - content.height * scale) / 2;
    elements.push(
      ...place(content, x, y, scale).map((element) => {
        if (
          (element.kind === 'path' || element.kind === 'line') &&
          element.id.includes(':notation:') &&
          element.stroke
        ) {
          return { ...element, stroke: Math.max(0.75, Math.min(4, element.stroke * scale)) };
        }
        return element;
      }),
    );
  }

  if (message) {
    const size = Math.min(11, statusHeight * 0.7);
    const limit = Math.max(1, Math.floor(area.width / (size * 0.58)));
    const short =
      message.length > limit ? message.replace(/^Awaiting value for /, 'Awaiting ') : message;
    const status = text('arithmetic-status', compact(short, limit), size, 'muted', 'ui');
    const [statusText] = status.elements;
    if (statusText && (short !== message || short.length > limit)) statusText.label = message;
    const y = layouts.length ? height - padding - status.height : (height - status.height) / 2;
    elements.push(...place(status, (width - status.width) / 2, y));
  }
  return { width, height, elements };
}

export function planArithmeticTransition(before: Scene, after: Scene, easing?: Easing): AnimationPlan {
  const beforeIds = new Set(before.elements.map((element) => element.id));
  const afterIds = new Set(after.elements.map((element) => element.id));
  const summaries = (scene: Scene) =>
    scene.elements
      .flatMap((element) =>
        element.kind === 'text' && element.id.endsWith(':total') ? [element.id, element.label] : [],
      )
      .join('|');
  const equivalent = summaries(before) && summaries(before) === summaries(after);
  const blocks = (scene: Scene, ids: Set<string>) =>
    scene.elements.filter(
      (element): element is Extract<Primitive, { kind: 'rect' }> =>
        element.kind === 'rect' && !!element.owner && !ids.has(element.id),
    );
  const leaving = blocks(before, afterIds);
  const entering = blocks(after, beforeIds);
  const matching = new Map<string, typeof leaving>();
  const blockKey = (element: (typeof leaving)[number]) =>
    JSON.stringify([element.strokeTone, element.label ?? '']);
  for (const element of leaving) {
    if (!equivalent && !element.label) continue;
    const key = blockKey(element);
    const group = matching.get(key) ?? [];
    group.push(element);
    matching.set(key, group);
  }

  const provenance = entering.flatMap((element) => {
    const previous = matching.get(blockKey(element))?.shift();
    return previous ? [{ from: previous.id, to: element.id }] : [];
  });

  return planAnimation(before, after, provenance, easing);
}

const layouts = new Map<string, Scene>();
const transitions = new WeakMap<Scene, WeakMap<Scene, ReturnType<typeof planArithmeticTransition>>>();

function sceneAt(signals: ArithmeticSignal[], size = arithmeticViewport): Scene {
  const describeValue = (result: Evaluation): [string, number | null] => [
    evaluationLabel(result),
    result.state === 'resolved' ? result.value : null,
  ];
  type TreeSignature = [string, string, ReturnType<typeof describeValue>, TreeSignature[]];
  const describeTree = (node: StructureNode): TreeSignature => [
    node.identity,
    node.expression.kind === 'operation' ? node.expression.op : node.expression.value,
    describeValue(node.result),
    node.children.map(describeTree),
  ];
  const key = JSON.stringify([
    size.width,
    size.height,
    signals.map((signal) => [
      signal.id,
      signal.structural,
      describeValue(signal.result),
      signal.trees.map(describeTree),
    ]),
  ]);
  const existing = layouts.get(key);
  if (existing) {
    layouts.delete(key);
    layouts.set(key, existing);
    return existing;
  }

  const scene = arithmeticScene(signals, size);
  const oldest = layouts.keys().next();
  if (layouts.size >= 32 && !oldest.done) layouts.delete(oldest.value);
  layouts.set(key, scene);
  return scene;
}

export function arithmeticFrameScene(frame: ArithmeticFrame, size?: Size): Scene {
  const before = sceneAt(frame.signals, size);
  if (!frame.transition) return before;

  const after = sceneAt(frame.transition.to, size);
  let targets = transitions.get(before);
  if (!targets) {
    targets = new WeakMap<Scene, AnimationPlan>();
    transitions.set(before, targets);
  }

  let plan = targets.get(after);
  if (!plan || plan.easing !== frame.transition.easing) {
    plan = planArithmeticTransition(before, after, frame.transition.easing);
    targets.set(after, plan);
  }
  return animationFrame(plan, frame.transition.progress);
}
