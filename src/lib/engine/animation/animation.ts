import type { Correspondence, Transformation } from '../transformations/transform';
import { indexExpression, product } from '../mathematics/structure';
import { format, ungroup, walk, type Expr } from '../mathematics/expression';
import type { Point, Primitive, Scene } from '../scene/model';

export type Easing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

export interface SceneTrack {
  from?: Primitive;
  to?: Primitive;
  key: string;
  duplicate?: boolean;
  highlight?: boolean;
  phase?: 'leave' | 'arrive' | undefined;
}

export interface AnimationPlan {
  before: Scene;
  after: Scene;
  tracks: SceneTrack[];
  easing: Easing;
  centered?: boolean;
  annotation?: {
    title: string;
    action?: string;
    text: string;
    targets: { x: number; y: number; width: number; height: number }[];
  };
}

export function ease(time: number, easing: Easing): number {
  const t = Math.max(0, Math.min(1, time));
  if (easing === 'ease-in') return t * t;
  if (easing === 'ease-out') return 1 - (1 - t) ** 2;
  if (easing === 'ease-in-out') return t * t * (3 - 2 * t);
  return t;
}

function anchor(primitive: Primitive): Point {
  if (primitive.kind === 'path')
    return primitive.points.find((point) => point !== null) ?? { x: 0, y: 0 };
  return { x: primitive.x, y: primitive.y };
}

function translateTo(element: Primitive, point: Point): Primitive {
  const origin = anchor(element);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  if (element.kind === 'path') {
    return {
      ...element,
      points: element.points.map((point) => point && { x: point.x + dx, y: point.y + dy }),
    };
  }
  if (element.kind === 'line') return { ...element, ...point, x2: element.x2 + dx, y2: element.y2 + dy };
  return { ...element, ...point };
}

export function planAnimation(
  before: Scene,
  after: Scene,
  provenance: Correspondence[] = [],
  easing: Easing = 'ease-in-out',
): AnimationPlan {
  const origins = new Map(before.elements.map((element) => [element.id, element]));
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
    if (
      from?.kind === to.kind &&
      (from.kind !== 'text' || to.kind !== 'text' || from.text === to.text)
    ) {
      tracks.push({ from, to, key: to.id, duplicate: claimed.has(from.id) });
      claimed.add(from.id);
    } else if (from && originOwner) {
      tracks.push({ from, to, key: to.id, duplicate: claimed.has(from.id) });
      claimed.add(from.id);
    } else {
      tracks.push({ to, key: to.id });
    }
  }

  for (const from of before.elements) {
    if (claimed.has(from.id)) continue;
    const related = provenance.find((item) => item.from === from.owner);
    const destination = related && after.elements.find((item) => item.owner === related.to);
    const exit =
      destination ?? after.elements.find((item) => item.kind === from.kind && item.id === from.id);
    const digit = from.id.includes(':digit:');
    const key = `exit-${from.id}`;
    if (!exit || digit || from.kind === 'pending-shift') {
      tracks.push({ from, key, phase: digit ? 'leave' : undefined });
    } else {
      // Outgoing glyphs can move toward a result while still showing their own contents.
      tracks.push({ from, key, to: { ...translateTo(from, anchor(exit)), opacity: 0 } });
    }
  }

  return { before, after, tracks, easing };
}

function shiftScene(scene: Scene, width: number, height: number): Scene {
  const dx = (width - scene.width) / 2;
  const dy = (height - scene.height) / 2;
  return {
    ...scene,
    width,
    height,
    elements: scene.elements.map((element) => {
      const point = anchor(element);
      return translateTo(element, { x: point.x + dx, y: point.y + dy });
    }),
  };
}

function notationStage(before: Scene, after: Scene) {
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  return [shiftScene(before, width, height), shiftScene(after, width, height)] as const;
}

export function planNotationAnimation(before: Scene, after: Scene): AnimationPlan {
  const [start, end] = notationStage(before, after);
  return { ...planAnimation(start, end), before, after, centered: true };
}

