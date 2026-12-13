import type { AssessmentProgress } from './learning/assessment';
import { linePositionExpression } from '../engine/spatial/number-line';
import type { HelpPreferences, ReferenceOptions, ReferencePresentation } from './references/model';
import type { GeometryTransition } from '../engine/geometry/geometry-animation';
import { tileNotationSize } from '../engine/layout/notation-typography';
import type { GeometryPresentation } from '../engine/geometry/presentation';
import type { GeometryProjection } from '../engine/geometry/geometry';
import { required } from '../invariant';
import { layoutNotation } from '../engine/layout/notation';
import { format, parse, walk, type Expr } from '../engine/mathematics/expression';
import {
  animationFrame,
  ease,
  planAnimation,
  planMathematicalAnimation,
  planNotationAnimation,
  type Easing,
} from '../engine/animation/animation';
import {
  planGraphTransition,
  spatialScene,
  writtenDenominator,
  type SpatialSpec,
} from '../engine/spatial/spatial';
import { rewrite, type Transformation, type Verdict } from '../engine/transformations/transform';
import {
  beginDerivation,
  branchOutput,
  mainBranch,
  pinOutput,
  projectionAnchor,
  solutionBranches,
  stepAt,
  type Derivation,
  type DerivationStep,
} from './derivations';
import {
  arithmeticFrameScene,
  type ArithmeticFrame,
  type ArithmeticSignal,
} from '../engine/spatial/arithmetic';
import {
  emptyScope,
  spatialBindingExpression,
  type EvaluationScope,
} from '../engine/mathematics/evaluation';
import {
  componentPrefix,
  geometryOutputPrefix,
  inputHandle,
  isStructuralOutput,
  workspaceSignals,
  type InputPort,
} from './signals';
import { sameProjection } from '../engine/mathematics/semantics';
import type { PlaybackFrame } from './timeline';
import type { Point, Scene } from '../engine/scene/model';

interface Item {
  id: string;
  name: string;
  position: Point;
  group?: string | undefined;
  dimensions?: { width: number; height: number } | undefined;
  vacantInput?: string | undefined;
  help?: HelpPreferences | undefined;
}

export interface ExpressionItem extends Item {
  kind: 'expression';
  expressions: Expr[];
  offsets?: Record<string, Point> | undefined;
  manualBindings?: Record<string, string> | undefined;
  structureExpanded?: boolean | undefined;
  derivation?: Derivation | undefined;
  pendingEntry?: boolean | undefined;
  geometryView?: GeometryPresentation | undefined;
  geometryScale?: number | undefined;
}

export interface SpatialItem extends Item {
  kind: 'spatial';
  spec: SpatialSpec;
}

export interface ReferenceItem extends Item {
  kind: 'reference';
  reference: string;
  parentId?: string | undefined;
  options?: ReferenceOptions | undefined;
  assessment?: AssessmentProgress | undefined;
}

export type WorkspaceItem = ExpressionItem | SpatialItem | ReferenceItem;

export interface Link {
  id: string;
  source: string;
  target: string;
  binding?: boolean | undefined;
  sourceHandle?: string | undefined;
  targetHandle?: string | undefined;
  followView?: boolean | undefined;
}

export interface Clip {
  id: string;
  objectId: string;
  line: number;
  start: number;
  duration: number;
  easing: Easing;
  change: Transformation;
  solutionStep?: string | undefined;
}

export interface WorkspaceViewport extends Point {
  zoom: number;
}

export interface CanvasProject {
  version: 1;
  name: string;
  items: WorkspaceItem[];
  links: Link[];
  clips: Clip[];
  viewport?: WorkspaceViewport | undefined;
  previewTime?: number | undefined;
  views?: Record<string, import('./timeline').MathSelection> | undefined;
  transitions?: Record<string, Record<string, { duration: number; easing: Easing }>> | undefined;
}

// Kept in the version 1 referenceCanvases envelope for workspace compatibility.
export interface ReferenceCanvas {
  reference: string;
  presentation?: ReferencePresentation | undefined;
  project: CanvasProject;
  selection?: string[] | undefined;
}

export interface Project extends CanvasProject {
  referenceCanvases?: ReferenceCanvas[] | undefined;
  activeReferenceCanvas?: string | undefined;
  mainSelection?: string[] | undefined;
}

