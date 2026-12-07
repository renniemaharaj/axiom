import type { Point } from '../../../engine/scene/model';

export interface Rect extends Point {
  width: number;
  height: number;
}

export interface HelpPlacementInput {
  key: string;
  owner: Rect;
  width: number;
  height: number;
  columns: boolean;
}

const gap = 16;

function overlap(first: Rect, second: Rect, pad = 0) {
  const width =
    Math.min(first.x + first.width, second.x + second.width + pad) - Math.max(first.x, second.x - pad);
  const height =
    Math.min(first.y + first.height, second.y + second.height + pad) - Math.max(first.y, second.y - pad);
  return Math.max(0, width) * Math.max(0, height);
}

export function center(box: Rect): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function attachment(box: Rect, toward: Point): Point {
  const origin = center(box);
  const x = toward.x - origin.x;
  const y = toward.y - origin.y;
  const ratio = Math.max(Math.abs(x) / (box.width / 2), Math.abs(y) / (box.height / 2));
  return ratio ? { x: origin.x + x / ratio, y: origin.y + y / ratio } : origin;
}

function enclosing(first: Rect, second: Rect): Rect {
  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  return {
    x,
    y,
    width: Math.max(first.x + first.width, second.x + second.width) - x,
    height: Math.max(first.y + first.height, second.y + second.height) - y,
  };
}

export function placeHelp(
  cards: HelpPlacementInput[],
  objects: Rect[],
  previous: ReadonlyMap<string, Rect>,
  viewport: Rect,
): Map<string, Rect> {
  const result = new Map<string, Rect>();
  const occupied = [...objects];
  const bounds = new Map<Rect, Rect>();
  const aspect = viewport.width > 0 && viewport.height > 0 ? viewport.width / viewport.height : 1;
  const heightToFit = (box: Rect) => Math.max(box.height, box.width / aspect);
  const area = cards.reduce((sum, { width, height }) => sum + width * height, 0);
  const searchRadius = Math.max(4, Math.ceil(Math.sqrt(area) / 210));

  function fits(box: Rect) {
    return !occupied.some((other) => overlap(box, other, gap / 2));
  }

  function reserve(key: string, owner: Rect, box: Rect) {
    occupied.push(box);
    bounds.set(owner, enclosing(bounds.get(owner) ?? owner, box));
    result.set(key, { ...box, x: box.x - owner.x, y: box.y - owner.y });
  }

  // Reserve surviving cards before new references can claim their positions.
  for (const { key, owner, width, height, columns } of cards) {
    const before = previous.get(key);
    if (!before) continue;
    if (columns && before.x + width > 0 && before.x < owner.width) continue;

    const box = { x: owner.x + before.x, y: owner.y + before.y, width, height };
    if (fits(box)) reserve(key, owner, box);
  }

  for (const { key, owner, width, height, columns } of cards) {
    if (result.has(key)) continue;

    const origin = center(owner);
    const envelope = bounds.get(owner) ?? owner;
    const candidates: Rect[] = [];
    const add = (x: number, y: number) => candidates.push({ x, y, width, height });

    for (let ring = 0; ring < searchRadius; ring++) {
      if (ring === 0) {
        add(owner.x + owner.width + gap, owner.y);
        add(owner.x - width - gap, owner.y);
        add(owner.x + owner.width + gap, owner.y + owner.height - height);
        add(owner.x - width - gap, owner.y + owner.height - height);
      }
      const xStride = width + gap;
      const yStride = height + gap;
      for (let offset = -ring - 1; offset <= ring + 1; offset++) {
        const y = origin.y - height / 2 + offset * yStride;
        add(owner.x - gap - width - ring * xStride, y);
        add(owner.x + owner.width + gap + ring * xStride, y);

        if (!columns) {
          const x = origin.x - width / 2 + offset * xStride;
          add(x, owner.y - gap - height - ring * yStride);
          add(x, owner.y + owner.height + gap + ring * yStride);
        }
      }
    }

    // If nearby space is crowded, extend beyond the occupied bounds at full size.
    const right = occupied.reduce(
      (edge, box) => Math.max(edge, box.x + box.width),
      owner.x + owner.width,
    );
    const left = occupied.reduce((edge, box) => Math.min(edge, box.x), owner.x);
    add(right + gap, origin.y - height / 2);
    add(left - gap - width, origin.y - height / 2);

    let best: Rect | undefined;
    let bestScore = Infinity;
    for (const candidate of candidates) {
      if (!fits(candidate)) continue;

      const target = center(candidate);
      const anchor = attachment(owner, target);
      const edge = attachment(candidate, origin);
      const distance = Math.hypot(anchor.x - edge.x, anchor.y - edge.y);
      const offscreen = 1 - overlap(candidate, viewport) / (width * height);
      // Favor arrangements that preserve a readable zoom when the space is framed.
      const growth = heightToFit(enclosing(envelope, candidate)) - heightToFit(envelope);
      const score = distance + growth * 1.25 + offscreen * 115;

      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }

    if (best) reserve(key, owner, best);
  }

  return result;
}
