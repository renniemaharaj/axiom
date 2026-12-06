import type { Point, Scene } from '../scene/model';
import type { MeasurementAnnotationLabel } from './dimension-annotations';

export interface AnnotationSize {
  width: number;
  height: number;
}

interface Box extends Point, AnnotationSize {}

interface PlacedAnnotation extends Box {
  id: string;
  leader?: { from: Point; to: Point; via?: Point | undefined } | undefined;
}

const inset = 8;

function overlaps(first: Box, second: Box): boolean {
  return (
    Math.abs(first.x - second.x) * 2 < first.width + second.width + inset &&
    Math.abs(first.y - second.y) * 2 < first.height + second.height + inset
  );
}

function touches(box: Box, from: Point, to: Point): boolean {
  let enter = 0;
  let leave = 1;
  for (const [axis, radius] of [
    ['x', box.width / 2 + 3],
    ['y', box.height / 2 + 3],
  ] as const) {
    const delta = to[axis] - from[axis];
    const low = box[axis] - radius - from[axis];
    const high = box[axis] + radius - from[axis];
    if (!delta) {
      if (low > 0 || high < 0) return false;
      continue;
    }
    enter = Math.max(enter, Math.min(low / delta, high / delta));
    leave = Math.min(leave, Math.max(low / delta, high / delta));
    if (enter > leave) return false;
  }
  return true;
}

function endpoint(anchor: Point, box: Box): Point {
  const x = anchor.x - box.x;
  const y = anchor.y - box.y;
  const ratio = Math.max((Math.abs(x) * 2) / box.width, (Math.abs(y) * 2) / box.height, 1);
  return { x: box.x + x / ratio, y: box.y + y / ratio };
}

function onDimension(from: Point, to: Point, box: Box): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const fraction = ((box.x - from.x) * dx + (box.y - from.y) * dy) / (dx * dx + dy * dy || 1);
  const position = Math.max(0.16, Math.min(0.84, fraction));
  return { x: from.x + dx * position, y: from.y + dy * position };
}

function crosses(from: Point, to: Point, start: Point, end: Point): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ex = end.x - start.x;
  const ey = end.y - start.y;
  const determinant = dx * ey - dy * ex;
  if (Math.abs(determinant) < 0.001) return false;
  const x = start.x - from.x;
  const y = start.y - from.y;
  const along = (x * ey - y * ex) / determinant;
  const other = (x * dy - y * dx) / determinant;
  return along > 0 && along < 1 && other > 0 && other < 1;
}

function leaderRoute(from: Point, to: Point, boxes: Box[]): PlacedAnnotation['leader'] {
  const obstacle = boxes.find((box) => touches(box, from, to));
  if (!obstacle) return { from, to };
  const horizontal = obstacle.width / 2 + 9;
  const vertical = obstacle.height / 2 + 9;
  const corners = [-horizontal, horizontal].flatMap((x) =>
    [-vertical, vertical].map((y) => ({ x: obstacle.x + x, y: obstacle.y + y })),
  );
  const length = (point: Point) =>
    Math.hypot(from.x - point.x, from.y - point.y) + Math.hypot(point.x - to.x, point.y - to.y);
  const via = corners
    .sort((a, b) => length(a) - length(b))
    .find((point) => !boxes.some((box) => touches(box, from, point) || touches(box, point, to)));
  if (via) return { from, via, to };
  return undefined;
}