export interface ArithmeticConnection {
  id: string;
  sourceId: string;
  source: string;
  expression?: Expr | undefined;
  type: 'value' | 'structure' | 'component';
  state: 'active' | 'partial' | 'unresolved' | 'incompatible';
  detail: string;
  legacy?: boolean;
}

export function arithmeticConnectionLabel(connection: ArithmeticConnection): string {
  if (connection.type === 'value') return 'Resolved value';
  if (connection.type === 'structure') return 'Whole structure';
  return 'Component';
}

export interface VisualItem {
  item: WorkspaceItem;
  scene: Scene;
  geometry?: GeometryProjection;
  referencePlayback?: { rule?: string | undefined; expression?: Expr | undefined } | undefined;
  geometryTransition?: GeometryTransition | undefined;
  geometryLinks?: string[];
  signal?: import('./signals').ExpressionSignal;
  inputs?: import('./signals').InputPort[];
  components?: import('./signals').ComponentPort[];
  arithmetic?: ArithmeticFrame & { connections: ArithmeticConnection[] };
  error?: string;
  verdict?: Verdict | undefined;
  timeline?: boolean;
  legacyInteractive?: boolean | undefined;
  committedTrace?:
    { before: Expr[]; replacement?: Expr[] | undefined; changes: DerivationStep['changes'] } | undefined;
  mathSelection?: import('./timeline').MathSelection | undefined;
  playingBranches?: string[];
  comparisons?: { id: string; name: string; color: string; scene: Scene }[];
}

export const clipEnd = (clip: Clip): number => clip.start + clip.duration;
export const projectDuration = (project: Project): number => Math.max(0, ...project.clips.map(clipEnd));
export const sourceText = (item: ExpressionItem): string =>
  item.expressions.map((line) => format(line)).join('\n');

export function demoProject(): Project {
  const quadratic: ExpressionItem = {
    id: 'quadratic',
    name: 'Quadratic function',
    kind: 'expression',
    position: { x: 381, y: 5 },
    expressions: [parse('y=x^2-4x+3', 'quadratic')],
  };
  const stages = [
    { input: 'A=(h/2)*(b/2)', label: 'Halve dimensions' },
    { input: 'A=(h*b)/(2*2)', label: 'Combine fractions' },
    { input: 'A=hb/2^2', label: 'Rewrite power' },
    { input: 'A=hb/4', label: 'Simplify' },
  ];
  let previous = parse('A=hb', 'area-start');
  const clips: Clip[] = stages.map(({ input, label }, index) => {
    const verdict: Verdict | undefined =
      index === 0
        ? {
            status: 'valid',
            reason: 'Each dimension is multiplied by ½, so the area is multiplied by ¼.',
          }
        : undefined;
    const change = rewrite(previous, parse(input, `area-step-${index}`), label, verdict);
    previous = change.after;
    return {
      id: `step-${index}`,
      objectId: 'area',
      line: 0,
      start: index * 1.5,
      duration: 1.5,
      easing: 'ease-in-out',
      change,
    };
  });
  const expression: ExpressionItem = {
    id: 'area',
    name: 'Rectangle area',
    kind: 'expression',
    position: { x: 0, y: 5 },
    expressions: [previous],
  };

  return {
    version: 1,
    name: 'Untitled workspace',
    items: [
      expression,
      {
        id: 'rectangle',
        name: 'Area model',
        kind: 'spatial',
        position: { x: 0, y: 191 },
        spec: { kind: 'rectangle', parameters: { b: 8, h: 6 }, expressionId: 'area' },
      },
      quadratic,
      {
        id: 'graph',
        name: 'Coordinate graph',
        kind: 'spatial',
        position: { x: 381, y: 191 },
        spec: { kind: 'graph', parameters: { marker: 2 }, expressionId: 'quadratic' },
      },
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
    const clips = timeline.filter((clip) => clip.objectId === item.id && clip.line === line);
    const [first] = clips;
    if (!first) return current;
    let expression = first.change.before;

    for (const clip of clips) {
      if (time < clipEnd(clip)) break;
      expression = clip.change.after;
    }

    return expression;
  });
}

const visualCache = new WeakMap<Project, Map<string, ReturnType<typeof planAnimation>>>();

