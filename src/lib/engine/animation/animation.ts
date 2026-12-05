import type { Correspondence, Transformation } from '../transformations/transform';
import type { Point, Primitive, Scene } from '../scene/model';

export type Easing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

export interface SceneTrack {
  from?: Primitive;
  to?: Primitive;
  key: string;
  duplicate?: boolean;
}

export interface AnimationPlan {
  before: Scene;
  after: Scene;
  tracks: SceneTrack[];
  easing: Easing;
}

export function ease(time: number, easing: Easing): number {
  const t = Math.max(0, Math.min(1, time));
  if (easing === 'ease-in') return t * t;
  if (easing === 'ease-out') return 1 - (1 - t) ** 2;
  if (easing === 'ease-in-out') return t * t * (3 - 2 * t);
  return t;
}

function anchor(primitive: Primitive): Point {
  if (primitive.kind === 'path') return primitive.points.find(point => point !== null) ?? { x: 0, y: 0 };
  return { x: primitive.x, y: primitive.y };
}

export function planAnimation(before: Scene, after: Scene, provenance: Correspondence[] = [], easing: Easing = 'ease-in-out'): AnimationPlan {
  const origins = new Map(before.elements.map(element => [element.id, element]));
  const relationships = new Map<string, string>();
  for (const { from, to } of provenance) {
    if (!relationships.has(to) || from === to) relationships.set(to, from);
  }
  const claimed = new Set<string>();
  const tracks: SceneTrack[] = [];

  for (const to of after.elements) {
    const originOwner = to.owner && relationships.get(to.owner);
    const originId = originOwner && to.owner ? originOwner + to.id.slice(to.owner.length) : to.id;
    const from = origins.get(originId);
    if (from?.kind === to.kind && (from.kind !== 'text' || to.kind !== 'text' || from.text === to.text)) {
      tracks.push({ from, to, key: to.id, duplicate: claimed.has(from.id) });
      claimed.add(from.id);
    } else {
      tracks.push({ to, key: to.id });
    }
  }

  for (const from of before.elements) {
    if (claimed.has(from.id)) continue;
    const related = provenance.find(item => item.from === from.owner);
    const destination = related && after.elements.find(item => item.owner === related.to);
    const exit = destination ?? after.elements.find(item => item.kind === from.kind && item.id === from.id);
    tracks.push({ from, key: `exit-${from.id}`, to: exit ? { ...exit, opacity: 0 } : undefined });
  }

  return { before, after, tracks, easing };
}

export function planMathematicalAnimation(
  before: Scene, after: Scene, change: Transformation & { rule: string },
): AnimationPlan {
  const beforeOwners = new Set<string>();
  const afterOwners = new Set<string>();
  const shifted = change.rule.startsWith('shift-') || change.rule.startsWith('compensate-')
    || change.rule.startsWith('defer-') || change.rule === 'consume-shift'
    || change.rule === 'translate-percent' || change.rule === 'normalize'
    || change.before.kind === 'operation' && ['<<', '>>'].includes(change.before.op);

  if (shifted) {
    for (const pair of change.provenance) {
      const source = before.elements.find(element => element.owner === pair.from && element.kind === 'text');
      const destination = after.elements.find(element => element.owner === pair.to && element.kind === 'text');
      if (source?.kind !== 'text' || destination?.kind !== 'text' || source.text === destination.text
        || !/^\d+(?:\.\d+)?$/.test(source.text) || !/^\d+(?:\.\d+)?$/.test(destination.text)) continue;
      beforeOwners.add(pair.from);
      afterOwners.add(pair.to);
    }
  }

  function digits(scene: Scene, owners: ReadonlySet<string>): Scene {
    return {
      ...scene,
      elements: scene.elements.flatMap((element): Primitive[] => {
        if (element.kind !== 'text' || !element.owner || !owners.has(element.owner)) return [element];
        const seen = new Map<string, number>();
        const width = element.hit?.width ?? element.size * 0.57 * element.text.length;
        return [...element.text].map((character, index) => {
          const occurrence = (seen.get(character) ?? 0) + 1;
          seen.set(character, occurrence);
          return {
            ...element,
            id: element.owner + ':digit:' + character + ':' + occurrence,
            text: character,
            x: element.x + width * index / element.text.length,
            hit: undefined,
          };
        });
      }),
    };
  }

  const plan = planAnimation(digits(before, beforeOwners), digits(after, afterOwners), change.provenance);
  return { ...plan, before, after };
}

function trackFrame(track: SceneTrack, time: number): Primitive {
  const { from, to, key } = track;
  const lerp = (a: number, b: number) => a + (b - a) * time;
  if (!from && to) return { ...to, id: key, opacity: (to.opacity ?? 1) * time };
  if (from && !to) return { ...from, id: key, opacity: (from.opacity ?? 1) * (1 - time) };
  if (!from || !to) throw new Error('Animation track is empty');

  const start = anchor(from);
  const finish = anchor(to);
  const position = { x: lerp(start.x, finish.x), y: lerp(start.y, finish.y) };
  const opacity = lerp(track.duplicate ? 0 : from.opacity ?? 1, to.opacity ?? 1);
  const base = { id: key, opacity };

  if (from.kind === 'path' && to.kind === 'path') {
    const points = to.points.map((point, index) => {
      const previous = from.points[index];
      if (point && previous) return { x: lerp(previous.x, point.x), y: lerp(previous.y, point.y) };
      return time < 0.5 ? previous ?? null : point;
    });
    return { ...to, ...base, points };
  }
  if (from.kind === 'pending-shift' && to.kind === 'pending-shift') {
    return {
      ...to, ...base, ...position,
      width: lerp(from.width, to.width),
      height: lerp(from.height, to.height),
      count: time < 0.5 ? from.count : to.count,
    };
  }

  if (from.kind === 'rect' && to.kind === 'rect') {
    return { ...to, ...base, ...position, width: lerp(from.width, to.width), height: lerp(from.height, to.height) };
  }
  if (from.kind === 'circle' && to.kind === 'circle') {
    return { ...to, ...base, ...position, radius: lerp(from.radius, to.radius) };
  }
  if (from.kind === 'line' && to.kind === 'line') {
    return { ...to, ...base, ...position, x2: lerp(from.x2, to.x2), y2: lerp(from.y2, to.y2) };
  }
  if (from.kind === 'text') {
    const size = to.kind === 'text' ? lerp(from.size, to.size) : from.size;
    return { ...from, ...base, ...position, size, tone: to.tone };
  }

  return { ...from, ...base, ...position };
}

export function animationFrame(plan: AnimationPlan, progress: number): Scene {
  if (progress <= 0) return plan.before;
  if (progress >= 1) return plan.after;
  const time = ease(progress, plan.easing);
  return {
    width: plan.before.width + (plan.after.width - plan.before.width) * time,
    height: plan.before.height + (plan.after.height - plan.before.height) * time,
    elements: plan.tracks.map(track => trackFrame(track, time)),
  };
}
