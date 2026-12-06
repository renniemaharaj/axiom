import { evaluationLabel, evaluateValue, type EvaluationScope } from '../mathematics/evaluation';
import { parse, type Expr } from '../mathematics/expression';
import { Rational, zero } from '../mathematics/rational';
import { rationalTree } from '../mathematics/structure';
import { required } from '../../invariant';
import { geometryTrees } from './definitions';
import type { CompositePart } from './state';

export interface Boundary {
  x: Rational;
  y: Rational;
  endX: Rational;
  endY: Rational;
  external: boolean;
}

export interface Region {
  mode: CompositePart['mode'];
  left: Rational;
  right: Rational;
  top: Rational;
  bottom: Rational;
}

const compare = (a: Rational, b: Rational) => a.compare(b);
const ordered = (values: Rational[]) =>
  [...new Map(values.map((value) => [value.toString(), value])).values()].sort(compare);

function traceBoundaries(edges: Boundary[]): Boundary[] {
  const ordered: Boundary[] = [];
  const starts = new Map<string, Boundary[]>();
  const key = (x: Rational, y: Rational, external: boolean) =>
    x.toString() + ' ' + y.toString() + ' ' + external;
  for (const edge of edges) {
    const id = key(edge.x, edge.y, edge.external);
    const atStart = starts.get(id) ?? [];
    atStart.push(edge);
    starts.set(id, atStart);
  }

  const seen = new Set<Boundary>();
  for (const first of edges) {
    if (seen.has(first)) continue;
    const loop: Boundary[] = [];
    let current: Boundary | undefined = first;
    let segment: Boundary | undefined;
    while (current) {
      seen.add(current);
      if (
        segment &&
        (segment.x.subtract(segment.endX).n === 0n) === (current.x.subtract(current.endX).n === 0n)
      ) {
        segment = { ...segment, endX: current.endX, endY: current.endY };
      } else {
        if (segment) loop.push(segment);
        segment = current;
      }
      current = starts
        .get(key(current.endX, current.endY, current.external))
        ?.find((edge) => !seen.has(edge));
    }
    const start = loop[0];
    if (
      segment &&
      start &&
      key(segment.endX, segment.endY, segment.external) === key(start.x, start.y, start.external) &&
      (segment.x.subtract(segment.endX).n === 0n) === (start.x.subtract(start.endX).n === 0n)
    ) {
      loop[0] = { ...start, x: segment.x, y: segment.y };
    } else if (segment) loop.push(segment);
    ordered.push(...loop);
  }
  return ordered;
}