const bindingCache = new WeakMap<
  SpatialSpec,
  {
    source?: Expr | undefined;
    denominator?: bigint | undefined;
    conditions: string;
    bindings: string;
    scene: Scene;
  }
>();

export function outputState(item: ExpressionItem, handle?: string): DerivationStep {
  const derivation = item.derivation ?? beginDerivation(item.expressions);
  const pin = derivation.pins?.find((pin) => pinOutput(pin.id) === handle);
  const branch = solutionBranches(derivation).find(
    (branch) => branchOutput(branch.id) === (handle ?? branchOutput(mainBranch)),
  );
  return stepAt(derivation, pin?.step ?? branch?.tip);
}

function spatialProjection(
  spec: SpatialSpec,
  bound: ExpressionItem,
  state: DerivationStep,
  scope = emptyScope,
) {
  const current = state.expressions[0];
  const fraction = ['fraction-bar', 'fraction-circle'].includes(spec.kind);
  const followsWritten =
    fraction && spec.followWrittenDenominator !== false && spec.parameters.parts === undefined;
  const positionExpression =
    spec.kind === 'number-line' ? linePositionExpression : spatialBindingExpression;
  const currentValue = current && positionExpression(current);
  const denominator = followsWritten && currentValue ? writtenDenominator(currentValue) : undefined;
  const conditions = state.conditions[0] ?? [];
  const anchor = projectionAnchor(bound.derivation, 0, state.id);
  const useAnchor =
    anchor &&
    currentValue &&
    (anchor.preservesExpression || sameProjection(positionExpression(anchor.expression), currentValue));
  const projected = useAnchor ? anchor.expression : current;
  const domain = useAnchor && !followsWritten ? anchor.conditions : conditions;
  const conditionKey = domain.slice().sort().join('|');
  const bindings = JSON.stringify([
    scope.angleMode ?? 'rad',
    [...scope.values].map(([name, value]) => [name, value.exact?.toString() ?? value.value, value.unit]),
    [...(scope.symbolic ?? [])].map(([name, value]) => [
      name,
      format(value.magnitude),
      value.unit,
      value.conditions,
    ]),
    [...scope.blocked],
    [...(scope.invalid ?? [])],
  ]);
  return {
    expression: followsWritten ? current : projected,
    source: projected && positionExpression(projected),
    domain,
    conditionKey,
    denominator,
    scope,
    bindings,
  };
}

function sameSpatialProjection(
  a: ReturnType<typeof spatialProjection>,
  b: ReturnType<typeof spatialProjection>,
) {
  return (
    a.denominator === b.denominator &&
    a.conditionKey === b.conditionKey &&
    a.bindings === b.bindings &&
    sameProjection(a.source, b.source)
  );
}

function spatialSnapshot(spec: SpatialSpec, projection: ReturnType<typeof spatialProjection>) {
  const { expression, source, domain, denominator, conditionKey, bindings, scope } = projection;
  const cached = bindingCache.get(spec);
  if (
    cached &&
    cached.denominator === denominator &&
    cached.conditions === conditionKey &&
    cached.bindings === bindings &&
    sameProjection(cached.source, source)
  )
    return cached.scene;

  const scene = spatialScene(spec, expression, domain, scope);
  bindingCache.set(spec, { source, denominator, conditions: conditionKey, bindings, scene });
  return scene;
}

const spatialAnimations = new WeakMap<
  SpatialSpec,
  WeakMap<ExpressionItem, Map<string, (progress: number) => Scene>>
>();

