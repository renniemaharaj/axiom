import { layoutNotation } from '../engine/layout/notation';
import { format, parse, walk, type Expr } from '../engine/mathematics/expression';
import { animationFrame, ease, planAnimation, planMathematicalAnimation, planNotationAnimation, type Easing } from '../engine/animation/animation';
import { planGraphTransition, spatialBindingExpression, spatialScene, writtenDenominator, type SpatialSpec } from '../engine/spatial/spatial';
import { rewrite, type Transformation, type Verdict } from '../engine/transformations/transform';
import { beginDerivation, branchOutput, mainBranch, pinOutput, projectionAnchor, solutionBranches, stepAt, type Derivation, type DerivationStep } from './derivations';
import { sameProjection } from '../engine/mathematics/semantics';
import type { PlaybackFrame } from './timeline';
import type { Point, Scene } from '../engine/scene/model';

interface Item {
  id: string;
  name: string;
  position: Point;
  group?: string;
}

export interface ExpressionItem extends Item {
  kind: 'expression';
  expressions: Expr[];
  offsets?: Record<string, Point>;
  dimensions?: { width: number; height: number };
  derivation?: Derivation;
  pendingEntry?: boolean;
}

export interface SpatialItem extends Item {
  kind: 'spatial';
  spec: SpatialSpec;
}

export type WorkspaceItem = ExpressionItem | SpatialItem;

export interface Link {
  id: string;
  source: string;
  target: string;
  binding?: boolean;
  sourceHandle?: string;
}

export interface Clip {
  id: string;
  objectId: string;
  line: number;
  start: number;
  duration: number;
  easing: Easing;
  change: Transformation;
  solutionStep?: string;
}

export interface Project {
  version: 1;
  name: string;
  items: WorkspaceItem[];
  links: Link[];
  clips: Clip[];
  transitions?: Record<string, Record<string, { duration: number; easing: Easing }>>;
}

export interface VisualItem {
  item: WorkspaceItem;
  scene: Scene;
  error?: string;
  verdict?: Verdict;
  timeline?: boolean;
  legacyInteractive?: boolean;
  committedTrace?: { before: Expr[]; replacement?: Expr[]; changes: DerivationStep['changes'] };
  mathSelection?: import('./timeline').MathSelection;
  playingBranches?: string[];
  comparisons?: { id: string; name: string; color: string; scene: Scene }[];
}

export const clipEnd = (clip: Clip) => clip.start + clip.duration;
export const projectDuration = (project: Project) => Math.max(0, ...project.clips.map(clipEnd));
export const sourceText = (item: ExpressionItem) => item.expressions.map(line => format(line)).join('\n');

export function demoProject(): Project {
  const quadratic: ExpressionItem = {
    id: 'quadratic', name: 'Quadratic function', kind: 'expression', position: { x: 381, y: 5 },
    expressions: [parse('y=x^2-4x+3', 'quadratic')],
  };
  const stages = [
    { input: 'A=hb', label: '' },
    { input: 'A=(h/2)*(b/2)', label: 'Halve dimensions' },
    { input: 'A=(h*b)/(2*2)', label: 'Combine fractions' },
    { input: 'A=hb/2^2', label: 'Rewrite power' },
    { input: 'A=hb/4', label: 'Simplify' },
  ];
  let previous = parse(stages[0].input, 'area-start');
  const clips: Clip[] = stages.slice(1).map(({ input, label }, index) => {
    const verdict: Verdict | undefined = index === 0 ? {
      status: 'valid', reason: 'Each dimension is multiplied by ½, so the area is multiplied by ¼.',
    } : undefined;
    const change = rewrite(previous, parse(input, `area-step-${index}`), label, verdict);
    previous = change.after;
    return { id: `step-${index}`, objectId: 'area', line: 0, start: index * 1.5, duration: 1.5, easing: 'ease-in-out', change };
  });
  const expression: ExpressionItem = {
    id: 'area', name: 'Rectangle area', kind: 'expression', position: { x: 0, y: 5 },
    expressions: [previous],
  };

  return {
    version: 1, name: 'Untitled workspace',
    items: [
      expression,
      { id: 'rectangle', name: 'Area model', kind: 'spatial', position: { x: 0, y: 191 },
        spec: { kind: 'rectangle', parameters: { b: 8, h: 6 }, expressionId: 'area' } },
      quadratic,
      { id: 'graph', name: 'Coordinate graph', kind: 'spatial', position: { x: 381, y: 191 },
        spec: { kind: 'graph', parameters: { marker: 2 }, expressionId: 'quadratic' } },
    ],
    links: [
      { id: 'area-binding', source: 'area', target: 'rectangle', binding: true },
      { id: 'graph-binding', source: 'quadratic', target: 'graph', binding: true },
    ],
    clips,
  };
}