export function placeFeatureAnnotations(
  scene: Scene,
  labels: MeasurementAnnotationLabel[],
  sizes: ReadonlyMap<string, AnnotationSize>,
): { placed: Map<string, PlacedAnnotation>; overflow: number } {
  const placed = new Map<string, PlacedAnnotation>();
  const fixed = scene.elements.flatMap((element): Box[] =>
    element.kind === 'text' && element.features
      ? [{ x: element.x, y: element.y - 5, width: 18, height: 18 }]
      : [],
  );
  const segments = scene.elements.flatMap((element) => {
    if (element.kind === 'line' && element.features) {
      return [[{ x: element.x, y: element.y }, { x: element.x2, y: element.y2 }, element.id] as const];
    }
    if (element.kind === 'path' && !element.filled && element.features) {
      return element.points.flatMap((point, index) => {
        const next = element.points[index + 1];
        return point && next ? [[point, next, element.id] as const] : [];
      });
    }
    return [];
  });

  const ordered = labels
    .flatMap((label) => {
      const size = sizes.get(label.id);
      return label.anchor && size ? [{ label, size, anchor: label.anchor }] : [];
    })
    .sort((left, right) => {
      const priority = (item: typeof left) =>
        item.label.placement === 'right-angle'
          ? 0
          : item.label.placement === 'dimension' && item.size.height < 48
            ? 1
            : item.label.placement === 'angle'
              ? 2
              : 3;
      return priority(left) - priority(right) || left.anchor.y - right.anchor.y;
    });
  let overflow = 0;
  for (const { label, size, anchor } of ordered) {
    const horizontal = size.width / 2 + inset;
    const vertical = size.height / 2 + inset;
    const candidates = [...(label.positions ?? [label])];
    for (const distance of [6, 19, 34, 52, 74, 100, 135, 175]) {
      for (let index = 0; index < 24; index++) {
        const radians = (index * Math.PI) / 12;
        candidates.push({
          x: anchor.x + Math.cos(radians) * (horizontal + distance),
          y: anchor.y + Math.sin(radians) * (vertical + distance),
        });
      }
    }
    let best: (Box & { leader?: PlacedAnnotation['leader'] }) | undefined;
    let score = Infinity;
    const boxes = [...placed.values()];
    const otherAnchors = ordered.flatMap(({ label: other, anchor: point }) =>
      other.id === label.id || Math.hypot(point.x - anchor.x, point.y - anchor.y) < 10
        ? []
        : [{ ...point, width: 5, height: 5 }],
    );
    const occupied = [...fixed, ...boxes, ...otherAnchors];
    const dimension = segments.find(([, , id]) => id === 'dimension-' + label.key + '-line');
    const preferred =
      (scene.width < 350 && label.placement === 'right-angle'
        ? label.positions?.[2]
        : label.positions?.[0]) ?? label;
    for (const candidate of candidates) {
      const box = {
        ...size,
        x: Math.max(horizontal, Math.min(scene.width - horizontal, candidate.x)),
        y: Math.max(vertical, Math.min(scene.height - vertical, candidate.y)),
      };
      if (occupied.some((other) => overlaps(other, box))) continue;
      if (
        segments.some(
          ([start, end, id]) => id !== 'dimension-' + label.key + '-line' && touches(box, start, end),
        )
      )
        continue;
      const aligned = dimension && Math.hypot(box.x - anchor.x, box.y - anchor.y) > 48;
      const from = aligned ? onDimension(dimension[0], dimension[1], box) : anchor;
      const to = endpoint(from, box);
      const leader = leaderRoute(from, to, boxes);
      if (!leader) continue;
      const length = leader.via
        ? Math.hypot(from.x - leader.via.x, from.y - leader.via.y) +
          Math.hypot(leader.via.x - to.x, leader.via.y - to.y) +
          8
        : Math.hypot(from.x - to.x, from.y - to.y);
      const distance = Math.hypot(preferred.x - box.x, preferred.y - box.y);
      const crossings = boxes.filter(
        ({ leader }) => leader && crosses(from, to, leader.from, leader.to),
      ).length;
      const interruptions = segments.filter(([start, end]) => crosses(from, to, start, end)).length;
      const dx = preferred.x - anchor.x;
      const dy = preferred.y - anchor.y;
      const away = ((box.x - anchor.x) * dx + (box.y - anchor.y) * dy) / (Math.hypot(dx, dy) || 1);
      const vertexLabels = fixed.filter((other) => touches(other, from, to)).length;
      const cost =
        length +
        distance * 0.78 +
        Math.max(0, -away) * 2 +
        crossings * 180 +
        interruptions * 18 +
        vertexLabels * 9;
      if (cost >= score) continue;
      score = cost;
      best = { ...box, leader: length > 3 ? leader : undefined };
    }
    if (!best) {
      const box = {
        ...size,
        x: Math.min(scene.width - horizontal, Math.max(horizontal, anchor.x)),
        y: scene.height + overflow + vertical,
      };
      overflow += size.height + inset;
      best = { ...box, leader: { from: anchor, to: endpoint(anchor, box) } };
    }
    placed.set(label.id, { ...best, id: label.id });
  }

  return { placed, overflow };
}