function boundSpatialScene(
  item: SpatialItem,
  bound: WorkspaceItem | undefined,
  state?: DerivationStep,
  frame?: PlaybackFrame,
  getScope: (state: DerivationStep) => EvaluationScope = () => emptyScope,
): Scene {
  if (bound?.kind !== 'expression') return spatialScene(item.spec);
  const spec = item.spec;
  const project = (entry: DerivationStep) => spatialProjection(spec, bound, entry, getScope(entry));
  if (!frame?.from || frame.progress >= 1)
    return spatialSnapshot(spec, project(state ?? outputState(bound)));
  if (frame.progress <= 0) return spatialSnapshot(spec, project(frame.from));

  const before = project(frame.from);
  const after = project(frame.state);

  let bindings = spatialAnimations.get(spec);
  if (!bindings) {
    bindings = new WeakMap<ExpressionItem, Map<string, (progress: number) => Scene>>();
    spatialAnimations.set(spec, bindings);
  }
  let cache = bindings.get(bound);
  if (!cache) {
    cache = new Map<string, (progress: number) => Scene>();
    bindings.set(bound, cache);
  }
  const easing = frame.step?.clips[0]?.easing ?? 'ease-in-out';
  const key = JSON.stringify([frame.from.id, frame.state.id, easing, before.bindings, after.bindings]);
  let render = cache.get(key);
  if (!render) {
    const start = spatialSnapshot(spec, before);
    if (sameSpatialProjection(before, after)) {
      render = () => start;
    } else {
      const finish = spatialSnapshot(spec, after);
      if (spec.kind === 'graph' || spec.kind === 'plane') {
        const draw = planGraphTransition(spec, before, after);
        render = (progress) => draw(ease(progress, easing));
      } else {
        const plan = planAnimation(start, finish, [], easing);
        render = (progress) => animationFrame(plan, progress);
      }
    }
    cache.set(key, render);
  }
  return render(frame.progress);
}

