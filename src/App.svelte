<script lang="ts">
  import GeometryFormula from './lib/renderers/svelte-flow/GeometryFormula.svelte';
  import GeometryIcon from './lib/renderers/svelte-flow/GeometryIcon.svelte';
  import GeometryInspector from './lib/renderers/svelte-flow/GeometryInspector.svelte';
  import type { GeometryPresentation } from './lib/engine/geometry/presentation';
  import {
    recordGeometryFormula,
    type FormulaSide,
    type GeometryFormulaAction,
  } from './lib/workspace/geometry-formula';
  import { shapes, type ShapeId } from './lib/engine/geometry/definitions';
  import type { GeometryEdit } from './lib/engine/geometry/state';
  import { findUnit, units, type UnitId } from './lib/engine/measurement/units';
  import { recordMeasurementConversion } from './lib/workspace/measurement';
  import { geometryCalculation, geometryItem, recordGeometry } from './lib/workspace/geometry';
  import { previewCrossTileSubstitution } from './lib/workspace/substitution';
  import { onDestroy, tick } from 'svelte';
  import {
    AlignStartVertical,
    Boxes,
    ChartNoAxesCombined,
    Check,
    ChevronDown,
    Circle,
    CircleAlert,
    Divide,
    FolderOpen,
    FunctionSquare,
    Grid2X2,
    Group,
    Layers3,
    Link2,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    PanelRightClose,
    PanelRightOpen,
    Plus,
    Redo2,
    RectangleHorizontal,
    Save,
    ScanLine,
    Settings2,
    Sigma,
    Square,
    Sun,
    Trash2,
    Undo2,
    X,
  } from 'lucide-svelte';
  import PaneResizer from './lib/components/PaneResizer.svelte';
  import { loadPaneSizes, savePaneSizes, type Pane, type PaneSizes } from './lib/resize/panes';
  import InspectorChoice from './lib/components/inspector/InspectorChoice.svelte';
  import InspectorExpressionSource from './lib/components/inspector/InspectorExpressionSource.svelte';
  import InspectorRow from './lib/components/inspector/InspectorRow.svelte';
  import InspectorSection from './lib/components/inspector/InspectorSection.svelte';
  import InspectorSelect from './lib/components/inspector/InspectorSelect.svelte';
  import IconButton from './lib/components/IconButton.svelte';
  import Timeline from './lib/components/Timeline.svelte';
  import SvgScene from './lib/renderers/svelte-flow/SvgScene.svelte';
  import { layoutInlineNotation } from './lib/engine/layout/notation';
  import WorkspaceCanvas from './lib/renderers/svelte-flow/WorkspaceCanvas.svelte';
  import { format, isRelation, parse, ungroup, walk } from './lib/engine/mathematics/expression';
  import { evaluationLabel, manualQuantity } from './lib/engine/mathematics/evaluation';
  import {
    connectWorkspace,
    removeWorkspaceObjects,
    setSpatialBinding,
  } from './lib/workspace/connections';
  import { vacantInput } from './lib/workspace/signals';
  import { semanticLabel } from './lib/engine/mathematics/semantics';
  import {
    beginDerivation,
    branchColor,
    branchOf,
    branchOutput,
    legacyChange,
    mainBranch,
    projectionAnchor,
    recordStep,
    solutionBranches,
    stepAt,
    stepPath,
    type DerivationStep,
  } from './lib/workspace/derivations';
  import { actionsFor, traceRule, type RuleRequest } from './lib/engine/transformations/registry';
  import { halveRectangleDimensions } from './lib/engine/spatial/spatial';
  import { rewrite } from './lib/engine/transformations/transform';
  import { deserialize, openLocal, saveLocal } from './lib/stores/storage';
  import {
    arithmeticConnectionLabel,
    demoProject,
    derivationScene,
    navigationScene,
    selectedExpression,
    sourceText,
    workspaceScene,
    type ExpressionItem,
    type Project,
    type SpatialItem,
    type VisualItem,
    type WorkspaceItem,
  } from './lib/workspace/project';
  import { expressionCharacter } from './lib/workspace/keyboard';
  import {
    collectionIds,
    playbackPlan,
    samplePlayback,
    type MathSelection,
    type PlaybackFocus,
    type PlaybackFrame,
    type PlaybackMode,
    type PlaybackScope,
    type PlaybackStep,
  } from './lib/workspace/timeline';
  import type { CrossTileDrop, CrossTilePreview } from './lib/renderers/svelte-flow/mathInteraction';
  import type { Point } from './lib/engine/scene/model';
  import type { Easing } from './lib/engine/animation/animation';

  const spatialTools = [
    { kind: 'rectangle', name: 'Rectangle', icon: RectangleHorizontal, sample: 'A=hb' },
    { kind: 'graph', name: 'Graph', icon: ChartNoAxesCombined, sample: 'y=x^2-4x+3' },
    { kind: 'number-line', name: 'Number line', icon: ScanLine, sample: '3/2' },
    { kind: 'blocks', name: 'Arithmetic blocks', icon: Boxes, sample: '3+4' },
    { kind: 'fraction-bar', name: 'Fraction bar', icon: Divide, sample: '3/4' },
    { kind: 'fraction-circle', name: 'Fraction circle', icon: Circle, sample: '3/4' },
    { kind: 'square', name: 'Square', icon: Square, sample: 'b^2' },
    { kind: 'circle', name: 'Circle', icon: Circle },
    { kind: 'plane', name: 'Coordinate plane', icon: Grid2X2 },
    { kind: 'algebra-area', name: 'Algebraic area', icon: Grid2X2, sample: '(a+b)^2' },
  ];

  function initial(): { project: Project; loaded: boolean; error: string } {
    try {
      const saved = openLocal();
      if (saved) return { project: saved, loaded: true, error: '' };
    } catch {
      return {
        project: demoProject(),
        loaded: false,
        error: 'The saved workspace could not be opened.',
      };
    }
    return { project: demoProject(), loaded: false, error: '' };
  }

  const startup = initial();
  const firstItem = startup.project.items[0];
  const offsetAxes = ['x', 'y'] as const;
  let project = $state.raw(startup.project);
  let undoStack = $state.raw<Project[]>([]);
  let redoStack = $state.raw<Project[]>([]);
  let selection = $state<string[]>(firstItem ? [firstItem.id] : []);
  let symbol = $state<string>();
  let views = $state.raw<Record<string, MathSelection>>(startup.project.views ?? {});
  let invalidDrafts = $state.raw<ReadonlyMap<string, string>>(new Map<string, string>());
  const invalidSources = $derived(new Set(invalidDrafts.keys()));
  let commitAnimation = $state.raw<{
    tile: string;
    step: string;
    trace: NonNullable<VisualItem['committedTrace']>;
  }>();
  let mode = $state<PlaybackMode>('active');
  let scope = $state<PlaybackScope>('workspace');
  let restartOnSettingsChange = $state(false);
  let participants = $state.raw<Record<string, string[]>>({});
  let speed = $state(1);
  let explanations = $state(true);
  let previewing = $state(
    startup.project.previewTime !== undefined || (!startup.loaded && startup.project.clips.length > 0),
  );
  let dark = $state(localStorage.getItem('axiom.theme') === 'dark');
  const compact = window.matchMedia('(max-width: 590px)').matches;
  let leftOpen = $state(!compact);
  let dimensionTarget = $state.raw<{ id: string; key: string; trigger: HTMLButtonElement }>();
  let dimensionInput = $state<HTMLTextAreaElement>();
  let dimensionDraft = $state('');
  let dimensionError = $state('');
  let formulaTarget = $state.raw<{
    id: string;
    output: string;
    side: FormulaSide;
    trigger: HTMLButtonElement;
  }>();
  let formulaSidebar = $state<HTMLDivElement>();
  let rightOpen = $state(!compact);
  let timelineClosed = $state(false);
  const paneSizes = $state(loadPaneSizes());
  const panePreview = $state<PaneSizes>({});
  let workspacePane = $state<HTMLElement>();
  let inspectorPane = $state<HTMLElement>();
  let timelinePane = $state<HTMLDivElement>();

  function paneSize(pane: Pane) {
    const size = panePreview[pane] ?? paneSizes[pane];
    return size === undefined ? undefined : size + 'px';
  }

  function finishPaneResize(pane: Pane, size?: number) {
    delete panePreview[pane];
    if (size === undefined) return;
    paneSizes[pane] = size;
    savePaneSizes(paneSizes);
  }

  let showShapes = $state(false);
  let showGeometry = $state(false);
  let showFiles = $state(false);
  let time = $state(
    startup.project.previewTime ?? (startup.loaded ? playbackPlan(startup.project).duration : 1.5),
  );
  let playing = $state(false);
  let direction: 1 | -1 = 1;
  let playbackRun = 0;
  let playbackBoundary: number | undefined;
  let playbackFocus = $state.raw<PlaybackFocus>();

  let frame = 0;
  let lastTimestamp: number | undefined;
  let operationChoice = $state('simplify');
  let argument = $state('');
  let easing = $state<Easing>('ease-in-out');
  let stepDuration = $state(1.25);
  let notice = $state(startup.error);
  let savedStatus = $state(startup.loaded ? 'Saved locally' : 'Local workspace');
  let statusKind = $state<'neutral' | 'error' | 'valid' | 'invalid' | 'unverified'>('neutral');
  let draft = $state('');
  let dirty = $state(false);
  let fitRequest = $state(0);
  let centerRequest = $state<{ x: number; y: number; request: number; preserveZoom?: boolean }>();
  let sourceInput = $state<HTMLTextAreaElement>();
  let fileInput: HTMLInputElement;

  const selections = $derived.by(() =>
    Object.fromEntries<MathSelection>(
      project.items.flatMap((item) => {
        if (item.kind !== 'expression') return [];
        const derivation = item.derivation ?? beginDerivation(item.expressions);
        const remembered = views[item.id];
        const branches = solutionBranches(derivation);
        const branch =
          branches.find((branch) => branch.id === remembered?.branch) ??
          branchOf(derivation, derivation.head);
        const path = stepPath(derivation, branch.tip);
        const step = path.find((step) => step.id === remembered?.step) ?? stepAt(derivation, branch.tip);
        return [[item.id, { tile: item.id, branch: branch.id, step: step.id } satisfies MathSelection]];
      }),
    ),
  );
  const focusedExpression = $derived.by(() => {
    const item = project.items.find((item) => item.id === selection[0]);
    if (item?.kind === 'expression') return item.id;
    return item?.spec.expressionId ?? project.items.find((item) => item.kind === 'expression')?.id;
  });
  const plan = $derived(
    playbackPlan(project, {
      mode: scope === 'branch' ? 'active' : mode,
      focusedExpression: scope === 'branch' ? focusedExpression : undefined,
      selections,
      participants,
      duration: stepDuration,
      easing,
    }),
  );
  const duration = $derived(plan.duration);
  const activeSteps = $derived(
    previewing ? plan.steps.filter((step) => time >= step.start && time < step.end) : [],
  );
  const playingBranches = $derived(
    playing ? plan.runs.filter((run) => time >= run.start && time < run.end) : [],
  );
  const presenting = $derived(
    playing
      ? [
          ...new Set([
            ...playingBranches.flatMap((run) => collectionIds(project, run.objectId, run.branch.id)),
            ...activeSteps
              .filter((step) => !step.state)
              .flatMap((step) => collectionIds(project, step.objectId)),
          ]),
        ]
      : [],
  );
  const visuals = $derived.by(() => {
    const legacyEnd = Math.max(0, ...plan.clips.map((clip) => clip.start + clip.duration));
    const { samples, displayed: expressionFrames } = previewing
      ? samplePlayback(plan, time, matchMedia('(prefers-reduced-motion: reduce)').matches)
      : { samples: new Map<string, PlaybackFrame[]>(), displayed: new Map<string, PlaybackFrame>() };
    const base = workspaceScene(
      project,
      time,
      plan.clips,
      previewing && time < legacyEnd ? 'timeline' : 'committed',
      samples,
      selections,
      expressionFrames,
      invalidSources,
    );
    return base.map((visual) => {
      const item = visual.item;
      if (item.kind !== 'expression') return visual;
      const mathSelection = selections[item.id];
      const branches = playingBranches
        .filter((run) => run.objectId === item.id)
        .map((run) => run.branch.id);
      const frame = expressionFrames.get(item.id);
      const committedTrace =
        commitAnimation?.tile === item.id &&
        commitAnimation.step === mathSelection?.step &&
        item.derivation?.head === commitAnimation.step
          ? commitAnimation.trace
          : undefined;
      if (!frame || visual.geometry) {
        return {
          ...visual,
          mathSelection,
          timeline: visual.geometry ? !!frame : (visual.timeline ?? false),
          committedTrace,
          playingBranches: branches,
          legacyInteractive: visual.timeline && !playing,
        };
      }

      function display(expression: ExpressionItem, frame: PlaybackFrame, branchName?: string) {
        if (frame.navigation && frame.from) {
          const scene = navigationScene(expression, frame.from, frame.state, frame.progress);
          return {
            ...scene,
            explanation: explanations ? 'Return to ' + branchName + '’s starting state.' : undefined,
          };
        }
        return derivationScene(expression, frame, explanations);
      }

      const frames = samples.get(item.id) ?? [];
      const names = new Map(
        plan.runs.filter((run) => run.objectId === item.id).map((run) => [run.branch.id, run.branch]),
      );
      if (mode === 'parallel' && frames.length > 1) {
        const comparisons = frames.flatMap((frame) => {
          const branch = names.get(frame.branch);
          return branch
            ? [
                {
                  id: branch.id,
                  name: branch.name,
                  color: branchColor(branch.color),
                  scene: display(item, frame, branch.name),
                },
              ]
            : [];
        });
        return { ...visual, timeline: true, comparisons, mathSelection, playingBranches: branches };
      }
      return {
        ...visual,
        scene: display(item, frame, names.get(frame.branch)?.name),
        timeline: true,
        mathSelection,
        playingBranches: branches,
      };
    });
  });
  const canAdvance = $derived(plan.steps.some((step) => step.end > time));
  const selected = $derived(project.items.find((item) => item.id === selection[0]));
  const selectedMath = $derived(selected?.kind === 'expression' ? selected : undefined);
  const mathView = $derived(selectedMath && selections[selectedMath.id]);
  const selectedStep = $derived(
    selectedMath?.derivation ? stepAt(selectedMath.derivation, mathView?.step) : undefined,
  );
  const selectedExpressions = $derived(selectedStep?.expressions ?? selectedMath?.expressions);
  const offered = $derived.by(() => {
    const expression =
      selectedExpressions?.find((line) => symbol && walk(line).some((part) => part.id === symbol)) ??
      selectedExpressions?.[0];
    if (!expression) return [];
    return actionsFor(
      expression,
      symbol && walk(expression).some((node) => node.id === symbol) ? symbol : expression.id,
    ).filter(
      (action) =>
        !['normalize', 'consume-shift', 'compensate-left', 'compensate-right'].includes(action.id),
    );
  });
  const operation = $derived(
    operationChoice === 'Propose rewrite' || offered.some((action) => action.id === operationChoice)
      ? operationChoice
      : (offered[0]?.id ?? 'Propose rewrite'),
  );
  const selectedVisual = $derived(visuals.find((visual) => visual.item.id === selected?.id));
  const dimensionPanel = $derived.by(() => {
    const target = dimensionTarget;
    const geometry = selectedVisual?.geometry;
    if (
      !target ||
      !geometry ||
      selection.length !== 1 ||
      selected?.id !== target.id ||
      selectedVisual?.timeline ||
      geometry.linked.has(target.key)
    )
      return;
    const field = geometry.definition.fields.find((entry) => entry.key === target.key);
    const entry = geometry.state.dimensions[target.key];
    if (!field || !entry) return;
    const suffix =
      entry.text && entry.unit !== '1' && entry.unit !== geometry.state.baseUnit ? ' ' + entry.unit : '';
    return { field, source: entry.text + suffix };
  });
  const dimensionSource = $derived(dimensionPanel?.source ?? '');
  const dimensionIdentity = $derived(dimensionTarget && dimensionTarget.id + ':' + dimensionTarget.key);

  $effect(() => {
    if (dimensionTarget && !dimensionPanel) dimensionTarget = undefined;
  });

  $effect(() => {
    dimensionIdentity;
    selectedStep?.id;
    dimensionDraft = dimensionSource;
    dimensionError = '';
  });
  const formulaPanel = $derived.by(() => {
    const target = formulaTarget;
    const geometry = selectedVisual?.geometry;
    if (!target || !geometry || selected?.id !== target.id || selectedVisual?.timeline) return;
    const output = geometry.outputs.find((entry) => entry.definition.key === target.output);
    return output ? { target, geometry, output } : undefined;
  });

  $effect(() => {
    if (
      formulaTarget &&
      (!leftOpen || selection.length !== 1 || selection[0] !== formulaTarget.id || !formulaPanel)
    ) {
      formulaTarget = undefined;
    }
  });
  const selectedGlyph = $derived(
    symbol && selectedVisual?.scene.elements.find((element) => element.owner === symbol),
  );
  const expressionItems = $derived(
    project.items.filter((item): item is ExpressionItem => item.kind === 'expression'),
  );

  $effect(() => {
    const rejected = selection[0] && invalidDrafts.get(selection[0]);
    draft = rejected ?? selectedExpressions?.map((line) => format(line)).join('\n') ?? '';
    dirty = rejected !== undefined;
  });

  onDestroy(stop);

  function clearInvalidDraft(id: string) {
    if (invalidDrafts.has(id))
      invalidDrafts = new Map([...invalidDrafts].filter(([tile]) => tile !== id));
  }

  function newId(): string {
    return crypto.randomUUID();
  }

  function workspaceSnapshot(): Project {
    return { ...project, views: { ...selections }, previewTime: previewing ? time : undefined };
  }

  function persist(snapshot = project) {
    try {
      saveLocal(snapshot);
      savedStatus = 'Saved locally';
    } catch {
      notify('Browser storage is unavailable. Export this workspace to keep a copy.', 'error');
    }
  }

  function notify(message: string, kind: typeof statusKind = 'neutral') {
    notice = message;
    statusKind = kind;
  }

  function commit(next: Project, { goToEnd = false, preservePlayback = false } = {}) {
    if (next === project) return;
    if (!preservePlayback) {
      stop();
      commitAnimation = undefined;
    }
    undoStack = [...undoStack.slice(-79), project];
    redoStack = [];
    const remembered = Object.fromEntries(
      Object.entries(views).filter(([id]) => next.items.some((item) => item.id === id)),
    );
    project = {
      ...next,
      views: Object.keys(remembered).length ? remembered : undefined,
      previewTime: undefined,
    };
    const end = duration;
    if (goToEnd || time > end) time = end;
    selection = selection.filter((id) => next.items.some((item) => item.id === id));
    persist();
  }

  function undo() {
    const previous = undoStack.at(-1);
    if (!previous) return;
    redoStack = [...redoStack, project];
    undoStack = undoStack.slice(0, -1);
    project = previous;
    selection = selection.filter((id) => project.items.some((item) => item.id === id));
    symbol = undefined;
    stop();
    commitAnimation = undefined;
    views = project.views ?? {};
    invalidDrafts = new Map<string, string>();
    time = duration;
    persist();
    notify('Change undone.');
  }

  function redo() {
    const next = redoStack.at(-1);
    if (!next) return;
    undoStack = [...undoStack, project];
    redoStack = redoStack.slice(0, -1);
    project = next;
    selection = selection.filter((id) => project.items.some((item) => item.id === id));
    symbol = undefined;
    stop();
    commitAnimation = undefined;
    views = project.views ?? {};
    invalidDrafts = new Map<string, string>();
    time = duration;
    persist();
    notify('Change restored.');
  }

  function pause() {
    playbackRun++;
    playing = false;
    lastTimestamp = undefined;
    playbackFocus = undefined;
    cancelAnimationFrame(frame);
  }

  function stop() {
    pause();
    previewing = false;
  }

  function seek(value: number) {
    pause();
    commitAnimation = undefined;
    previewing = true;
    time = Math.max(0, Math.min(duration, value));
  }

  function advance(timestamp: number) {
    if (!playing) return;
    if (lastTimestamp !== undefined) {
      const boundary = playbackBoundary ?? (direction === 1 ? duration : 0);
      const elapsed = ((timestamp - lastTimestamp) / 1000) * speed;
      time = direction === 1 ? Math.min(boundary, time + elapsed) : Math.max(boundary, time - elapsed);
      if (time === boundary) {
        pause();
        return;
      }
    }

    lastTimestamp = timestamp;
    frame = requestAnimationFrame(advance);
  }

  function startPlayback(start: number, request: 1 | -1, boundary?: number) {
    pause();
    commitAnimation = undefined;
    time = start;
    direction = request;
    playbackBoundary = boundary;
    previewing = true;
    playing = true;
    const step = plan.steps.find((step) => start >= step.start && start < step.end);
    if (step && !step.state && !plan.runs.length) {
      const ids = new Set(collectionIds(project, step.objectId));
      const snapshot = (time: number) =>
        workspaceScene(project, time, plan.clips).filter(({ item }) => ids.has(item.id));
      const run = playbackRun;
      playbackFocus = {
        from: snapshot(step.start),
        to: snapshot(step.end),
        complete: () => {
          if (playing && run === playbackRun) frame = requestAnimationFrame(advance);
        },
      };
    } else {
      frame = requestAnimationFrame(advance);
    }
  }

  function onPlaybackSettingsChange(scheduleChanged = false) {
    if (restartOnSettingsChange && duration && (playing || previewing)) {
      startPlayback(direction === 1 ? 0 : duration, direction);
      return;
    }
    if (scheduleChanged) {
      if (playing && duration) startPlayback(Math.min(time, duration), direction);
      else if (previewing) seek(time);
      else time = Math.min(time, duration);
    }
  }

  function play(request: 1 | -1) {
    if (!duration) return;
    if (playing && (request === direction || request === 1)) {
      pause();
      return;
    }
    const position = previewing ? time : request === 1 ? 0 : duration;
    const start =
      request === 1 && position >= duration ? 0 : request === -1 && position <= 0 ? duration : position;
    startPlayback(start, request);
  }

  function bringIntoView(item: ExpressionItem) {
    const card = document.querySelector<HTMLElement>(`[data-testid="object-${CSS.escape(item.id)}"]`);
    const bounds = card?.closest('.canvas')?.getBoundingClientRect();
    const box = card?.getBoundingClientRect();
    if (
      !bounds ||
      !box ||
      box.right < bounds.left + 30 ||
      box.left > bounds.right - 30 ||
      box.bottom < bounds.top + 24 ||
      box.top > bounds.bottom - 24 ||
      (box.width < bounds.width - 20 && (box.left < bounds.left || box.right > bounds.right)) ||
      (box.height < bounds.height - 20 && (box.top < bounds.top || box.bottom > bounds.bottom))
    ) {
      centerRequest = {
        x: item.position.x + (item.dimensions?.width ?? 318) / 2,
        y: item.position.y + (item.dimensions?.height ?? 140) / 2,
        request: performance.now(),
        preserveZoom: true,
      };
    }
  }

  function browseMathStep(id: string, step?: string, branchId?: string, pan = false) {
    const item = expressionItems.find((candidate) => candidate.id === id);
    if (!item) return;
    stop();
    commitAnimation = undefined;
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    const current = selections[id];
    const branch =
      solutionBranches(derivation).find((branch) => branch.id === (branchId ?? current?.branch)) ??
      branchOf(derivation, step ?? derivation.head);
    const state = stepAt(derivation, step ?? branch.tip);
    views = { ...views, [id]: { tile: id, step: state.id, branch: branch.id } };
    selection = [id];
    symbol = undefined;
    const timing = plan.runs.find((run) => run.objectId === id && run.branch.id === branch.id);
    const target =
      timing?.steps.find((entry) => entry.state?.id === state.id) ??
      plan.tracks
        .find((track) => track.id === id)
        ?.lanes.flatMap((lane) => lane.steps)
        .find((entry) => entry.state?.id === state.id);
    time = Math.min(duration, target?.end ?? timing?.start ?? 0);
    if (pan) bringIntoView(item);
  }

  function playClip(step: PlaybackStep) {
    if (step.state) {
      browseMathStep(step.objectId, step.state.id, step.branch, true);
      return;
    }
    if (scope === 'branch' && focusedExpression !== step.objectId) {
      setFocus([step.objectId]);
      const focusedStep = plan.steps.find((candidate) => candidate.id === step.id);
      if (focusedStep) startPlayback(focusedStep.start, 1, focusedStep.end);
      return;
    }
    startPlayback(step.start, 1, step.end);
  }

  function playNext() {
    const current = plan.steps.find((step) => step.end > time);
    if (!current) return;
    if (current.state) seek(current.end);
    else startPlayback(Math.max(time, current.start), 1, current.end);
  }

  function previous() {
    const boundary = plan.steps.findLast((step) => step.end < time - 0.001)?.end ?? 0;
    seek(boundary);
  }

  function commitStep(
    item: ExpressionItem,
    base: string,
    changes: DerivationStep['changes'],
    groupLabel?: string,
    replacement?: ExpressionItem['expressions'],
    unit?: UnitId,
  ) {
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    let next = derivation;
    let parent = base;
    let branch = selections[item.id]?.branch;
    const id = newId();
    const group = groupLabel ? { id, label: groupLabel } : undefined;
    if (group) {
      for (const entry of changes) {
        next = recordStep(next, parent, newId(), [entry], branch, group, undefined, { unit });
        parent = next.head;
        branch = branchOf(next, parent).id;
      }
    } else {
      next = recordStep(next, base, id, changes, branch, undefined, replacement, { unit });
    }
    if (next === derivation) return;
    const step = stepAt(next);
    views = {
      ...views,
      [item.id]: { tile: item.id, branch: branchOf(next, step.id).id, step: step.id },
    };
    const timings = { ...project.transitions?.[item.id] };
    for (const entry of next.steps.slice(derivation.steps.length))
      timings[entry.id] = { duration: stepDuration, easing };
    commit(
      {
        ...project,
        transitions: { ...project.transitions, [item.id]: timings },
        clips: replacement
          ? project.clips.filter((clip) => clip.objectId !== item.id || clip.line < replacement.length)
          : project.clips,
        items: project.items.map((current) =>
          current.id === item.id
            ? { ...item, expressions: step.expressions, derivation: next, pendingEntry: false }
            : current,
        ),
      },
      { goToEnd: true },
    );
    commitAnimation = {
      tile: item.id,
      step: step.id,
      trace: { before: stepAt(derivation, base).expressions, changes, replacement },
    };
    const verdict = changes.at(-1)?.change.verdict;
    if (verdict) notify(verdict.reason, verdict.status);
  }

  function runMathAction(
    id: string,
    base: string,
    line: number,
    request: RuleRequest,
  ): string | undefined {
    const item = expressionItems.find((candidate) => candidate.id === id);
    if (!item) return 'The expression is unavailable.';

    try {
      const derivation = item.derivation ?? beginDerivation(item.expressions);
      const step = derivation.steps.find((candidate) => candidate.id === base);
      if (!step?.expressions[line]) return 'This solution step is unavailable.';
      const expression = step.expressions[line];
      const trace = traceRule(expression, request);
      const result = visuals.find((visual) => visual.item.id === item.id)?.signal?.result;
      const unit =
        !step.unit &&
        line === 0 &&
        result?.state === 'resolved' &&
        trace.every((change) => change.proof !== 'modification' && change.proof !== 'unverified')
          ? result.unit
          : undefined;
      const label =
        trace.length > 1
          ? (actionsFor(expression, request.source).find((offer) => offer.id === request.rule)?.name ??
            trace[0]?.label)
          : undefined;
      commitStep(
        item,
        base,
        trace.map((change) => ({ line, change })),
        label,
        undefined,
        unit,
      );
    } catch (error) {
      return error instanceof Error ? error.message : 'The transformation could not be applied.';
    }
    return undefined;
  }

  function inspectSubstitution(drop: CrossTileDrop): CrossTilePreview | undefined {
    return previewCrossTileSubstitution(expressionItems, drop);
  }

  function applySubstitution(preview: CrossTilePreview): string | undefined {
    const current = inspectSubstitution(preview.drop);
    const item = expressionItems.find((expression) => expression.id === preview.drop.targetTile);
    const step =
      item &&
      (item.derivation ?? beginDerivation(item.expressions)).steps.find(
        (entry) => entry.id === preview.drop.targetStep,
      );
    if (
      !current ||
      !item ||
      !step ||
      current.change.before !== preview.change.before ||
      format(current.change.after) !== format(preview.change.after)
    )
      return 'The substitution source or target changed.';
    const line = step.expressions.indexOf(current.change.before);
    commitStep(item, step.id, [{ line, change: current.change }]);
    setFocus([item.id]);
    return undefined;
  }

  function activateMathBranch(id: string, branch: string) {
    browseMathStep(id, undefined, branch, true);
  }

  function renameBranch(id: string, branch: string, name: string) {
    const item = expressionItems.find((item) => item.id === id);
    if (!item || !name.trim()) return;
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    const branches = solutionBranches(derivation);
    if (branches.find((entry) => entry.id === branch)?.name === name.trim()) return;
    const updated = {
      ...derivation,
      branches: branches.map((entry) => (entry.id === branch ? { ...entry, name: name.trim() } : entry)),
    };
    commit({
      ...project,
      items: project.items.map((current) =>
        current.id === id ? { ...item, derivation: updated } : current,
      ),
    });
  }

  function pinState(id: string, branch: string, step: string) {
    const item = expressionItems.find((item) => item.id === id);
    if (!item?.derivation) return;
    const pins = item.derivation.pins ?? [];
    if (pins.some((pin) => pin.step === step && pin.branch === branch)) return;
    const pin = { id: newId(), branch, step, name: 'Pinned ' + (pins.length + 1) };
    const derivation = { ...item.derivation, pins: [...pins, pin] };
    commit({
      ...project,
      items: project.items.map((current) => (current.id === id ? { ...item, derivation } : current)),
    });
  }

  function updateTransition(duration: number) {
    if (!selectedMath || !selectedStep?.parent || !Number.isFinite(duration)) return;
    const id = selectedMath.id;
    const step = selectedStep.id;
    const transitions = project.transitions?.[id] ?? {};
    commit({
      ...project,
      transitions: {
        ...project.transitions,
        [id]: {
          ...transitions,
          [step]: {
            duration: Math.min(20, Math.max(0.1, duration)),
            easing: transitions[step]?.easing ?? easing,
          },
        },
      },
    });
  }

  function resizeMath(id: string, width: number, height: number, position: Point) {
    const item = project.items.find((candidate) => candidate.id === id);
    if (!item || !Number.isFinite(width) || !Number.isFinite(height)) return;
    const dimensions = {
      width: Math.max(170, Math.min(1600, Math.round(width))),
      height: Math.max(125, Math.min(1200, Math.round(height))),
    };
    if (
      item.dimensions?.width === dimensions.width &&
      item.dimensions.height === dimensions.height &&
      item.position.x === position.x &&
      item.position.y === position.y
    )
      return;
    commit(
      {
        ...project,
        items: project.items.map((current) =>
          current.id === id ? { ...item, dimensions, position } : current,
        ),
      },
      { preservePlayback: true },
    );
  }

  function resizeGeometry(id: string, scale: number) {
    commit(
      {
        ...project,
        items: project.items.map((item) =>
          item.id === id && item.kind === 'expression' ? { ...item, geometryScale: scale } : item,
        ),
      },
      { preservePlayback: true },
    );
  }

  function toggleStructure(id: string) {
    commit(
      {
        ...project,
        items: project.items.map((item) =>
          item.id === id && item.kind === 'expression'
            ? { ...item, structureExpanded: !item.structureExpanded }
            : item,
        ),
      },
      { preservePlayback: true },
    );
  }

  function assignVariable(id: string, name: string, input: HTMLInputElement) {
    const item = expressionItems.find((candidate) => candidate.id === id);
    if (!item) return;
    const text = input.value.trim();
    const previous = item.manualBindings?.[name];
    if (text === (previous ?? '')) return;

    try {
      if (text && !manualQuantity(text)) throw new Error('Enter a finite numerical value.');
      const manualBindings = { ...item.manualBindings };
      if (text) manualBindings[name] = text;
      else delete manualBindings[name];
      commit({
        ...project,
        items: project.items.map((current) =>
          current.id === id ? { ...item, manualBindings } : current,
        ),
      });
      notice = '';
    } catch (error) {
      input.value = previous ?? '';
      notify(error instanceof Error ? error.message : 'Enter a finite numerical value.', 'error');
    }
  }

  function setFocus(ids: string[]) {
    selection = ids;
    if (!playing || scope === 'branch') {
      stop();
      const [id] = ids;
      if (ids.length === 1 && id) {
        const view = selections[id];
        const run =
          view && plan.runs.find((run) => run.objectId === view.tile && run.branch.id === view.branch);
        if (run) time = run.steps.find((step) => step.state?.id === view.step)?.end ?? run.start;
      }
    }
    symbol = undefined;
    notice = '';
  }

  function choose(item: WorkspaceItem, toggle = false) {
    if (toggle) {
      setFocus(
        selection.includes(item.id) ? selection.filter((id) => id !== item.id) : [...selection, item.id],
      );
      return;
    }
    setFocus([item.id]);
  }

  function focusSymbol(id: string, owner: string) {
    selection = [id];
    symbol = owner;
    notice = '';
  }

  function placement(): Point {
    if (!project.items.length) return { x: 0, y: 0 };
    const row = Math.max(...project.items.map((item) => item.position.y));
    const right = Math.max(...project.items.map((item) => item.position.x));
    return { x: right + 395, y: Math.min(row, 191) };
  }

  function makeExpression(source: string, position: Point, name = 'Expression'): ExpressionItem {
    const id = newId();
    return { id, name, kind: 'expression', position, expressions: [parse(source, id)] };
  }

  async function addExpression() {
    const item = { ...makeExpression('x+1', placement()), pendingEntry: true };
    commit({ ...project, items: [...project.items, item] });
    setFocus([item.id]);
    centerRequest = { x: item.position.x + 152, y: item.position.y + 75, request: Date.now() };
    rightOpen = true;
    await tick();
    sourceInput?.select();
    sourceInput?.focus();
  }

  function addGeometry(shape: ShapeId) {
    const item = geometryItem(shape, newId(), placement());
    commit({ ...project, items: [...project.items, item] });
    setFocus([item.id]);
    centerRequest = { x: item.position.x + 175, y: item.position.y + 150, request: Date.now() };
    showGeometry = false;
  }

  function commitDomainStep(item: ExpressionItem, updated: ExpressionItem) {
    if (updated === item || !updated.derivation) return;
    const step = stepAt(updated.derivation);
    views = {
      ...views,
      [item.id]: { tile: item.id, branch: branchOf(updated.derivation, step.id).id, step: step.id },
    };
    commit(
      {
        ...project,
        items: project.items.map((entry) => (entry.id === item.id ? updated : entry)),
        transitions: {
          ...project.transitions,
          [item.id]: {
            ...project.transitions?.[item.id],
            [step.id]: { duration: stepDuration, easing },
          },
        },
      },
      { goToEnd: true },
    );
  }

  function applyGeometry(id: string, edit: GeometryEdit, output?: string): string | undefined {
    const item = expressionItems.find((entry) => entry.id === id);
    if (!item?.derivation) return;
    const view = selections[id];
    try {
      commitDomainStep(
        item,
        recordGeometry(
          item,
          view?.step ?? item.derivation.head,
          edit,
          newId(),
          view?.branch,
          output,
          visuals.find((entry) => entry.item.id === id)?.geometry,
        ),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Cannot change geometry.';
      notify(message, 'error');
      return message;
    }
    return undefined;
  }

  function selectGeometryDimension(id: string, key: string, trigger: HTMLButtonElement, edit: boolean) {
    if (selection.length !== 1 || selection[0] !== id) setFocus([id]);
    formulaTarget = undefined;
    rightOpen = true;
    const target = { id, key, trigger };
    dimensionTarget = target;
    if (edit) {
      void focusDimensionEditor();
    } else {
      void tick().then(() => {
        if (dimensionTarget === target) dimensionInput?.scrollIntoView({ block: 'nearest' });
      });
    }
  }

  async function focusDimensionEditor(firstKey?: string) {
    const target = dimensionTarget;
    rightOpen = true;
    await tick();
    if (!dimensionInput || !dimensionPanel || dimensionTarget !== target) return;

    dimensionInput.focus();
    if (firstKey === undefined) {
      const end = dimensionInput.value.length;
      dimensionInput.setSelectionRange(end, end);
      return;
    }

    dimensionDraft = firstKey;
    dimensionError = '';
    await tick();
    dimensionInput?.setSelectionRange(firstKey.length, firstKey.length);
  }

  function commitDimensionEdit() {
    if (!dimensionTarget || !dimensionPanel || dimensionDraft === dimensionSource) return;
    dimensionError =
      applyGeometry(dimensionTarget.id, {
        kind: 'dimension-source',
        key: dimensionTarget.key,
        text: dimensionDraft,
      }) ?? '';
    if (!dimensionError) dimensionDraft = dimensionSource;
  }

  function cancelDimensionEdit() {
    dimensionDraft = dimensionSource;
    dimensionError = '';
    dimensionTarget?.trigger.focus();
  }

  function openGeometryFormula(
    id: string,
    output: string,
    side: FormulaSide,
    trigger: HTMLButtonElement,
  ) {
    if (formulaTarget?.id === id && formulaTarget.output === output && formulaTarget.side === side) {
      closeGeometryFormula();
      return;
    }

    if (selection.length !== 1 || selection[0] !== id) setFocus([id]);
    leftOpen = true;
    dimensionTarget = undefined;
    formulaTarget = { id, output, side, trigger };
    void tick().then(() => {
      if (formulaTarget?.trigger === trigger)
        formulaSidebar?.querySelector<HTMLButtonElement>('button')?.focus();
    });
  }

  function closeGeometryFormula() {
    const trigger = formulaTarget?.trigger;
    formulaTarget = undefined;
    trigger?.focus();
  }

  function applyGeometryFormula(
    id: string,
    output: string,
    side: FormulaSide,
    action: GeometryFormulaAction,
  ): string | undefined {
    const item = expressionItems.find((entry) => entry.id === id);
    const geometry = visuals.find((entry) => entry.item.id === id)?.geometry;
    if (!item?.derivation || !geometry) return 'Geometry is unavailable.';
    const view = selections[id];
    try {
      commitDomainStep(
        item,
        recordGeometryFormula(
          item,
          geometry,
          view?.step ?? item.derivation.head,
          output,
          side,
          action,
          newId(),
          view?.branch,
        ),
      );
    } catch (error) {
      return error instanceof Error ? error.message : 'The transformation could not be verified.';
    }
    return undefined;
  }

  function inspectGeometry(id: string) {
    setFocus([id]);
    rightOpen = true;
  }

  function updateGeometryView(id: string, settings: GeometryPresentation) {
    commit(
      {
        ...project,
        items: project.items.map((item) =>
          item.id === id && item.kind === 'expression' ? { ...item, geometryView: settings } : item,
        ),
      },
      { preservePlayback: true },
    );
  }

  function convertExpressionUnit(written: string) {
    const item = selectedMath;
    const unit = findUnit(written);
    if (!item?.derivation || !unit) return;
    const view = selections[item.id];
    try {
      commitDomainStep(
        item,
        recordMeasurementConversion(
          item,
          view?.step ?? item.derivation.head,
          newId(),
          unit.id,
          view?.branch,
        ),
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Cannot convert the measurement.', 'error');
    }
  }

  function openGeometryCalculation(id: string, key: string, target?: { text: string; unit: UnitId }) {
    const geometry = visuals.find((visual) => visual.item.id === id)?.geometry;
    const output = geometry?.outputs.find((entry) => entry.definition.key === key);
    if (!geometry || !output) return;
    try {
      const item = geometryCalculation(geometry, output, newId(), placement(), target);
      commit({ ...project, items: [...project.items, item] });
      setFocus([item.id]);
      rightOpen = true;
      centerRequest = { x: item.position.x + 152, y: item.position.y + 75, request: Date.now() };
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Cannot construct this calculation.', 'error');
    }
  }

  function addSpatial(tool: (typeof spatialTools)[number]) {
    const position = placement();
    let expression =
      (tool.sample || tool.kind === 'plane') && !selectedVisual?.geometry ? selectedMath : undefined;
    const id = newId();
    const added: WorkspaceItem[] = [];
    const parameters: Record<string, number> = tool.kind === 'rectangle' ? { b: 8, h: 6 } : {};

    if (tool.sample && (!expression || tool.kind === 'algebra-area')) {
      expression = makeExpression(
        tool.sample,
        position,
        tool.kind === 'graph' ? 'Function' : 'Expression',
      );
      added.push(expression);
    }

    const item: SpatialItem = {
      id,
      name: tool.name,
      kind: 'spatial',
      position: expression && added.length ? { ...position, y: position.y + 182 } : position,
      spec: {
        kind: tool.kind,
        parameters,
        expressionId: expression?.id,
        followWrittenDenominator: ['fraction-bar', 'fraction-circle'].includes(tool.kind)
          ? false
          : undefined,
      },
    };
    const links = expression
      ? [...project.links, { id: newId(), source: expression.id, target: id, binding: true }]
      : project.links;
    commit({ ...project, items: [...project.items, ...added, item], links });
    setFocus([id]);
    centerRequest = { x: item.position.x + 155, y: position.y + 155, request: Date.now() };
    showShapes = false;
    rightOpen = true;
  }

  function applyDraft() {
    if (!selectedMath || !dirty) return;
    try {
      const lines = draft
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length || lines.length > 16)
        throw new Error('Enter between 1 and 16 lines of mathematics.');
      const nextLines = lines.map((line) => parse(line, newId()));
      const original = selectedMath;
      clearInvalidDraft(original.id);
      const beforeLines = selectedExpressions ?? original.expressions;
      if (!original.pendingEntry && nextLines.length !== beforeLines.length) {
        const revised = nextLines.map((line, index) => {
          const previous = beforeLines[index];
          return previous && format(previous) === format(line) ? previous : line;
        });
        const [previous] = beforeLines;
        const [next] = revised;
        if (!previous || !next) throw new Error('An expression line is missing.');
        const change = legacyChange(
          rewrite(previous, next, 'Edit expression lines', {
            status: 'valid',
            reason: 'Update the written lines while preserving earlier solution states.',
          }),
          'edit-lines',
          true,
        );
        commitStep(original, selectedStep?.id ?? 'original', [{ line: 0, change }], undefined, revised);
        return;
      }

      if (original.pendingEntry) {
        commit(
          {
            ...project,
            items: project.items.map((current) =>
              current.id === original.id
                ? {
                    ...original,
                    expressions: nextLines,
                    derivation: beginDerivation(nextLines),
                    pendingEntry: false,
                  }
                : current,
            ),
          },
          { goToEnd: true },
        );
        notify('Expression entered.');
        return;
      }

      const changes = nextLines.flatMap((line, index) => {
        const before = beforeLines[index];
        if (!before || format(line) === format(before)) return [];
        return [
          {
            line: index,
            change: legacyChange(
              rewrite(before, line, 'Edit expression', {
                status: 'valid',
                reason: 'Edited mathematical input.',
              }),
              'edit',
              true,
            ),
          },
        ];
      });

      if (!changes.length) {
        draft = beforeLines.map((line) => format(line)).join('\n');
        dirty = false;
        return;
      }

      commitStep(original, selectedStep?.id ?? 'original', changes);
    } catch (error) {
      invalidDrafts = new Map([...invalidDrafts, [selectedMath.id, draft]]);
      notify(error instanceof Error ? error.message : 'The expression could not be parsed.', 'error');
    }
  }

  function transform() {
    if (!selectedMath || operation === 'Propose rewrite') return;
    const { line, expression } = selectedExpression(
      { ...selectedMath, expressions: selectedExpressions ?? selectedMath.expressions },
      symbol,
    );
    const source =
      symbol && walk(expression).some((node) => node.id === symbol) ? symbol : expression.id;
    const error = runMathAction(selectedMath.id, selectedStep?.id ?? 'original', line, {
      rule: operation,
      source,
      argument,
    });
    if (error) notify(error, 'error');
  }

  function experiment() {
    if (!selectedMath) return;

    try {
      const { line, expression } = selectedExpression(
        { ...selectedMath, expressions: selectedExpressions ?? selectedMath.expressions },
        symbol,
      );
      const change = rewrite(expression, parse(argument, newId()), 'Proposed rewrite');
      commitStep(selectedMath, selectedStep?.id ?? 'original', [
        {
          line,
          change: legacyChange(change, 'propose-rewrite', change.verdict.status !== 'valid'),
        },
      ]);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enter a proposed expression.', 'error');
    }
  }

  function offsetSymbol(item: ExpressionItem, axis: 'x' | 'y', value: number) {
    if (!symbol || !Number.isFinite(value)) return;
    const offsets = {
      ...item.offsets,
      [symbol]: {
        ...(item.offsets?.[symbol] ?? { x: 0, y: 0 }),
        [axis]: Math.max(-200, Math.min(200, value)),
      },
    };
    commit({
      ...project,
      items: project.items.map((current) => (current.id === item.id ? { ...item, offsets } : current)),
    });
  }

  function halveRectangle(item: SpatialItem) {
    const bound = expressionItems.find((expression) => expression.id === item.spec.expressionId);
    const expression = bound?.expressions[0];
    if (!bound || !expression) return;

    try {
      const change = halveRectangleDimensions(item.spec.parameters, expression);
      commitStep(bound, bound.derivation?.head ?? 'original', [
        {
          line: 0,
          change: legacyChange(change, 'halve-dimensions', true),
        },
      ]);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to scale this rectangle.', 'error');
    }
  }

  function renameItem(value: string) {
    if (!selected || !value.trim() || value.trim() === selected.name) return;
    commit({
      ...project,
      items: project.items.map((item) =>
        item.id === selected?.id ? { ...item, name: value.trim() } : item,
      ),
    });
  }

  function updateParameter(item: SpatialItem, key: string, value: number | undefined) {
    if (value !== undefined && (!Number.isFinite(value) || Math.abs(value) > 1e6)) {
      notify('Enter a finite value between −1,000,000 and 1,000,000.', 'error');
      return;
    }
    if (key === 'parts' && value !== undefined && (!Number.isInteger(value) || value < 1)) {
      notify(
        'Enter a positive whole number of parts, or clear the field to use the denominator.',
        'error',
      );
      return;
    }
    if (value !== undefined && ['b', 'h', 'a', 'radius'].includes(key) && value <= 0) {
      notify('This parameter must be positive.', 'error');
      return;
    }

    const parameters = { ...item.spec.parameters };
    if (value === undefined) delete parameters[key];
    else parameters[key] = value;

    const updated = { ...item, spec: { ...item.spec, parameters } };
    commit({
      ...project,
      items: project.items.map((current) => (current.id === item.id ? updated : current)),
    });
    notice = '';
  }

  function followWrittenDenominator(item: SpatialItem, follow: boolean) {
    const spec = { ...item.spec, followWrittenDenominator: follow };
    commit({
      ...project,
      items: project.items.map((current) => (current.id === item.id ? { ...item, spec } : current)),
    });
  }

  function setBinding(item: SpatialItem, expressionId: string) {
    commit(setSpatialBinding(project, item, expressionId, newId));
  }

  function moveNodes(nodes: { id: string; position: Point }[]) {
    const positions = new Map(nodes.map((node) => [node.id, node.position]));
    const deltas = new Map<string, Point>();
    let changed = false;

    for (const item of project.items) {
      const newPosition = positions.get(item.id);
      if (
        item.group &&
        newPosition &&
        !deltas.has(item.group) &&
        (item.position.x !== newPosition.x || item.position.y !== newPosition.y)
      ) {
        deltas.set(item.group, {
          x: newPosition.x - item.position.x,
          y: newPosition.y - item.position.y,
        });
      }
    }

    const items = project.items.map((item) => {
      const group = item.group ? deltas.get(item.group) : undefined;
      const position = group
        ? { x: item.position.x + group.x, y: item.position.y + group.y }
        : positions.get(item.id);
      if (!position || (position.x === item.position.x && position.y === item.position.y)) return item;
      changed = true;
      return { ...item, position };
    });

    if (changed) commit({ ...project, items }, { preservePlayback: true });
  }

  function groupObjects() {
    if (selection.length < 2) return;
    const group = newId();
    commit({
      ...project,
      items: project.items.map((item) => (selection.includes(item.id) ? { ...item, group } : item)),
    });
    notify('Selected objects will move together.');
  }

  function ungroupObjects() {
    const groups = new Set(
      project.items
        .filter((item) => selection.includes(item.id))
        .map((item) => item.group)
        .filter(Boolean),
    );
    if (groups.size)
      commit({
        ...project,
        items: project.items.map((item) =>
          groups.has(item.group) ? { ...item, group: undefined } : item,
        ),
      });
  }

  function alignObjects() {
    const items = project.items.filter((item) => selection.includes(item.id));
    if (items.length < 2) return;
    const x = Math.min(...items.map((item) => item.position.x));
    commit({
      ...project,
      items: project.items.map((item) =>
        selection.includes(item.id) ? { ...item, position: { ...item.position, x } } : item,
      ),
    });
  }

  function removeObjects(ids: string[], edges: string[] = []) {
    const next = removeWorkspaceObjects(project, ids, edges);
    views = Object.fromEntries(Object.entries(views).filter(([id]) => !ids.includes(id)));
    if (ids.length) invalidDrafts = new Map([...invalidDrafts].filter(([id]) => !ids.includes(id)));
    commit(next);
  }

  function connect(connection: Parameters<typeof connectWorkspace>[1]) {
    commit(connectWorkspace(project, connection, newId));
  }

  function exportFile() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(workspaceSnapshot(), null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.name.replace(/[^\w -]/g, '_') || 'workspace'}.axiom.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showFiles = false;
  }

  function openProject(next: Project) {
    dimensionTarget = undefined;
    formulaTarget = undefined;
    views = next.views ?? {};
    invalidDrafts = new Map<string, string>();
    commit(next, { goToEnd: true });
    const first = next.items[0];
    setFocus(first ? [first.id] : []);
    if (next.previewTime !== undefined) {
      seek(next.previewTime);
      persist(workspaceSnapshot());
    }
    fitRequest++;
  }

  async function importFile(event: Event) {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) return;

    try {
      if (file.size > 5_000_000) throw new Error('This workspace exceeds 5 MB.');
      openProject(deserialize(await file.text()));
      notify('Workspace opened.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The workspace could not be opened.', 'error');
    } finally {
      input.value = '';
      showFiles = false;
    }
  }

  function toggleTheme() {
    dark = !dark;
    localStorage.setItem('axiom.theme', dark ? 'dark' : 'light');
  }

  async function editExpression(id: string, firstKey?: string) {
    const item = project.items.find((candidate) => candidate.id === id);
    if (item?.kind !== 'expression' || item.derivation?.steps[0]?.geometry) return;

    if (selection.length !== 1 || selection[0] !== id) setFocus([id]);
    rightOpen = true;
    await tick();

    if (!sourceInput) return;
    sourceInput.focus();
    if (firstKey === undefined) {
      const end = sourceInput.value.length;
      sourceInput.setSelectionRange(end, end);
      return;
    }

    draft = firstKey;
    dirty = true;
    await tick();
    sourceInput?.setSelectionRange(firstKey.length, firstKey.length);
  }

  function cancelExpressionEdit() {
    if (!selectedMath) return;
    clearInvalidDraft(selectedMath.id);
    draft = selectedExpressions?.map((line) => format(line)).join('\n') ?? sourceText(selectedMath);
    dirty = false;
    sourceInput?.blur();
  }

  function shortcut(event: KeyboardEvent) {
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      event.target instanceof Node &&
      formulaSidebar?.contains(event.target)
    ) {
      event.preventDefault();
      closeGeometryFormula();
      return;
    }
    const modified = event.metaKey || event.ctrlKey;
    if (modified && event.key.toLowerCase() === 's') {
      event.preventDefault();
      persist();
      return;
    }

    const target = event.target instanceof Element ? event.target : undefined;
    if (
      target?.closest('input, textarea, select, [contenteditable]') ||
      event.defaultPrevented ||
      event.isComposing
    )
      return;
    if (modified && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }

    if (!modified && !event.altKey && selection.length === 1 && selectedMath) {
      const character = expressionCharacter(event.key, event.code);
      if (event.key === 'F2' || character !== undefined) {
        if (selectedVisual?.geometry) {
          const owner = target?.closest('.svelte-flow__node')?.getAttribute('data-id');
          if (dimensionPanel && owner === dimensionTarget?.id) {
            event.preventDefault();
            void focusDimensionEditor(character);
            return;
          }
        } else {
          event.preventDefault();
          void editExpression(selectedMath.id, character);
          return;
        }
      }
    }

    if (event.code === 'Space' && !modified && !target?.closest('button, [role="button"]')) {
      event.preventDefault();
      play(1);
    }
    if (event.key === 'Escape') {
      showFiles = false;
      showShapes = false;
    }
  }

  function itemIcon(item: WorkspaceItem) {
    if (item.kind === 'expression') return FunctionSquare;
    return spatialTools.find((tool) => tool.kind === item.spec.kind)?.icon ?? Square;
  }

  function parameterFields(item: SpatialItem): { key: string; name: string; fallback?: number }[] {
    const { kind } = item.spec;
    if (kind === 'rectangle')
      return [
        { key: 'b', name: 'Base (b)', fallback: 8 },
        { key: 'h', name: 'Height (h)', fallback: 6 },
      ];
    if (kind === 'square') return [{ key: 'b', name: 'Side (b)', fallback: 8 }];
    if (kind === 'circle') return [{ key: 'radius', name: 'Radius', fallback: 4 }];
    if (kind.startsWith('fraction')) return [{ key: 'parts', name: 'Parts override' }];
    if (kind === 'algebra-area')
      return [
        { key: 'a', name: 'a', fallback: 3 },
        { key: 'b', name: 'b', fallback: 2 },
      ];

    if (kind === 'graph' || kind === 'plane') {
      const fields = [
        { key: 'xMin', name: 'x min', fallback: -2 },
        { key: 'xMax', name: 'x max', fallback: 6 },
        { key: 'yMin', name: 'y min' },
        { key: 'yMax', name: 'y max' },
      ];
      if (item.spec.expressionId) {
        fields.unshift({ key: 'marker', name: 'Sample x', fallback: 2 });
        const source = expressionItems.find((value) => value.id === item.spec.expressionId);
        const expression = source?.expressions[0];
        if (expression) {
          const variables = new Set(
            walk(expression).flatMap((part) =>
              part.kind === 'symbol' && !['x', 'y', 'π', 'e'].includes(part.value) ? [part.value] : [],
            ),
          );
          for (const variable of variables) fields.push({ key: variable, name: variable });
        }
      }
      return fields;
    }

    return [];
  }

  function result(item: ExpressionItem): string {
    const signal = selectedVisual?.signal;
    if (!signal) return '';
    const tree = signal.trees.at(-1);
    const value = invalidSources.has(item.id) ? signal.result : (tree?.result ?? signal.result);
    if (value.state !== 'unresolved' || (tree === signal.trees[0] && signal.binding))
      return evaluationLabel(value);

    const view = selections[item.id];
    const state = item.derivation && stepAt(item.derivation, view?.step);
    const expressions = state?.expressions ?? item.expressions;
    const line = expressions.length - 1;
    const expression = tree?.expression ?? expressions[line];
    if (!expression) return evaluationLabel(value);
    const root = ungroup(expression);
    if (
      !signal.scope.blocked.size &&
      !signal.scope.values.size &&
      root.kind === 'operation' &&
      (isRelation(root.op) || root.op === '∨')
    ) {
      const anchor = projectionAnchor(item.derivation, line, view?.step);
      const summary = semanticLabel(anchor?.expression ?? expression, state?.conditions[line]);
      if (summary) return summary;
    }

    return evaluationLabel(value);
  }