type ExplainedChange = Transformation & {
  rule?: string;
  request?: { source: string; target?: string | undefined } | undefined;
  affected?: { before: string[]; after: string[] } | undefined;
};

const displayMath = (expression: Expr) => format(expression).replaceAll('*', ' × ').replaceAll('-', '−');

interface AnimationDescription {
  title: string;
  clip: string;
  text: string;
  action?: string;
  focus?: Expr[];
}

export function describeAnimationChange(change: ExplainedChange): AnimationDescription {
  const sourceId = change.request?.source ?? change.affected?.before[0];
  const before = indexExpression(change.before);
  const after = indexExpression(change.after);
  const source = sourceId ? before.get(sourceId)?.node : undefined;
  const result = sourceId ? after.get(sourceId)?.node : undefined;
  if (change.rule === 'execute' && source?.kind === 'operation' && product(source) && result) {
    const factors = source.args.map(displayMath);
    const expression = factors.join(' × ');
    return {
      title: 'Multiply these two factors',
      clip: 'Multiply ' + expression,
      action: expression + ' = ' + displayMath(result),
      text: 'Multiply ' + factors.join(' by ') + '. The product is ' + displayMath(result) + '.',
      focus: source.args,
    };
  }
  if (change.rule === 'normalize' && source && result && change.request?.target) {
    const target = before.get(change.request.target)?.node;
    const successor = after.get(change.request.target)?.node;
    if (target && successor) {
      return {
        title: 'Balance the factors',
        clip: change.label,
        action:
          [source, target].map(displayMath).join(' × ') +
          ' → ' +
          [result, successor].map(displayMath).join(' × '),
        text: change.verdict.reason,
        focus: [source, target],
      };
    }
  }

  return { title: change.label, clip: change.label, text: change.verdict.reason };
}