export function workspaceScene(
  project: Project,
  time: number,
  timeline = project.clips,
  mode: 'timeline' | 'committed' = 'timeline',
  playback: ReadonlyMap<string, PlaybackFrame[]> = new Map<string, PlaybackFrame[]>(),
  views: Readonly<Record<string, { step: string }>> = project.views ?? {},
  displayed: ReadonlyMap<string, PlaybackFrame> = new Map<string, PlaybackFrame>(),
  invalid: ReadonlySet<string> = new Set<string>(),
): VisualItem[] {
  let cache = visualCache.get(project);
  if (!cache) {
    cache = new Map<string, ReturnType<typeof planAnimation>>();
    visualCache.set(project, cache);
  }

  const active =
    mode === 'timeline' ? timeline.filter((clip) => time > clip.start && time < clipEnd(clip)) : [];
  const items = new Map(project.items.map((item) => [item.id, item]));

  function followsView(handle?: string, followView?: boolean) {
    return (
      followView || !handle || isStructuralOutput(handle) || handle.startsWith(geometryOutputPrefix)
    );
  }

  function sourceFrame(item: ExpressionItem, handle?: string, followView?: boolean) {
    const frames = playback.get(item.id);
    if (followsView(handle, followView)) return displayed.get(item.id) ?? frames?.[0];
    return frames?.find((frame) => branchOutput(frame.branch) === handle);
  }

  const legacyStates = new Map<string, DerivationStep>();
  function sourceState(
    item: ExpressionItem,
    handle?: string,
    followView?: boolean,
    ending?: PlaybackFrame,
  ): DerivationStep {
    const frame = sourceFrame(item, handle, followView);
    if (frame) {
      if (ending && (frame === ending || (ending.step && frame.step?.end === ending.step.end)))
        return frame.state;
      return frame.progress < 1 && frame.from ? frame.from : frame.state;
    }
    if (followsView(handle, followView)) {
      if (mode === 'timeline' && timeline.some((clip) => clip.objectId === item.id)) {
        let state = legacyStates.get(item.id);
        if (!state) {
          const expressions = expressionsAt(item, timeline, time);
          state = { ...stepAt(beginDerivation(expressions)), id: 'legacy' };
          legacyStates.set(item.id, state);
        }
        return state;
      }
      if (item.derivation) return stepAt(item.derivation, views[item.id]?.step);
    }
    return outputState(item, handle);
  }

  const signals = workspaceSignals(project, sourceState, invalid);
  const endingSnapshots = new Map<PlaybackFrame, typeof signals>();

  function endingSnapshot(frame: PlaybackFrame) {
    let snapshot = endingSnapshots.get(frame);
    if (!snapshot) {
      snapshot = workspaceSignals(
        project,
        (item, handle, followView) => sourceState(item, handle, followView, frame),
        invalid,
      );
      endingSnapshots.set(frame, snapshot);
    }
    return snapshot;
  }

  function geometryDriver(item: ExpressionItem) {
    if (!playback.size && !displayed.size) return;
    const own = sourceFrame(item);
    if (own?.from && own.progress > 0 && own.progress < 1) return { frame: own, progress: own.progress };

    const queue = [item.id];
    const visited = new Set(queue);
    let frame: PlaybackFrame | undefined;
    let nextEnd = Infinity;
    let previousEnd = -Infinity;
    for (const id of queue) {
      for (const link of signals.incoming.get(id) ?? []) {
        const source = items.get(link.source);
        if (source?.kind !== 'expression') continue;
        const candidate = sourceFrame(source, link.sourceHandle, link.followView);
        if (candidate) {
          const end = (candidate.step ?? candidate.nextStep)?.end;
          previousEnd = Math.max(previousEnd, candidate.previousEnd ?? -Infinity);
          if (end !== undefined && end < nextEnd) {
            nextEnd = end;
            frame = candidate;
          } else if (!frame && candidate.navigation) {
            frame = candidate;
          }
        }
        if (visited.has(source.id)) continue;
        visited.add(source.id);
        queue.push(source.id);
      }
    }
    if (!frame?.from || frame.progress <= 0 || frame.progress >= 1) return;

    // An earlier upstream commit becomes the starting shape for the next one.
    const start = frame.step && Math.max(frame.step.start, previousEnd);
    const progress =
      start !== undefined && start < nextEnd
        ? Math.max(0, (time - start) / (nextEnd - start))
        : frame.progress;
    return { frame, progress };
  }

  function geometryTransition(item: ExpressionItem): GeometryTransition | undefined {
    const driver = geometryDriver(item);
    if (!driver || driver.progress <= 0) return;
    const { frame, progress } = driver;
    const to = endingSnapshot(frame).geometry(item)?.projection;
    if (!to) return;

    const rule = frame.step?.objectId === item.id && frame.step.state?.changes[0]?.change.rule;
    return {
      to,
      progress,
      easing: frame.step?.clips[0]?.easing ?? 'ease-in-out',
      motion: rule === 'geometry-pose' ? 'pose' : rule === 'geometry-scale' ? 'scale' : undefined,
    };
  }

  return project.items.map((item) => {
    if (item.kind === 'reference') return { item, scene: { width: 0, height: 0, elements: [] } };

    const incoming = signals.incoming.get(item.id) ?? [];
    const binding = incoming.find((link) => link.binding);
    const bindingId = item.kind === 'spatial' ? (binding?.source ?? item.spec.expressionId) : item.id;
    const bound = bindingId ? items.get(bindingId) : undefined;
    let lines: Expr[] = [];
    if (item.kind === 'expression') {
      lines = sourceState(item).expressions;
    } else if (bound?.kind === 'expression') {
      lines = mode === 'timeline' ? expressionsAt(bound, timeline, time) : bound.expressions;
    }
    const clips = active.filter((clip) => clip.objectId === bindingId);
    const progress = Math.max(0, ...clips.map((clip) => (time - clip.start) / clip.duration));
    const power = tileNotationSize(item.kind === 'expression' ? item.id : '');
    const build = (expressions: Expr[]) =>
      item.kind === 'expression'
        ? layoutNotation(expressions, power, item.offsets)
        : spatialScene(item.spec, expressions[0]);
    const showingTimeline =
      mode === 'timeline' &&
      item.kind === 'expression' &&
      timeline.some((clip) => clip.objectId === item.id);
    const verdict =
      mode === 'timeline'
        ? timeline.findLast((clip) => clip.objectId === bindingId && clip.start < time)?.change.verdict
        : bound?.kind === 'expression'
          ? bound.derivation?.steps.find((step) => step.id === bound.derivation?.head)?.changes.at(-1)
              ?.change.verdict
          : undefined;

    if (item.kind === 'expression' && sourceState(item).geometry) {
      const geometry = signals.geometry(item);
      if (geometry) {
        return {
          item,
          geometry: geometry.projection,
          geometryTransition: geometryTransition(item),
          geometryLinks: project.links.flatMap((link) =>
            link.source === item.id && link.sourceHandle?.startsWith(geometryOutputPrefix)
              ? [link.sourceHandle]
              : [],
          ),
          inputs: geometry.inputs,
          timeline: showingTimeline,
          scene: { width: 280, height: 190, elements: [] },
        };
      }
    }

    const signal = item.kind === 'expression' ? signals.expression(item) : undefined;
    const metadata =
      signal && item.kind === 'expression'
        ? { signal, inputs: signal.inputs, components: signals.ports(item, signal) }
        : {};

    try {
      if (item.kind === 'spatial') {
        if (item.spec.kind === 'blocks') {
          const ports: InputPort[] = [];
          const connections: ArithmeticConnection[] = [];
          const bindings = incoming.slice();
          const legacy =
            bound?.kind === 'expression' && !incoming.some((link) => link.binding)
              ? { id: 'legacy:' + item.id, source: bound.id, target: item.id, binding: true }
              : undefined;
          if (legacy) bindings.unshift(legacy);

          function arithmeticSignal(network: typeof signals, link: Link): ArithmeticSignal {
            const output = network.outgoing(link);
            if (output) return { ...output, id: link.id };
            return {
              id: link.id,
              structural: false,
              trees: [],
              result: { state: 'unresolved', reason: 'Requires an expression signal' },
            };
          }

          const outgoing = bindings.map((link) => {
            const signal = arithmeticSignal(signals, link);
            const source = items.get(link.source);
            const component = link.sourceHandle?.startsWith(componentPrefix) === true;
            const type = component ? 'component' : signal.structural ? 'structure' : 'value';
            let state: ArithmeticConnection['state'] = 'active';
            if (source?.kind !== 'expression') state = 'incompatible';
            else if (signal.result.state === 'undefined') state = 'unresolved';
            else if (signal.result.state === 'unresolved')
              state = signal.trees.length ? 'partial' : 'unresolved';
            else if (signal.result.state === 'truth' && !signal.structural) state = 'unresolved';

            const expression =
              source?.kind === 'expression'
                ? sourceState(source, link.sourceHandle, link.followView).expressions[0]
                : undefined;
            const detail =
              'reason' in signal.result
                ? signal.result.reason
                : state === 'active'
                  ? ''
                  : 'No numerical value';
            const entry: ArithmeticConnection = {
              id: link.id,
              sourceId: link.source,
              source: source?.name ?? 'Unknown source',
              expression: component ? signal.trees[0]?.expression : expression,
              type,
              state,
              detail,
              legacy: link === legacy,
            };
            connections.push(entry);

            if (link.targetHandle || !link.binding) {
              ports.push({
                id: link.id,
                handle: inputHandle(link),
                state: state === 'partial' ? 'active' : state,
                detail:
                  entry.source +
                  ' · ' +
                  arithmeticConnectionLabel(entry) +
                  (detail ? ' · ' + detail : ''),
              });
            }
            return signal;
          });

          const driver = bindings.flatMap((link) => {
            const source = items.get(link.source);
            const frame =
              source?.kind === 'expression' && isStructuralOutput(link.sourceHandle)
                ? sourceFrame(source, link.sourceHandle, link.followView)
                : undefined;
            return frame?.from && frame.progress > 0 && frame.progress < 1 ? [frame] : [];
          })[0];
          const arithmetic: NonNullable<VisualItem['arithmetic']> = {
            signals: outgoing,
            connections,
            playback: playback.size > 0,
          };
          if (driver) {
            const ending = endingSnapshot(driver);
            arithmetic.transition = {
              to: bindings.map((link) => arithmeticSignal(ending, link)),
              easing: driver.step?.clips[0]?.easing ?? 'ease-in-out',
              progress: driver.progress,
            };
          }
          return {
            item,
            get scene() {
              return arithmeticFrameScene(arithmetic);
            },
            inputs: ports,
            arithmetic,
          };
        }

        if (bound && invalid.has(bound.id)) throw new Error('Invalid source expression');
        const handle = binding?.sourceHandle ?? branchOutput(mainBranch);
        const frame =
          bound?.kind === 'expression' ? sourceFrame(bound, handle, binding?.followView) : undefined;
        const state =
          bound?.kind === 'expression' ? sourceState(bound, handle, binding?.followView) : undefined;
        const legacy = mode === 'timeline' && timeline.some((clip) => clip.objectId === bindingId);
        const reactive =
          bound?.kind === 'expression' && (bound.manualBindings || signals.incoming.has(bound.id));
        if (frame || !legacy || reactive || (handle && handle !== branchOutput(mainBranch))) {
          const getScope = (entry: DerivationStep) =>
            bound?.kind === 'expression' ? signals.expression(bound, entry).scope : emptyScope;
          return { item, scene: boundSpatialScene(item, bound, state, frame, getScope) };
        }
      }
      const [firstClip] = clips;
      if (firstClip) {
        const key = `${item.id}:${clips.map((clip) => clip.id).join(',')}`;
        let plan = cache.get(key);
        if (!plan) {
          const before = lines.slice();
          const after = lines.slice();

          for (const clip of clips) {
            before[clip.line] = clip.change.before;
            after[clip.line] = clip.change.after;
          }

          plan = planAnimation(
            build(before),
            build(after),
            clips.flatMap((clip) => clip.change.provenance),
            firstClip.easing,
          );
          cache.set(key, plan);
        }
        return {
          ...metadata,
          item,
          scene: animationFrame(plan, progress),
          verdict,
          timeline: showingTimeline,
        };
      }

      const key = `${item.id}:static:${lines.map((line) => line.id + format(line)).join(',')}`;
      let plan = cache.get(key);
      if (!plan) {
        const scene = build(lines);
        plan = { before: scene, after: scene, tracks: [], easing: 'linear' };
        cache.set(key, plan);
      }

      return { ...metadata, item, scene: plan.before, verdict, timeline: showingTimeline };
    } catch (error) {
      const scene = { width: 280, height: 90, elements: [] };
      return {
        item,
        scene,
        error: error instanceof Error ? error.message : 'Cannot render this representation.',
      };
    }
  });
}