</script>

<svelte:window onkeydown={shortcut} />

{#snippet signalLinks(ports: VisualItem['inputs'])}
  {#each ports ?? [] as port (port.id)}
    <div class="binding-connection" data-state={port.state} title={port.detail}>
      <span>{port.detail}</span>
      <IconButton
        icon={X}
        label={'Disconnect signal · ' + port.detail}
        size={13}
        onclick={() => removeObjects([], [port.id])}
      />
    </div>
  {/each}
{/snippet}

<div class="studio" class:dark>
  <header class="app-header">
    <div class="brand">
      <div class="brand-mark"><Sigma size={20} strokeWidth={2} /></div>
      <span>Axiom</span>
      <span class="brand-divider"></span>
      <span class="brand-caption">Math Studio</span>
    </div>
    <div class="document-heading">
      <input
        aria-label="Workspace name"
        class="document-name"
        value={project.name}
        onchange={(event) => {
          const name = event.currentTarget.value.trim();
          if (name && name !== project.name) commit({ ...project, name });
          else event.currentTarget.value = project.name;
        }}
      />
      <span class="save-status"><span class="status-dot"></span>{savedStatus}</span>
    </div>
    <div class="header-actions">
      <div class="header-history">
        <IconButton icon={Undo2} label="Undo" onclick={undo} disabled={!undoStack.length} />
        <IconButton icon={Redo2} label="Redo" onclick={redo} disabled={!redoStack.length} />
      </div>
      <span class="action-divider"></span>
      <div class="menu-anchor">
        <IconButton
          icon={FolderOpen}
          label="Workspace files"
          onclick={() => (showFiles = !showFiles)}
          active={showFiles}
        />
        {#if showFiles}
          <div class="dropdown file-menu">
            <button type="button" onclick={() => fileInput.click()}
              ><FolderOpen size={16} /> Open workspace file</button
            >
            <button type="button" onclick={exportFile}><Save size={16} /> Export workspace</button>
            <button
              type="button"
              onclick={() => {
                const copy = deserialize(JSON.stringify(workspaceSnapshot()));
                openProject({ ...copy, name: copy.name + ' copy' });
                showFiles = false;
              }}><Layers3 size={16} /> Duplicate workspace</button
            >
            <button
              type="button"
              onclick={() => {
                try {
                  const saved = openLocal();
                  if (saved) openProject(saved);
                  else notify('No locally saved workspace yet.');
                } catch {
                  notify('The saved workspace could not be opened.', 'error');
                }
                showFiles = false;
              }}><FolderOpen size={16} /> Reopen local workspace</button
            >
            <button
              type="button"
              onclick={() => {
                openProject({ version: 1, name: 'Untitled workspace', items: [], links: [], clips: [] });
                showFiles = false;
              }}><Plus size={16} /> New workspace</button
            >
            <button
              type="button"
              onclick={() => {
                openProject(demoProject());
                seek(1.5);
                showFiles = false;
              }}><Sigma size={16} /> Load example workspace</button
            >
          </div>
        {/if}
      </div>
      <input
        type="file"
        accept=".json,application/json"
        bind:this={fileInput}
        onchange={importFile}
        hidden
      />
      <IconButton
        icon={dark ? Sun : Moon}
        label={dark ? 'Use light theme' : 'Use dark theme'}
        onclick={toggleTheme}
      />
      <button
        type="button"
        class="save-button"
        aria-label="Save workspace"
        onclick={() => persist(workspaceSnapshot())}><Save size={15} /> <span>Save</span></button
      >
    </div>
  </header>

  <div
    class="studio-main"
    class:sidebar-hidden={!leftOpen}
    style:--workspace-size={paneSize('workspace')}
    style:--inspector-size={paneSize('inspector')}
    style:--timeline-size={paneSize('timeline')}
    style:--timeline-limit={paneSize('timeline') ? 'none' : undefined}
  >
    {#if leftOpen}
      <aside class="library" aria-label="Workspace objects and tools" bind:this={workspacePane}>
        <div class="panel-heading">
          <h2>Workspace</h2>
          <IconButton
            icon={PanelLeftClose}
            label="Collapse workspace panel"
            onclick={() => (leftOpen = false)}
          />
        </div>
        {#if formulaPanel}
          {@const panel = formulaPanel}
          {@const { id, output: key, side } = panel.target}
          {@const unit = panel.output.measurement?.unit}
          <div class="library-section library-formula" bind:this={formulaSidebar}>
            {#key id + ':' + key + ':' + side}
              <GeometryFormula
                geometry={panel.geometry}
                output={panel.output}
                {side}
                onAction={(action: GeometryFormulaAction) => applyGeometryFormula(id, key, side, action)}
                onCalculation={(text?: string) =>
                  openGeometryCalculation(
                    id,
                    key,
                    text !== undefined && unit ? { text, unit } : undefined,
                  )}
                onClose={closeGeometryFormula}
              />
            {/key}
          </div>
        {:else}
          <div class="library-section tools-section">
            <p class="section-label">CREATE</p>
            <button type="button" class="library-tool add-expression" onclick={addExpression}>
              <FunctionSquare size={17} /> <span>Expression</span><Plus
                size={14}
                class="trailing-icon"
              />
            </button>
            <button
              type="button"
              class="library-tool"
              aria-expanded={showGeometry}
              onclick={() => (showGeometry = !showGeometry)}
            >
              <Square size={17} /> <span>Geometry</span><ChevronDown
                size={14}
                class={showGeometry ? 'rotated' : ''}
              />
            </button>
            {#if showGeometry}
              <div class="spatial-menu" aria-label="Geometry shapes">
                {#each [...shapes.values()] as shape (shape.id)}
                  <button
                    type="button"
                    class="library-tool"
                    aria-label={'Create ' + shape.name}
                    onclick={() => addGeometry(shape.id)}
                    ><GeometryIcon shape={shape.id} size={16} /><span>{shape.name}</span></button
                  >
                {/each}
              </div>
            {/if}
            {#each spatialTools.slice(0, 2) as tool (tool.kind)}
              <button type="button" class="library-tool" onclick={() => addSpatial(tool)}>
                <tool.icon size={17} /> <span>{tool.name}</span><Plus size={14} class="trailing-icon" />
              </button>
            {/each}
            <button
              type="button"
              class="library-tool more-tools"
              aria-expanded={showShapes}
              onclick={() => (showShapes = !showShapes)}
            >
              <Grid2X2 size={17} /> <span>More objects</span><ChevronDown
                size={14}
                class={showShapes ? 'rotated' : ''}
              />
            </button>
            {#if showShapes}
              <div class="spatial-menu">
                {#each spatialTools.slice(2) as tool (tool.kind)}
                  <button type="button" class="library-tool" onclick={() => addSpatial(tool)}
                    ><tool.icon size={16} /> <span>{tool.name}</span></button
                  >
                {/each}
              </div>
            {/if}
          </div>
        {/if}
        <div class="library-section objects-section">
          <div class="section-heading">
            <p class="section-label">OBJECTS</p>
            <span>{project.items.length}</span>
          </div>
          {#each project.items as item (item.id)}
            {@const Icon = itemIcon(item)}
            {@const shape = item.kind === 'expression' && item.derivation?.steps[0]?.geometry?.shape}
            <button
              type="button"
              class="object-row"
              class:active={selection.includes(item.id)}
              aria-pressed={selection.includes(item.id)}
              onclick={(event) => choose(item, event.shiftKey || event.metaKey || event.ctrlKey)}
            >
              {#if shape}<GeometryIcon {shape} />{:else}<Icon size={17} strokeWidth={1.75} />{/if}
              <span>{item.name}</span>
              {#if item.kind === 'spatial' && item.spec.expressionId}<Link2
                  size={13}
                  class="trailing-icon"
                />{/if}
            </button>
          {:else}
            <p class="empty-copy">Add an object to start.</p>
          {/each}
        </div>
        <div class="library-footer">
          <IconButton
            icon={Group}
            label="Group selected objects"
            onclick={groupObjects}
            disabled={selection.length < 2}
          />
          <IconButton
            icon={AlignStartVertical}
            label="Align selected objects left"
            onclick={alignObjects}
            disabled={selection.length < 2}
          />
          <IconButton
            icon={Trash2}
            label="Delete selected objects"
            onclick={() => removeObjects(selection)}
            disabled={!selection.length}
          />
        </div>
      </aside>
      <PaneResizer
        pane="workspace"
        target={() => workspacePane}
        onPreview={(size: number) => (panePreview.workspace = size)}
        onFinish={(size?: number) => finishPaneResize('workspace', size)}
      />
    {/if}

    <div class="work-area" class:inspector-hidden={!rightOpen}>
      <div class="canvas-column">
        <div class="canvas-heading">
          {#if !leftOpen}
            <IconButton
              icon={PanelLeftOpen}
              label="Expand workspace panel"
              onclick={() => (leftOpen = true)}
            />
          {/if}
          <Layers3 size={16} strokeWidth={1.75} />
          <span>Canvas</span>
          <span class="canvas-count"
            >{project.items.length} {project.items.length === 1 ? 'object' : 'objects'}</span
          >
          {#if !rightOpen}
            <div class="expand-inspector">
              <IconButton
                icon={PanelRightOpen}
                label="Expand inspector"
                onclick={() => (rightOpen = true)}
              />
            </div>
          {/if}
        </div>
        <div class="canvas" aria-label="Mathematical workspace">
          <WorkspaceCanvas
            {visuals}
            links={project.links}
            focused={selection}
            dimensionSelection={dimensionPanel ? dimensionTarget : undefined}
            {symbol}
            {dark}
            {fitRequest}
            {centerRequest}
            {playbackFocus}
            {presenting}
            onEdit={editExpression}
            onGeometryEdit={applyGeometry}
            onOpenGeometryFormula={openGeometryFormula}
            onGeometryInspect={inspectGeometry}
            onSelectGeometryDimension={selectGeometryDimension}
            onFocus={setFocus}
            onSymbol={focusSymbol}
            onMove={moveNodes}
            onConnect={connect}
            onDelete={removeObjects}
            onMathAction={runMathAction}
            onInspectSubstitution={inspectSubstitution}
            onApplySubstitution={applySubstitution}
            onBrowseStep={browseMathStep}
            onActivateBranch={activateMathBranch}
            onRenameBranch={renameBranch}
            onPinState={pinState}
            {explanations}
            onResizeMath={resizeMath}
            onResizeGeometry={resizeGeometry}
            onToggleStructure={toggleStructure}
          />
          {#if !project.items.length}
            <div class="empty-canvas">
              <Sigma size={29} /><strong>Your canvas is empty</strong>
              <button type="button" class="primary-button" onclick={addExpression}
                ><Plus size={15} /> Add expression</button
              >
            </div>
          {/if}
        </div>
      </div>

      {#if rightOpen}
        <aside class="inspector" aria-label="Properties inspector" bind:this={inspectorPane}>
          <PaneResizer
            pane="inspector"
            target={() => inspectorPane}
            onPreview={(size: number) => (panePreview.inspector = size)}
            onFinish={(size?: number) => finishPaneResize('inspector', size)}
          />
          <div class="panel-heading">
            <h2><Settings2 size={16} /> Inspector</h2>
            <IconButton
              icon={PanelRightClose}
              label="Collapse inspector"
              onclick={() => (rightOpen = false)}
            />
          </div>
          <div class="inspector-body">
            {#if selection.length > 1}
              <div class="inspector-section">
                <p class="section-label">SELECTION</p>
                <p class="empty-copy">{selection.length} objects selected</p>
                <div class="selection-actions">
                  <button type="button" class="secondary-button" onclick={groupObjects}
                    ><Group size={15} /> Group</button
                  >
                  <button type="button" class="secondary-button" onclick={alignObjects}
                    ><AlignStartVertical size={15} /> Align left</button
                  >
                </div>
                <button type="button" class="secondary-button" onclick={ungroupObjects}>Ungroup</button>
              </div>
            {:else if selected}
              {@const Icon = itemIcon(selected)}
              <div class="inspector-object">
                <span class="inspector-object-icon">
                  {#if selectedVisual?.geometry}<GeometryIcon
                      shape={selectedVisual.geometry.state.shape}
                      size={22}
                    />
                  {:else}<Icon size={20} strokeWidth={1.65} />{/if}
                </span>
                <div>
                  <input
                    class="item-name"
                    aria-label="Object name"
                    value={selected.name}
                    onchange={(event) => renameItem(event.currentTarget.value)}
                  />
                  <div class="object-type">
                    {selectedVisual?.geometry
                      ? 'Geometry · ' + selectedVisual.geometry.definition.dimension + 'D'
                      : selected.kind === 'expression'
                        ? 'Mathematical expression'
                        : 'Spatial representation'}
                  </div>
                </div>
              </div>
              {#if selectedVisual?.geometry && selected.kind === 'expression'}
                {#if dimensionPanel}
                  <InspectorSection>
                    <InspectorExpressionSource
                      id="dimension-source"
                      label={dimensionPanel.field.label}
                      hint="Enter applies edits. Escape cancels."
                      bind:element={dimensionInput}
                      bind:value={dimensionDraft}
                      error={dimensionError}
                      applyLabel={dimensionDraft !== dimensionSource ? 'Apply dimension' : undefined}
                      onInput={() => (dimensionError = '')}
                      onCommit={commitDimensionEdit}
                      onCancel={cancelDimensionEdit}
                    />
                  </InspectorSection>
                {/if}
                {#key selected.id}
                  <GeometryInspector
                    geometry={selectedVisual.geometry}
                    settings={selected.geometryView}
                    playing={!!selectedVisual.timeline}
                    onEdit={(edit: GeometryEdit) => applyGeometry(selected.id, edit)}
                    onSettings={(settings: GeometryPresentation) =>
                      updateGeometryView(selected.id, settings)}
                  />
                {/key}
              {:else if selected.kind === 'expression'}
                {#if selectedStep?.unit && selectedStep.unit !== '1'}
                  <InspectorSection>
                    <InspectorRow label="Measurement unit">
                      {#snippet children(id)}
                        <InspectorSelect>
                          <select
                            {id}
                            value={selectedStep.unit}
                            onchange={(event) => convertExpressionUnit(event.currentTarget.value)}
                          >
                            {#each units.filter((unit) => unit.dimension === findUnit(selectedStep?.unit ?? '1')?.dimension) as unit (unit.id)}
                              <option value={unit.id}>{unit.label}</option>
                            {/each}
                          </select>
                        </InspectorSelect>
                      {/snippet}
                    </InspectorRow>
                  </InspectorSection>
                {/if}
                <InspectorSection>
                  <InspectorExpressionSource
                    id="expression-source"
                    label={previewing && time < duration ? 'Final expression' : 'Expression'}
                    hint="Enter applies edits. Shift+Enter adds a line."
                    rows={2}
                    bind:element={sourceInput}
                    bind:value={draft}
                    applyLabel={dirty ? 'Apply expression' : undefined}
                    onInput={() => (dirty = true)}
                    onCommit={applyDraft}
                    onCancel={cancelExpressionEdit}
                  />
                  {#if selectedGlyph}
                    <div class="symbol-detail">
                      <span>Selected symbol</span>
                      <strong
                        >{selectedGlyph.kind === 'text'
                          ? selectedGlyph.text
                          : (selectedGlyph.label ?? 'Operator')}</strong
                      >
                      <IconButton
                        icon={X}
                        label="Clear symbol selection"
                        onclick={() => (symbol = undefined)}
                        size={13}
                      />
                    </div>
                    <div class="fields-grid symbol-position">
                      {#each offsetAxes as axis}
                        {@const offset = symbol ? selected.offsets?.[symbol]?.[axis] : undefined}
                        <InspectorRow label={axis.toUpperCase() + ' offset'} stacked>
                          {#snippet children(id)}
                            <input
                              {id}
                              type="number"
                              step="1"
                              min="-200"
                              max="200"
                              value={offset ?? 0}
                              onchange={(event) => {
                                if (selected?.kind === 'expression')
                                  offsetSymbol(selected, axis, event.currentTarget.valueAsNumber);
                              }}
                            />
                          {/snippet}
                        </InspectorRow>
                      {/each}
                    </div>
                  {/if}
                  {#if result(selected)}
                    <div class="computed-result">
                      <span>Value</span><strong>{result(selected)}</strong>
                    </div>
                  {/if}
                </InspectorSection>
                {#if selectedVisual?.signal?.variables.length || selectedVisual?.inputs?.length}
                  <InspectorSection title="Variable bindings">
                    {#each selectedVisual?.signal?.variables ?? [] as binding (binding.name)}
                      {@const fallback = selected.manualBindings?.[binding.name] ?? ''}
                      <div class="variable-binding" data-state={binding.state}>
                        <div class="binding-heading">
                          <strong>{binding.name}</strong>
                          <span>{binding.value ? evaluationLabel(binding.value) : '—'}</span>
                          <span class="binding-state">{binding.state}</span>
                        </div>
                        {#if binding.sources.length}
                          <p class="input-hint">{binding.sources.join(', ')}</p>
                        {/if}
                        {#if binding.detail}
                          <p class="input-hint">{binding.detail}</p>
                        {/if}
                        <InspectorRow label="Fallback">
                          {#snippet children(id)}
                            <input
                              {id}
                              class="inspector-control"
                              aria-label={'Manual value for ' + binding.name}
                              value={fallback}
                              placeholder="Unassigned"
                              onchange={(event) =>
                                selected &&
                                assignVariable(selected.id, binding.name, event.currentTarget)}
                              onkeydown={(event) => {
                                if (event.key === 'Enter') event.currentTarget.blur();
                              }}
                            />
                          {/snippet}
                        </InspectorRow>
                      </div>
                    {/each}
                    {@render signalLinks(selectedVisual?.inputs)}
                  </InspectorSection>
                {/if}
                <InspectorSection title="Transform">
                  <InspectorRow label="Operation" stacked>
                    {#snippet children(id)}
                      <InspectorSelect>
                        <select
                          {id}
                          value={operation}
                          onchange={(event) => (operationChoice = event.currentTarget.value)}
                        >
                          {#each offered as action (action.id)}
                            <option value={action.id}>{action.name}</option>
                          {/each}
                          <option value="Propose rewrite">Propose rewrite</option>
                        </select>
                      </InspectorSelect>
                    {/snippet}
                  </InspectorRow>
                  {#if operation === 'Propose rewrite' || offered.find((action) => action.id === operation)?.parameter}
                    <InspectorRow
                      label={operation === 'Propose rewrite' ? 'Proposed expression' : 'Argument'}
                      stacked
                    >
                      {#snippet children(id)}
                        <input
                          {id}
                          class="inspector-control"
                          bind:value={argument}
                          placeholder={offered.find((action) => action.id === operation)?.parameter ??
                            'Enter a replacement'}
                        />
                      {/snippet}
                    </InspectorRow>
                  {/if}
                  <button
                    type="button"
                    class="primary-button apply-transform"
                    onclick={() =>
                      String(operation) === 'Propose rewrite' ? experiment() : transform()}
                  >
                    <Sigma size={16} /> Apply transformation
                  </button>
                  <InspectorSection title="Animation settings" expanded={false} nested>
                    {#if selectedStep?.parent}
                      <InspectorRow label="Selected clip (s)">
                        {#snippet children(id)}
                          <input
                            {id}
                            class="inspector-control"
                            type="number"
                            min="0.1"
                            max="20"
                            step="0.05"
                            value={project.transitions?.[selected.id]?.[selectedStep.id]?.duration ??
                              stepDuration}
                            onchange={(event) => updateTransition(event.currentTarget.valueAsNumber)}
                          />
                        {/snippet}
                      </InspectorRow>
                    {/if}
                    <InspectorRow label="New clip (s)">
                      {#snippet children(id)}
                        <input
                          {id}
                          class="inspector-control"
                          type="number"
                          min="0.1"
                          max="20"
                          step="0.05"
                          value={stepDuration}
                          onchange={(event) =>
                            (stepDuration = Math.min(
                              20,
                              Math.max(0.1, event.currentTarget.valueAsNumber || 1.25),
                            ))}
                        />
                      {/snippet}
                    </InspectorRow>
                    <InspectorRow label="Easing">
                      {#snippet children(id)}
                        <InspectorSelect>
                          <select {id} bind:value={easing}>
                            <option value="ease-in-out">Ease in/out</option>
                            <option value="linear">Linear</option>
                            <option value="ease-in">Ease in</option>
                            <option value="ease-out">Ease out</option>
                          </select>
                        </InspectorSelect>
                      {/snippet}
                    </InspectorRow>
                  </InspectorSection>
                </InspectorSection>
              {:else if selected.spec.kind === 'blocks'}
                <div class="inspector-section">
                  <h3>Expression signals</h3>
                  {#each selectedVisual?.arithmetic?.connections ?? [] as connection (connection.id)}
                    <div class="arithmetic-binding" data-state={connection.state}>
                      <div class="binding-connection">
                        <strong>{connection.source}</strong>
                        <IconButton
                          icon={X}
                          size={13}
                          label={'Disconnect ' +
                            arithmeticConnectionLabel(connection) +
                            ' from ' +
                            connection.source}
                          onclick={() => {
                            if (connection.legacy && selected?.kind === 'spatial')
                              setBinding(selected, '');
                            else removeObjects([], [connection.id]);
                          }}
                        />
                      </div>
                      {#if connection.expression && (connection.type === 'component' || format(connection.expression) !== connection.source)}
                        <div class="arithmetic-source">
                          <SvgScene scene={layoutInlineNotation(connection.expression, 17)} fit />
                        </div>
                      {/if}
                      <p class="input-hint">
                        {arithmeticConnectionLabel(connection)}{connection.detail
                          ? ' · ' + connection.detail
                          : ''}
                      </p>
                    </div>
                  {/each}
                  <label class="field-title" for="arithmetic-binding">Add resolved value</label>
                  <InspectorSelect>
                    <select
                      id="arithmetic-binding"
                      onchange={(event) => {
                        const source = event.currentTarget.value;
                        if (!source || selected?.kind !== 'spatial') return;
                        connect({
                          source,
                          target: selected.id,
                          sourceHandle: branchOutput(mainBranch),
                          targetHandle: vacantInput(selected),
                        });
                        event.currentTarget.value = '';
                      }}
                    >
                      <option value="">Choose an expression</option>
                      {#each expressionItems as item (item.id)}
                        <option
                          value={item.id}
                          disabled={selectedVisual?.arithmetic?.connections.some(
                            (connection) =>
                              connection.sourceId === item.id && connection.type === 'value',
                          )}>{item.name}</option
                        >
                      {/each}
                    </select>
                  </InspectorSelect>
                </div>
              {:else}
                <div class="inspector-section">
                  <h3>Spatial properties</h3>
                  <label class="field-title" for="binding">Bound expression</label>
                  {#if ['fraction-bar', 'fraction-circle'].includes(selected.spec.kind)}
                    <InspectorChoice
                      label="Follow written denominator"
                      checked={selected.spec.followWrittenDenominator !== false}
                      onChange={(checked: boolean) => {
                        if (selected?.kind === 'spatial') followWrittenDenominator(selected, checked);
                      }}
                    />
                  {/if}
                  <InspectorSelect>
                    <select
                      id="binding"
                      value={selected.spec.expressionId ?? ''}
                      onchange={(event) => {
                        if (selected?.kind === 'spatial')
                          setBinding(selected, event.currentTarget.value);
                      }}
                    >
                      <option value="">Unbound</option>
                      {#each expressionItems as item (item.id)}<option value={item.id}
                          >{item.name}</option
                        >{/each}
                    </select>
                  </InspectorSelect>
                  <div class="fields-grid">
                    {#each parameterFields(selected) as field (field.key)}
                      <label
                        >{field.name}
                        <input
                          type="number"
                          step={field.key === 'parts' ? '1' : 'any'}
                          min={field.key === 'parts' ? 1 : undefined}
                          placeholder={field.fallback === undefined ? 'Auto' : undefined}
                          value={selected.spec.parameters[field.key] ?? field.fallback ?? ''}
                          onchange={(event) => {
                            if (selected?.kind !== 'spatial') return;
                            const input = event.currentTarget;
                            const automatic =
                              field.fallback === undefined && !input.value && !input.validity.badInput;
                            updateParameter(
                              selected,
                              field.key,
                              automatic ? undefined : input.valueAsNumber,
                            );
                          }}
                        />
                      </label>
                    {/each}
                  </div>
                  {#if selected.spec.kind === 'rectangle' && selected.spec.expressionId}
                    <button
                      type="button"
                      class="secondary-button edit-button"
                      onclick={() => {
                        if (selected?.kind === 'spatial') halveRectangle(selected);
                      }}>Halve both dimensions</button
                    >
                  {/if}
                  {@render signalLinks(selectedVisual?.inputs)}
                  {#if selectedVisual?.error}<p class="input-hint">{selectedVisual.error}</p>{/if}
                </div>
              {/if}
              {#if selected.group}
                <div class="inspector-section">
                  <button type="button" class="secondary-button" onclick={ungroupObjects}
                    >Ungroup object</button
                  >
                </div>
              {/if}
            {:else}
              <div class="inspector-section">
                <p class="empty-copy">Select an object to edit its properties.</p>
              </div>
            {/if}
            {#if notice}
              <div class="notice notice-{statusKind}" role="status">
                {#if statusKind === 'valid'}<Check size={16} />{:else}<CircleAlert size={16} />{/if}
                <span>{notice}</span>
              </div>
            {/if}
          </div>
        </aside>
      {/if}

      <div class="timeline-pane" class:collapsed={timelineClosed} bind:this={timelinePane}>
        {#if !timelineClosed}
          <PaneResizer
            pane="timeline"
            target={() => timelinePane}
            onPreview={(size: number) => (panePreview.timeline = size)}
            onFinish={(size?: number) => finishPaneResize('timeline', size)}
          />
        {/if}
        <Timeline
          tracks={plan.tracks}
          extent={plan.extent}
          {duration}
          {time}
          {playing}
          playingSteps={activeSteps}
          {canAdvance}
          collapsed={timelineClosed}
          selection={mathView}
          focused={selection[0]}
          {participants}
          bind:mode
          bind:speed
          bind:explanations
          bind:scope
          bind:restartOnSettingsChange
          {onPlaybackSettingsChange}
          onParticipants={(id: string, ids: string[]) => {
            participants = { ...participants, [id]: ids };
            onPlaybackSettingsChange(true);
          }}
          onBranch={activateMathBranch}
          {previous}
          {stop}
          restart={() => startPlayback(0, 1)}
          toggleCollapsed={() => (timelineClosed = !timelineClosed)}
          {seek}
          {play}
          {playClip}
          {playNext}
        />
      </div>
    </div>
  </div>
</div>