function expressionsAt(item: ExpressionItem, timeline: Clip[], time: number): Expr[] {
  return item.expressions.map((current, line) => {
    const clips = timeline.filter(clip => clip.objectId === item.id && clip.line === line);
    if (!clips.length) return current;
    let expression = clips[0].change.before;

    for (const clip of clips) {
      if (time < clipEnd(clip)) break;
      expression = clip.change.after;
    }

    return expression;
  });
}

const visualCache = new WeakMap<Project, Map<string, ReturnType<typeof planAnimation>>>();

const bindingCache = new WeakMap<SpatialSpec, {
  source?: Expr;
  denominator?: bigint;
  conditions: string;
  scene: Scene;
}>();

export function outputState(item: ExpressionItem, handle?: string) {
  const derivation = item.derivation ?? beginDerivation(item.expressions);
  const pin = derivation.pins?.find(pin => pinOutput(pin.id) === handle);
  const branch = solutionBranches(derivation).find(branch =>
    branchOutput(branch.id) === (handle ?? branchOutput(mainBranch)));
  return stepAt(derivation, pin?.step ?? branch?.tip);
}

function spatialProjection(spec: SpatialSpec, bound: ExpressionItem, state: DerivationStep) {
  const current = state.expressions[0];
  const fraction = ['fraction-bar', 'fraction-circle'].includes(spec.kind);
  const followsWritten = fraction && spec.followWrittenDenominator !== false && spec.parameters.parts === undefined;
  const currentValue = current && spatialBindingExpression(current);
  const denominator = followsWritten && currentValue ? writtenDenominator(currentValue) : undefined;
  const conditions = state.conditions[0];
  const anchor = projectionAnchor(bound.derivation, 0, state.id);
  const useAnchor = anchor && currentValue && (anchor.preservesExpression
    || sameProjection(spatialBindingExpression(anchor.expression), currentValue));
  const projected = useAnchor ? anchor.expression : current;
  const domain = useAnchor && !followsWritten ? anchor.conditions : conditions;
  const conditionKey = domain.slice().sort().join('|');
  return { expression: followsWritten ? current : projected, projected, domain, conditionKey, denominator };
}

function sameSpatialProjection(a: ReturnType<typeof spatialProjection>, b: ReturnType<typeof spatialProjection>) {
  return a.denominator === b.denominator && a.conditionKey === b.conditionKey
    && sameProjection(spatialBindingExpression(a.projected), spatialBindingExpression(b.projected));
}

function spatialSnapshot(spec: SpatialSpec, projection: ReturnType<typeof spatialProjection>) {
  const { expression, projected, domain, denominator, conditionKey } = projection;
  const source = spatialBindingExpression(projected);
  const cached = bindingCache.get(spec);
  if (cached && cached.denominator === denominator && cached.conditions === conditionKey
    && sameProjection(cached.source, source)) return cached.scene;

  const scene = spatialScene(spec, expression, domain);
  bindingCache.set(spec, { source, denominator, conditions: conditionKey, scene });
  return scene;
}

const spatialAnimations = new WeakMap<SpatialSpec, WeakMap<ExpressionItem, Map<string, (progress: number) => Scene>>>();