export function appendChanges(
  project: Project,
  item: ExpressionItem,
  changes: { line: number; change: Transformation }[],
  duration = 1.25,
  easing: Easing = 'ease-in-out',
): Project {
  const start = projectDuration(project);
  const expressions = item.expressions.slice();
  const clips = changes.map(({ line, change }) => {
    expressions[line] = change.after;
    return {
      id: `${item.id}-${line}-${project.clips.length}-${start}`,
      objectId: item.id,
      line,
      start,
      duration,
      easing,
      change,
    };
  });

  return {
    ...project,
    items: project.items.map((object) => (object.id === item.id ? { ...item, expressions } : object)),
    clips: [...project.clips, ...clips],
  };
}

export function selectedExpression(
  item: ExpressionItem,
  symbolId?: string,
): { line: number; expression: Expr } {
  const line = symbolId
    ? item.expressions.findIndex((expression) => walk(expression).some((part) => part.id === symbolId))
    : 0;
  const index = Math.max(0, line);
  return {
    line: index,
    expression: required(item.expressions[index], 'The selected expression line is missing.'),
  };
}

const stepAnimations = new WeakMap<
  ExpressionItem,
  Map<string, ReturnType<typeof planMathematicalAnimation>>
>();
const stepScenes = new WeakMap<ExpressionItem, WeakMap<DerivationStep, Scene>>();