export function planMathematicalAnimation(
  before: Scene,
  after: Scene,
  change: Transformation & {
    rule: string;
    request?: { source: string } | undefined;
    affected?: { before: string[]; after: string[] } | undefined;
  },
  easing: Easing = 'ease-in-out',
  explanations = true,
): AnimationPlan {
  const beforeOwners = new Set<string>();
  const afterOwners = new Set<string>();
  const beforeIndex = indexExpression(change.before);
  const afterIndex = indexExpression(change.after);
  const sourceId = change.request?.source ?? change.affected?.before[0];
  const selected = sourceId ? beforeIndex.get(sourceId)?.node : undefined;
  const shiftExecution =
    change.rule === 'execute' && selected?.kind === 'operation' && ['<<', '>>'].includes(selected.op);
  const shifted =
    change.rule.startsWith('shift-') ||
    change.rule.startsWith('compensate-') ||
    change.rule.startsWith('defer-') ||
    change.rule === 'consume-shift' ||
    change.rule === 'translate-percent' ||
    change.rule === 'normalize' ||
    shiftExecution;

  if (shifted) {
    for (const pair of change.provenance) {
      const source = before.elements.find(
        (element) => element.owner === pair.from && element.kind === 'text',
      );
      const destination = after.elements.find(
        (element) => element.owner === pair.to && element.kind === 'text',
      );
      if (
        source?.kind !== 'text' ||
        destination?.kind !== 'text' ||
        source.text === destination.text ||
        !/^\d+(?:\.\d+)?$/.test(source.text) ||
        !/^\d+(?:\.\d+)?$/.test(destination.text)
      )
        continue;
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
            x: element.x + (width * index) / element.text.length,
            hit: undefined,
          };
        });
      }),
    };
  }

  const [start, end] = notationStage(before, after);
  let fromScene = digits(start, beforeOwners);
  let toScene = digits(end, afterOwners);
  const result = sourceId ? afterIndex.get(sourceId)?.node : undefined;
  const evaluationTracks: SceneTrack[] = [];
  if (change.rule === 'execute' && !shiftExecution && selected && result) {
    const operands = new Set(walk(selected).map((node) => node.id));
    const resultOwners = new Set(walk(result).map((node) => node.id));
    const inRegion = (element: Primitive, owners: Set<string>) =>
      !!element.owner && owners.has(element.owner);
    const departing = fromScene.elements.filter((element) => inRegion(element, operands));
    const arriving = toScene.elements.filter((element) => inRegion(element, resultOwners));
    const unchanged =
      result.kind === 'number' && selected.kind === 'operation'
        ? selected.args
            .map(ungroup)
            .find((operand) => operand.kind === 'number' && operand.value === result.value)
        : undefined;
    const survivor =
      unchanged &&
      departing.find((element) => element.owner === unchanged.id && element.kind === 'text');
    const destination =
      survivor && arriving.length === 1 && arriving[0]?.kind === 'text' ? arriving[0] : undefined;
    if (survivor && destination)
      evaluationTracks.push({ from: survivor, to: destination, key: destination.id });

    for (const from of departing) {
      if (from === survivor && destination) continue;
      evaluationTracks.push({ from, key: 'evaluate-' + from.id, phase: 'leave' });
    }
    for (const to of arriving) {
      if (to === destination) continue;
      evaluationTracks.push({ to, key: to.id, phase: 'arrive' });
    }
    fromScene = {
      ...fromScene,
      elements: fromScene.elements.filter((element) => !inRegion(element, operands)),
    };
    toScene = {
      ...toScene,
      elements: toScene.elements.filter((element) => !inRegion(element, resultOwners)),
    };
  }
  const plan = planAnimation(fromScene, toScene, change.provenance, easing);
  plan.tracks.push(...evaluationTracks);
  const affected = new Set(
    (change.affected?.before ?? []).flatMap((id) => {
      const node = beforeIndex.get(id)?.node;
      return node ? walk(node).map((part) => part.id) : [id];
    }),
  );
  const cancellation = change.verdict.reason === 'Opposite terms cancel.';
  const exits = plan.tracks.flatMap((track) => {
    const from = track.from;
    return from?.owner && affected.has(from.owner) && !track.to ? [{ track, from }] : [];
  });
  if (cancellation && exits.length) {
    const points = exits.map(({ from }) => anchor(from));
    const middle = points.reduce(
      (sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }),
      { x: 0, y: 0 },
    );
    for (const { track, from } of exits) track.to = { ...translateTo(from, middle), opacity: 0 };
  }
  for (const track of plan.tracks) {
    if (track.from?.owner && affected.has(track.from.owner)) track.highlight = true;
  }
  if (explanations) {
    const description = describeAnimationChange(change);
    const targets =
      description.focus?.flatMap((node) => {
        const ids = new Set(walk(node).map((part) => part.id));
        const glyphs = start.elements.filter(
          (element) => element.kind === 'text' && element.owner && ids.has(element.owner),
        );
        const boxes = glyphs.flatMap((glyph) =>
          glyph.kind === 'text' && glyph.hit
            ? [
                {
                  x: glyph.x - 2,
                  y: glyph.y - glyph.size * 0.76,
                  width: glyph.hit.width + 4,
                  height: glyph.size,
                },
              ]
            : [],
        );
        if (!boxes.length) return [];
        const x = Math.min(...boxes.map((box) => box.x));
        const y = Math.min(...boxes.map((box) => box.y));
        const right = Math.max(...boxes.map((box) => box.x + box.width));
        const bottom = Math.max(...boxes.map((box) => box.y + box.height));
        return [{ x, y, width: right - x, height: bottom - y }];
      }) ?? [];
    if (
      targets.length ||
      before.elements.some((element) => element.owner && affected.has(element.owner))
    ) {
      plan.annotation = { ...description, targets };
    }
  }
  return { ...plan, before, after, centered: true };
}