function boundSpatialScene(
  item: SpatialItem, bound: WorkspaceItem | undefined, handle?: string, frame?: PlaybackFrame,
): Scene {
  if (bound?.kind !== 'expression') return spatialScene(item.spec);
  const spec = item.spec;
  if (!frame?.from || frame.progress >= 1) {
    const state = frame?.state ?? outputState(bound, handle);
    return spatialSnapshot(spec, spatialProjection(spec, bound, state));
  }
  if (frame.progress <= 0) return spatialSnapshot(spec, spatialProjection(spec, bound, frame.from));

  let bindings = spatialAnimations.get(spec);
  if (!bindings) {
    bindings = new WeakMap();
    spatialAnimations.set(spec, bindings);
  }
  let cache = bindings.get(bound);
  if (!cache) {
    cache = new Map();
    bindings.set(bound, cache);
  }
  const easing = frame.step?.clips[0]?.easing ?? 'ease-in-out';
  const key = JSON.stringify([frame.from.id, frame.state.id, easing]);
  let render = cache.get(key);
  if (!render) {
    const before = spatialProjection(spec, bound, frame.from);
    const after = spatialProjection(spec, bound, frame.state);
    const start = spatialSnapshot(spec, before);
    if (sameSpatialProjection(before, after)) {
      render = () => start;
    } else {
      const finish = spatialSnapshot(spec, after);
      if (spec.kind === 'graph' || spec.kind === 'plane') {
        const draw = planGraphTransition(spec, before, after);
        render = progress => draw(ease(progress, easing));
      } else {
        const plan = planAnimation(start, finish, [], easing);
        render = progress => animationFrame(plan, progress);
      }
    }
    cache.set(key, render);
  }
  return render(frame.progress);
}

export function workspaceScene(
  project: Project, time: number, timeline = project.clips, mode: 'timeline' | 'committed' = 'timeline',
  playback: ReadonlyMap<string, PlaybackFrame[]> = new Map(),
): VisualItem[] {
  let cache = visualCache.get(project);
  if (!cache) {
    cache = new Map();
    visualCache.set(project, cache);
  }

  const active = mode === 'timeline' ? timeline.filter(clip => time > clip.start && time < clipEnd(clip)) : [];
  const items = new Map(project.items.map(item => [item.id, item]));

  return project.items.map(item => {
    const bindingId = item.kind === 'spatial' ? item.spec.expressionId : item.id;
    const bound = bindingId ? items.get(bindingId) : undefined;
    const lines = bound?.kind === 'expression' ? mode === 'timeline' ? expressionsAt(bound, timeline, time) : bound.expressions : [];
    const clips = active.filter(clip => clip.objectId === bindingId);
    const progress = Math.max(0, ...clips.map(clip => (time - clip.start) / clip.duration));
    const power = item.kind === 'expression' && item.id === 'quadratic' ? 35 : 39;
    const build = (expressions: Expr[]) => item.kind === 'expression'
      ? layoutNotation(expressions, power, item.offsets)
      : spatialScene(item.spec, expressions[0]);
    const showingTimeline = mode === 'timeline' && item.kind === 'expression' && timeline.some(clip => clip.objectId === item.id);
    const verdict = mode === 'timeline'
      ? timeline.findLast(clip => clip.objectId === bindingId && clip.start < time)?.change.verdict
      : bound?.kind === 'expression' ? bound.derivation?.steps.find(step => step.id === bound.derivation?.head)?.changes.at(-1)?.change.verdict : undefined;

    try {
      if (item.kind === 'spatial') {
        const handle = project.links.find(link => link.binding && link.target === item.id)?.sourceHandle;
        const frames = bindingId ? playback.get(bindingId) : undefined;
        const frame = frames?.find(frame => branchOutput(frame.branch) === (handle ?? branchOutput(mainBranch)));
        const legacy = mode === 'timeline' && timeline.some(clip => clip.objectId === bindingId);
        if (frame || !legacy || handle && handle !== branchOutput(mainBranch)) {
          return { item, scene: boundSpatialScene(item, bound, handle, frame) };
        }
      }
      if (clips.length) {
        const key = `${item.id}:${clips.map(clip => clip.id).join(',')}`;
        let plan = cache.get(key);
        if (!plan) {
          const before = lines.slice();
          const after = lines.slice();

          for (const clip of clips) {
            before[clip.line] = clip.change.before;
            after[clip.line] = clip.change.after;
          }

          plan = planAnimation(build(before), build(after), clips.flatMap(clip => clip.change.provenance), clips[0].easing);
          cache.set(key, plan);
        }
        return { item, scene: animationFrame(plan, progress), verdict, timeline: showingTimeline };
      }

      const key = `${item.id}:static:${lines.map(line => line.id + format(line)).join(',')}`;
      let plan = cache.get(key);
      if (!plan) {
        const scene = build(lines);
        plan = { before: scene, after: scene, tracks: [], easing: 'linear' };
        cache.set(key, plan);
      }

      return { item, scene: plan.before, verdict, timeline: showingTimeline };
    } catch (error) {
      const scene = { width: 280, height: 90, elements: [] };
      return { item, scene, error: error instanceof Error ? error.message : 'Cannot render this representation.' };
    }
  });
}