export function partitionComposite(
  parts: CompositePart[],
  scope: EvaluationScope,
  next: () => string,
): {
  area: Expr;
  perimeter: Expr;
  holes: Expr;
  regions: Region[];
  cells: Region[];
  edges: Boundary[];
} {
  if (!parts.length || parts.length > 24)
    throw new RangeError('Supply between 1 and 24 rectangular regions.');

  const read = (text: string) => {
    const value = evaluateValue(parse(text), scope);
    if (value.state !== 'resolved' || !value.exact || (value.unit && value.unit !== '1')) {
      throw new RangeError(
        'Regions require exact coordinates and dimensions. ' + evaluationLabel(value),
      );
    }
    return value.exact;
  };
  const regions = parts.map((part): Region => {
    const left = read(part.x);
    const top = read(part.y);
    const width = read(part.width);
    const height = part.shape === 'square' ? width : read(part.height);
    if (width.n <= 0n || height.n <= 0n) throw new RangeError('Region dimensions must be positive.');
    return { mode: part.mode, left, top, right: left.add(width), bottom: top.add(height) };
  });

  const xs = ordered(regions.flatMap((region) => [region.left, region.right]));
  const ys = ordered(regions.flatMap((region) => [region.top, region.bottom]));
  const columns = xs.length - 1;
  const rows = ys.length - 1;
  const index = (x: number, y: number) => y * columns + x;
  const filled = new Set<number>();
  const trees = geometryTrees(next);
  const value = (magnitude: Rational) => rationalTree(magnitude, next);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const left = required(xs[x], 'Missing horizontal coordinate');
      const right = required(xs[x + 1], 'Missing horizontal coordinate');
      const top = required(ys[y], 'Missing vertical coordinate');
      const bottom = required(ys[y + 1], 'Missing vertical coordinate');
      const covering = regions.filter(
        (region) =>
          compare(region.left, left) <= 0 &&
          compare(region.right, right) >= 0 &&
          compare(region.top, top) <= 0 &&
          compare(region.bottom, bottom) >= 0,
      );
      const material = covering.some((region) => region.mode === 'add');
      const removed = covering.some((region) => region.mode === 'subtract');
      if (removed && !material) throw new RangeError('A cutout extends beyond the additive regions.');
      if (!material || removed) continue;

      filled.add(index(x, y));
    }
  }
  if (!filled.size) throw new RangeError('The composite has no remaining area.');

  const cells: Region[] = [];
  let active = new Map<string, Region>();
  for (let y = 0; y < rows; y++) {
    const runs = new Map<string, Region>();
    let start: number | undefined;
    for (let x = 0; x <= columns; x++) {
      if (x < columns && filled.has(index(x, y))) {
        start ??= x;
        continue;
      }
      if (start === undefined) continue;

      const key = start + ':' + x;
      const previous = active.get(key);
      const bottom = required(ys[y + 1], 'Missing vertical coordinate');
      if (previous) {
        runs.set(key, { ...previous, bottom });
      } else {
        runs.set(key, {
          mode: 'add',
          left: required(xs[start], 'Missing horizontal coordinate'),
          right: required(xs[x], 'Missing horizontal coordinate'),
          top: required(ys[y], 'Missing vertical coordinate'),
          bottom,
        });
      }
      active.delete(key);
      start = undefined;
    }
    cells.push(...active.values());
    active = runs;
  }
  cells.push(...active.values());

  const directions: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const inside = (x: number, y: number) => x >= 0 && x < columns && y >= 0 && y < rows;
  const exterior = new Set<number>();
  const frontier: [number, number][] = [];

  function visit(x: number, y: number) {
    if (!inside(x, y)) return;
    const id = index(x, y);
    if (filled.has(id) || exterior.has(id)) return;
    exterior.add(id);
    frontier.push([x, y]);
  }

  for (let x = 0; x < columns; x++) {
    visit(x, 0);
    visit(x, rows - 1);
  }
  for (let y = 0; y < rows; y++) {
    visit(0, y);
    visit(columns - 1, y);
  }
  while (frontier.length) {
    const [x, y] = required(frontier.pop(), 'Missing region cell');
    for (const [dx, dy] of directions) visit(x + dx, y + dy);
  }

  const edges: Boundary[] = [];
  let boundary = zero;
  let holes = zero;
  for (const id of filled) {
    const x = id % columns;
    const y = Math.floor(id / columns);
    const left = required(xs[x], 'Missing coordinate');
    const top = required(ys[y], 'Missing coordinate');
    const right = required(xs[x + 1], 'Missing coordinate');
    const bottom = required(ys[y + 1], 'Missing coordinate');
    for (const [dx, dy] of directions) {
      const neighbor = index(x + dx, y + dy);
      if (inside(x + dx, y + dy) && filled.has(neighbor)) continue;
      const length = dx ? bottom.subtract(top) : right.subtract(left);
      const external = !inside(x + dx, y + dy) || exterior.has(neighbor);
      if (dx < 0) edges.push({ x: left, y: bottom, endX: left, endY: top, external });
      if (dx > 0) edges.push({ x: right, y: top, endX: right, endY: bottom, external });
      if (dy < 0) edges.push({ x: left, y: top, endX: right, endY: top, external });
      if (dy > 0) edges.push({ x: right, y: bottom, endX: left, endY: bottom, external });
      if (external) boundary = boundary.add(length);
      else holes = holes.add(length);
    }
  }

  const areas = cells.map((cell) =>
    trees.rectangle(value(cell.right.subtract(cell.left)), value(cell.bottom.subtract(cell.top))),
  );
  // Keep the written decomposition balanced for the evaluator and notation engine.
  function sum(start: number, end: number): Expr {
    if (end - start === 1) return required(areas[start], 'Missing region area');
    const middle = Math.floor((start + end) / 2);
    return trees.sum(sum(start, middle), sum(middle, end));
  }

  return {
    area: sum(0, areas.length),
    perimeter: value(boundary),
    holes: value(holes),
    regions,
    cells,
    edges: traceBoundaries(edges),
  };
}