function notationSnapshot(item: ExpressionItem, state: DerivationStep): Scene {
  let cache = stepScenes.get(item);
  if (!cache) {
    cache = new WeakMap<DerivationStep, Scene>();
    stepScenes.set(item, cache);
  }
  let scene = cache.get(state);
  if (!scene) {
    const size = tileNotationSize(item.id);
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
    cache = new Map<string, ReturnType<typeof planMathematicalAnimation>>();
    stepAnimations.set(item, cache);
  }
  const clips = step.clips;
  const [firstClip] = clips;
  if (!firstClip) return notationSnapshot(item, state);
  const key = JSON.stringify([from.id, state.id, firstClip.easing, explanations]);
  let plan = cache.get(key);
  if (!plan) {
    const change = firstClip.change;
    plan = planMathematicalAnimation(
      notationSnapshot(item, from),
      notationSnapshot(item, state),
      {
        ...change,
        rule: 'rule' in change ? String(change.rule) : '',
        provenance: clips.flatMap((clip) => clip.change.provenance),
      },
      firstClip.easing,
      explanations,
    );
    cache.set(key, plan);
  }
  return animationFrame(plan, progress);
}

export function navigationScene(
  item: ExpressionItem,
  from: DerivationStep,
  destination: DerivationStep,
  progress: number,
): Scene {
  const before = notationSnapshot(item, from);
  const after = notationSnapshot(item, destination);
  return animationFrame(planNotationAnimation(before, after), progress);
}