export function appendChanges(project: Project, item: ExpressionItem, changes: { line: number; change: Transformation }[], duration = 1.25, easing: Easing = 'ease-in-out'): Project {
  const start = projectDuration(project);
  const expressions = item.expressions.slice();
  const clips = changes.map(({ line, change }) => {
    expressions[line] = change.after;
    return { id: `${item.id}-${line}-${project.clips.length}-${start}`, objectId: item.id, line, start, duration, easing, change };
  });

  return {
    ...project,
    items: project.items.map(object => object.id === item.id ? { ...item, expressions } : object),
    clips: [...project.clips, ...clips],
  };
}

export function selectedExpression(item: ExpressionItem, symbolId?: string): { line: number; expression: Expr } {
  const line = symbolId ? item.expressions.findIndex(expression => walk(expression).some(part => part.id === symbolId)) : 0;
  const index = Math.max(0, line);
  return { line: index, expression: item.expressions[index] };
}

const stepAnimations = new WeakMap<ExpressionItem, Map<string, ReturnType<typeof planMathematicalAnimation>>>();
const stepScenes = new WeakMap<ExpressionItem, WeakMap<DerivationStep, Scene>>();

function notationSnapshot(item: ExpressionItem, state: DerivationStep): Scene {
  let cache = stepScenes.get(item);
  if (!cache) {
    cache = new WeakMap();
    stepScenes.set(item, cache);
  }
  let scene = cache.get(state);
  if (!scene) {
    const size = item.id === 'quadratic' ? 35 : 39;
    scene = layoutNotation(state.expressions, size, item.offsets);
    cache.set(state, scene);
  }
  return scene;
}

export function derivationScene(item: ExpressionItem, frame: PlaybackFrame, explanations = true): Scene {
  const { step, from, state, progress } = frame;
  if (!step || !from || progress >= 1) return notationSnapshot(item, state);
  if (progress <= 0) return notationSnapshot(item, from);

  let cache = stepAnimations.get(item);
  if (!cache) {
    cache = new Map();
    stepAnimations.set(item, cache);
  }
  const clips = step.clips;
  const key = JSON.stringify([from.id, state.id, clips[0].easing, explanations]);
  let plan = cache.get(key);
  if (!plan) {
    const change = clips[0].change;
    plan = planMathematicalAnimation(notationSnapshot(item, from), notationSnapshot(item, state), {
      ...change,
      rule: 'rule' in change ? String(change.rule) : '',
      provenance: clips.flatMap(clip => clip.change.provenance),
    }, clips[0].easing, explanations);
    cache.set(key, plan);
  }
  return animationFrame(plan, progress);
}

export function navigationScene(item: ExpressionItem, from: DerivationStep, destination: DerivationStep, progress: number) {
  const before = notationSnapshot(item, from);
  const after = notationSnapshot(item, destination);
  return animationFrame(planNotationAnimation(before, after), progress);
}