function trackFrame(track: SceneTrack, time: number): Primitive {
  const { from, to, key } = track;
  const lerp = (a: number, b: number) => a + (b - a) * time;
  if (!from && to)
    return {
      ...to,
      id: key,
      opacity: (to.opacity ?? 1) * (track.phase === 'arrive' ? Math.max(0, (time - 0.5) * 2) : time),
    };
  if (from && !to)
    return {
      ...from,
      id: key,
      opacity: (from.opacity ?? 1) * (track.phase === 'leave' ? Math.max(0, 1 - time * 2) : 1 - time),
    };
  if (!from || !to) throw new Error('Animation track is empty');

  const start = anchor(from);
  const finish = anchor(to);
  const position = { x: lerp(start.x, finish.x), y: lerp(start.y, finish.y) };
  const opacity = lerp(track.duplicate ? 0 : (from.opacity ?? 1), to.opacity ?? 1);
  const base = { id: key, opacity };

  if (from.kind === 'path' && to.kind === 'path') {
    const points = to.points.map((point, index) => {
      const previous = from.points[index];
      if (point && previous) return { x: lerp(previous.x, point.x), y: lerp(previous.y, point.y) };
      return time < 0.5 ? (previous ?? null) : point;
    });
    return { ...to, ...base, points };
  }
  if (from.kind === 'pending-shift' && to.kind === 'pending-shift') {
    return {
      ...to,
      ...base,
      ...position,
      width: lerp(from.width, to.width),
      height: lerp(from.height, to.height),
      count: time < 0.5 ? from.count : to.count,
    };
  }

  if (from.kind === 'rect' && to.kind === 'rect') {
    return {
      ...to,
      ...base,
      ...position,
      width: lerp(from.width, to.width),
      height: lerp(from.height, to.height),
    };
  }
  if (from.kind === 'circle' && to.kind === 'circle') {
    return { ...to, ...base, ...position, radius: lerp(from.radius, to.radius) };
  }
  if (from.kind === 'line' && to.kind === 'line') {
    return { ...to, ...base, ...position, x2: lerp(from.x2, to.x2), y2: lerp(from.y2, to.y2) };
  }
  if (from.kind !== to.kind || (from.kind === 'text' && to.kind === 'text' && from.text !== to.text)) {
    const shape = time < 0.5 ? from : to;
    return { ...shape, ...base, ...position };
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
  const elements = plan.tracks.map((track) => {
    const element = trackFrame(track, time);
    return track.highlight ? { ...element, tone: 'accent' as const } : element;
  });
  const stage: Scene = {
    width: Math.max(plan.before.width, plan.after.width),
    height: Math.max(plan.before.height, plan.after.height),
    elements,
  };
  if (plan.annotation) {
    const { targets, text, title, action } = plan.annotation;
    const boxes = targets.slice().sort((first, second) => first.x - second.x);
    const [left, right] = boxes;
    if (progress < 0.5 && boxes.length === 2 && left && right) {
      const emphasis = Math.min(1, (0.5 - progress) * 8);
      for (const [index, box] of boxes.entries()) {
        elements.unshift({
          ...box,
          id: 'rule-highlight-' + index,
          kind: 'rect',
          tone: 'region',
          strokeTone: 'accent',
          radius: 5,
          opacity: emphasis,
        });
      }
      const first = { x: left.x + left.width / 2, y: left.y - 2 };
      const second = { x: right.x + right.width / 2, y: right.y - 2 };
      const height = Math.min(31, Math.max(15, Math.abs(second.x - first.x) * 0.38));
      const arch = Array.from({ length: 21 }, (_, index) => {
        const t = index / 20;
        return {
          x: first.x + (second.x - first.x) * t,
          y: first.y + (second.y - first.y) * t - Math.sin(Math.PI * t) * height,
        };
      });
      elements.push({
        id: 'rule-arrow',
        kind: 'path',
        tone: 'accent',
        stroke: 2.3,
        opacity: emphasis,
        points: [
          ...arch,
          null,
          { x: first.x - 4, y: first.y - 7 },
          first,
          { x: first.x + 8, y: first.y - 5 },
          null,
          { x: second.x - 8, y: second.y - 5 },
          second,
          { x: second.x + 4, y: second.y - 7 },
        ],
      });
    }
    stage.explanation = text;
    stage.callout = { title, action };
  }
  if (!plan.centered) return stage;

  const width = plan.before.width + (plan.after.width - plan.before.width) * time;
  const height = plan.before.height + (plan.after.height - plan.before.height) * time;
  return shiftScene(stage, width, height);
}
