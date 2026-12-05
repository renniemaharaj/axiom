<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import {
    AlignStartVertical, Boxes, ChartNoAxesCombined, Check, ChevronDown, Circle,
    CircleAlert, Code2, Divide, FolderOpen, FunctionSquare, Grid2X2, Group, Layers3, Link2,
    Moon, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus, Redo2,
    RectangleHorizontal, Save, ScanLine, Settings2, Sigma, Square, Sun, Trash2, Undo2, X,
  } from 'lucide-svelte';
  import IconButton from './lib/components/IconButton.svelte';
  import Timeline from './lib/components/Timeline.svelte';
  import WorkspaceCanvas from './lib/renderers/svelte-flow/WorkspaceCanvas.svelte';
  import { format, isRelation, parse, ungroup, walk } from './lib/engine/mathematics/expression';
  import { semanticLabel } from './lib/engine/mathematics/semantics';
  import { beginDerivation, legacyChange, projectionAnchor, recordStep, stepAt, type DerivationStep } from './lib/workspace/derivations';
  import { previewRule, type RuleRequest } from './lib/engine/transformations/registry';
  import { rectangleDimensions } from './lib/engine/spatial/spatial';
  import { applyOperation, operations, rewrite, type Operation } from './lib/engine/transformations/transform';
  import { deserialize, openLocal, saveLocal } from './lib/stores/storage';
  import {
    addStepToTimeline, demoProject, selectedExpression, sourceText, workspaceScene,
    type ExpressionItem, type Project, type SpatialItem, type WorkspaceItem,
  } from './lib/workspace/project';
  import { expressionCharacter, keypadCharacter } from './lib/workspace/keyboard';
  import { collectionIds, playbackPlan, type PlaybackFocus, type PlaybackStep } from './lib/workspace/timeline';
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
      return { project: demoProject(), loaded: false, error: 'The saved workspace could not be opened.' };
    }
    return { project: demoProject(), loaded: false, error: '' };
  }

  const startup = initial();
  let project = $state.raw(startup.project);
  let undoStack = $state.raw<Project[]>([]);
  let redoStack = $state.raw<Project[]>([]);
  let selection = $state<string[]>(startup.project.items.length ? [startup.project.items[0].id] : []);
  let symbol = $state<string>();
  let mathView = $state.raw<{ tile: string; step?: string }>();
  let dark = $state(localStorage.getItem('axiom.theme') === 'dark');
  const compact = window.matchMedia('(max-width: 590px)').matches;
  let leftOpen = $state(!compact);
  let rightOpen = $state(!compact);
  let timelineClosed = $state(false);
  let showShapes = $state(false);
  let showFiles = $state(false);
  let time = $state(startup.loaded ? playbackPlan(startup.project).duration : 1.5);
  let playing = $state(false);
  let direction: 1 | -1 = 1;
  let playbackRun = 0;
  let playbackScope: 'timeline' | 'step' = 'timeline';
  let activeStep = $state.raw<PlaybackStep>();
  let playbackFocus = $state.raw<PlaybackFocus>();
  let presenting = $state.raw<string[]>([]);
  let frame = 0;
  let lastTimestamp: number | undefined;
  let operation = $state<Operation | 'Propose rewrite'>('Simplify');
  let argument = $state('');
  let easing = $state<Easing>('ease-in-out');
  let stepDuration = $state(1.25);
  let notice = $state(startup.error);
  let savedStatus = $state(startup.loaded ? 'Saved locally' : 'Local workspace');
  let statusKind = $state<'neutral' | 'error' | 'valid' | 'invalid' | 'unverified'>('neutral');
  let draft = $state('');
  let dirty = $state(false);
  let fitRequest = $state(0);
  let centerRequest = $state<{ x: number; y: number; request: number }>();
  let sourceInput = $state<HTMLTextAreaElement>();
  let fileInput: HTMLInputElement;

  const plan = $derived(playbackPlan(project));
  const duration = $derived(plan.duration);
  const visuals = $derived(workspaceScene(project, time, plan.clips, playing || time < duration ? 'timeline' : 'committed'));
  const canAdvance = $derived(plan.steps.some(step => step.end > time));
  const selected = $derived(project.items.find(item => item.id === selection[0]));
  const selectedMath = $derived(selected?.kind === 'expression' ? selected : undefined);
  const selectedStep = $derived(selectedMath?.derivation
    ? stepAt(selectedMath.derivation, mathView?.tile === selectedMath.id ? mathView?.step : undefined)
    : undefined);
  const selectedExpressions = $derived(selectedStep?.expressions ?? selectedMath?.expressions);
  const selectedVisual = $derived(visuals.find(visual => visual.item.id === selected?.id));
  const selectedGlyph = $derived(symbol && selectedVisual?.scene.elements.find(element => element.owner === symbol));
  const expressionItems = $derived(project.items.filter((item): item is ExpressionItem => item.kind === 'expression'));

  $effect(() => {
    draft = selectedExpressions?.map(line => format(line)).join('\n') ?? '';
    dirty = false;
  });

  onDestroy(stop);

  function newId(): string {
    return crypto.randomUUID();
  }

  function persist() {
    try {
      saveLocal(project);
      savedStatus = 'Saved locally';
    } catch {
      notify('Browser storage is unavailable. Export this workspace to keep a copy.', 'error');
    }
  }

  function notify(message: string, kind: typeof statusKind = 'neutral') {
    notice = message;
    statusKind = kind;
  }

  function commit(next: Project, goToEnd = false) {
    if (next === project) return;
    stop();
    undoStack = [...undoStack.slice(-79), project];
    redoStack = [];
    project = next;
    const end = playbackPlan(next).duration;
    if (goToEnd || time > end) seek(end);
    selection = selection.filter(id => next.items.some(item => item.id === id));
    persist();
  }

  function undo() {
    const previous = undoStack.at(-1);
    if (!previous) return;
    redoStack = [...redoStack, project];
    undoStack = undoStack.slice(0, -1);
    project = previous;
    selection = selection.filter(id => project.items.some(item => item.id === id));
    symbol = undefined;
    seek(duration);
    persist();
    notify('Change undone.');
  }

  function redo() {
    const next = redoStack.at(-1);
    if (!next) return;
    undoStack = [...undoStack, project];
    redoStack = redoStack.slice(0, -1);
    project = next;
    selection = selection.filter(id => project.items.some(item => item.id === id));
    symbol = undefined;
    seek(duration);
    persist();
    notify('Change restored.');
  }

  function stop() {
    playbackRun++;
    playing = false;
    lastTimestamp = undefined;
    activeStep = undefined;
    playbackFocus = undefined;
    presenting = [];
    cancelAnimationFrame(frame);
  }

  function seek(value: number) {
    stop();
    time = Math.max(0, Math.min(duration, value));
  }

  function frameCollection(step: PlaybackStep) {
    activeStep = step;
    lastTimestamp = undefined;
    presenting = collectionIds(project, step.objectId);
    const ids = new Set(presenting);
    const filter = (moment: number) => workspaceScene(project, moment, plan.clips).filter(({ item }) => ids.has(item.id));
    const run = playbackRun;
    playbackFocus = {
      from: filter(step.start),
      to: filter(step.end),
      complete: () => {
        if (playing && run === playbackRun) frame = requestAnimationFrame(advance);
      },
    };
  }

  function advance(timestamp: number) {
    const step = activeStep;
    if (!playing || !step) return;

    if (lastTimestamp !== undefined) {
      const boundary = direction === 1 ? step.end : step.start;
      const elapsed = (timestamp - lastTimestamp) / 1000;
      time = direction === 1 ? Math.min(boundary, time + elapsed) : Math.max(boundary, time - elapsed);

      if (time === boundary) {
        const index = plan.steps.findIndex(candidate => candidate.id === step.id);
        const next = playbackScope === 'timeline' ? plan.steps[index + direction] : undefined;
        if (next) frameCollection(next);
        else stop();
        return;
      }
    }

    lastTimestamp = timestamp;
    frame = requestAnimationFrame(advance);
  }

  function startPlayback(step: PlaybackStep, start: number, request: 1 | -1, scope: typeof playbackScope) {
    stop();
    time = start;
    direction = request;
    playbackScope = scope;
    playing = true;
    frameCollection(step);
  }

  function play(request: 1 | -1) {
    if (!duration) return;
    if (playing && (request === direction || request === 1)) {
      stop();
      return;
    }

    const start = request === 1 && time >= duration ? 0 : request === -1 && time <= 0 ? duration : time;
    const step = request === 1
      ? plan.steps.find(candidate => candidate.end > start)
      : plan.steps.findLast(candidate => candidate.start < start);
    if (step) startPlayback(step, start, request, 'timeline');
  }

  function playClip(step: PlaybackStep) {
    startPlayback(step, step.start, 1, 'step');
  }

  function playNext() {
    const step = plan.steps.find(candidate => candidate.end > time);
    if (step) startPlayback(step, Math.max(time, step.start), 1, 'step');
  }

  function browseMathStep(id: string, step?: string) {
    mathView = { tile: id, step };
    if (selection.length !== 1 || selection[0] !== id) selection = [id];
    symbol = undefined;
  }

  function commitStep(item: ExpressionItem, base: string, changes: DerivationStep['changes']) {
    const derivation = recordStep(item.derivation ?? beginDerivation(item.expressions), base, newId(), changes);
    const step = stepAt(derivation);
    if (mathView?.tile === item.id) mathView = undefined;
    commit({
      ...project,
      items: project.items.map(current => current.id === item.id
        ? { ...item, expressions: step.expressions, derivation, pendingEntry: false } : current),
    }, true);
    const verdict = changes.at(-1)?.change.verdict;
    if (verdict) notify(verdict.reason, verdict.status);
  }

  function runMathAction(id: string, base: string, line: number, request: RuleRequest): string | undefined {
    const item = expressionItems.find(candidate => candidate.id === id);
    if (!item) return 'The expression is unavailable.';

    try {
      const derivation = item.derivation ?? beginDerivation(item.expressions);
      const step = derivation.steps.find(candidate => candidate.id === base);
      if (!step?.expressions[line]) return 'This solution step is unavailable.';
      const change = previewRule(step.expressions[line], request);
      commitStep(item, base, [{ line, change }]);
    } catch (error) {
      return error instanceof Error ? error.message : 'The transformation could not be applied.';
    }
  }

  function inspectSubstitution(drop: CrossTileDrop): CrossTilePreview | undefined {
    const source = expressionItems.find(item => item.id === drop.tile);
    const target = expressionItems.find(item => item.id === drop.targetTile);
    if (!source || !target || source.id === target.id) return;
    const sourceStep = (source.derivation ?? beginDerivation(source.expressions)).steps.find(step => step.id === drop.step);
    const targetStep = (target.derivation ?? beginDerivation(target.expressions)).steps.find(step => step.id === drop.targetStep);
    if (!sourceStep || !targetStep) return;
    const root = sourceStep.expressions.find(line => walk(line).some(node => node.id === drop.element));
    const receiver = targetStep.expressions.find(line => walk(line).some(node => node.id === drop.targetElement));
    if (!root || !receiver) return;
    const destination = walk(receiver).find(node => node.id === drop.targetElement);
    if (destination?.kind !== 'symbol') return;

    const equation = ungroup(root);
    let replacement = walk(root).find(node => node.id === drop.element);
    if (equation.kind === 'operation' && equation.op === '=') {
      const matching = equation.args.findIndex(side => side.kind === 'symbol' && side.value === destination.value);
      if (matching < 0 || !walk(equation.args[matching]).some(node => node.id === drop.element)) return;
      replacement = equation.args[1 - matching];
    }
    if (!replacement || replacement.kind === 'operation' && (isRelation(replacement.op) || replacement.op === '∨')) return;

    try {
      return {
        drop,
        change: previewRule(receiver, {
          rule: 'substitute',
          source: drop.targetElement,
          argument: format(replacement),
          sourceReference: { tile: source.id, step: sourceStep.id, element: drop.element },
        }),
      };
    } catch {
      return undefined;
    }
  }

  function applySubstitution(preview: CrossTilePreview): string | undefined {
    const current = inspectSubstitution(preview.drop);
    const item = expressionItems.find(expression => expression.id === preview.drop.targetTile);
    const step = item && (item.derivation ?? beginDerivation(item.expressions)).steps.find(entry => entry.id === preview.drop.targetStep);
    if (!current || !item || !step || current.change.before !== preview.change.before
      || format(current.change.after) !== format(preview.change.after)) return 'The substitution source or target changed.';
    const line = step.expressions.indexOf(current.change.before);
    commitStep(item, step.id, [{ line, change: current.change }]);
    setFocus([item.id]);
  }

  function activateMathBranch(id: string, stepId: string) {
    const item = expressionItems.find(candidate => candidate.id === id);
    const step = item?.derivation?.steps.find(candidate => candidate.id === stepId);
    if (!item?.derivation || !step || item.derivation.head === stepId) return;
    if (mathView?.tile === id) mathView = undefined;
    commit({
      ...project,
      items: project.items.map(current => current.id === id
        ? { ...item, expressions: step.expressions, derivation: { ...item.derivation!, head: stepId } } : current),
    }, true);
  }

  function authorMathStep(id: string, stepId: string) {
    const item = expressionItems.find(candidate => candidate.id === id);
    const step = item?.derivation?.steps.find(candidate => candidate.id === stepId);
    if (!item || !step) return;
    const next = addStepToTimeline(project, item, step, stepDuration, easing);
    if (next === project) return;
    commit(next, true);
    notify('Solution step added to the timeline.');
  }

  function resizeMath(id: string, width: number, height: number) {
    const item = expressionItems.find(candidate => candidate.id === id);
    if (!item) return;
    const dimensions = {
      width: Math.max(170, Math.min(1600, Math.round(width))),
      height: Math.max(125, Math.min(1200, Math.round(height))),
    };
    if (item.dimensions?.width === dimensions.width && item.dimensions.height === dimensions.height) return;
    commit({
      ...project, items: project.items.map(current => current.id === id ? { ...item, dimensions } : current),
    });
  }

  function setFocus(ids: string[]) {
    selection = ids;
    symbol = undefined;
    notice = '';
  }

  function choose(item: WorkspaceItem, toggle = false) {
    if (toggle) {
      setFocus(selection.includes(item.id) ? selection.filter(id => id !== item.id) : [...selection, item.id]);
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
    const row = Math.max(...project.items.map(item => item.position.y));
    const right = Math.max(...project.items.map(item => item.position.x));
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

  function addSpatial(tool: typeof spatialTools[number]) {
    const position = placement();
    let expression = tool.sample || tool.kind === 'plane' ? selectedMath : undefined;
    const id = newId();
    const added: WorkspaceItem[] = [];
    const parameters: Record<string, number> = tool.kind === 'rectangle' ? { b: 8, h: 6 } : {};

    if (tool.sample && (!expression || tool.kind === 'algebra-area')) {
      expression = makeExpression(tool.sample, position, tool.kind === 'graph' ? 'Function' : 'Expression');
      added.push(expression);
    }

    const item: SpatialItem = {
      id, name: tool.name, kind: 'spatial', position: expression && added.length ? { ...position, y: position.y + 182 } : position,
      spec: {
        kind: tool.kind,
        parameters,
        expressionId: expression?.id,
        followWrittenDenominator: ['fraction-bar', 'fraction-circle'].includes(tool.kind) ? false : undefined,
      },
    };
    const links = expression ? [...project.links, { id: newId(), source: expression.id, target: id, binding: true }] : project.links;
    commit({ ...project, items: [...project.items, ...added, item], links });
    setFocus([id]);
    centerRequest = { x: item.position.x + 155, y: position.y + 155, request: Date.now() };
    showShapes = false;
    rightOpen = true;
  }

  function applyDraft() {
    if (!selectedMath || !dirty) return;
    try {
      const lines = draft.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      if (!lines.length || lines.length > 16) throw new Error('Enter between 1 and 16 lines of mathematics.');
      const nextLines = lines.map(line => parse(line, newId()));
      const original = selectedMath;
      const beforeLines = selectedExpressions ?? original.expressions;
      if (nextLines.length !== beforeLines.length) {
        commit({
          ...project,
          items: project.items.map(current => current.id === original.id
            ? { ...original, expressions: nextLines, derivation: beginDerivation(nextLines), pendingEntry: false } : current),
          clips: project.clips.filter(clip => clip.objectId !== original.id || clip.line < nextLines.length),
        }, true);
        notify('Expression lines updated.');
        return;
      }

      if (original.pendingEntry) {
        commit({
          ...project,
          items: project.items.map(current => current.id === original.id
            ? { ...original, expressions: nextLines, derivation: beginDerivation(nextLines), pendingEntry: false } : current),
        }, true);
        notify('Expression entered.');
        return;
      }

      const changes = nextLines.flatMap((line, index) => {
        const before = beforeLines[index];
        if (format(line) === format(before)) return [];
        return [{
          line: index,
          change: legacyChange(rewrite(before, line, 'Edit expression', {
            status: 'valid', reason: 'Edited mathematical input.',
          }), 'edit', true),
        }];
      });

      if (!changes.length) {
        draft = beforeLines.map(line => format(line)).join('\n');
        dirty = false;
        return;
      }

      commitStep(original, selectedStep?.id ?? 'original', changes);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The expression could not be parsed.', 'error');
    }
  }

  function transform() {
    if (!selectedMath || operation === 'Propose rewrite') return;
    try {
      const { line, expression } = selectedExpression({ ...selectedMath, expressions: selectedExpressions ?? selectedMath.expressions }, symbol);
      const rule: Partial<Record<Operation, string>> = {
        Distribute: 'distribute',
        Cancel: 'cancel',
        Factor: 'factor',
        'Combine like terms': 'combine',
        'Reduce fraction': 'execute',
        Evaluate: 'execute',
        'Balance equation': 'balance',
      };
      const id = rule[operation];
      const change = id
        ? previewRule(expression, { rule: id, source: operation === 'Balance equation' ? expression.id : symbol ?? expression.id, argument })
        : legacyChange(applyOperation(expression, operation, argument, symbol), operation, operation === 'Substitute');
      if (format(change.before) === format(change.after)) {
        notify('This operation leaves the expression unchanged.');
        return;
      }
      commitStep(selectedMath, selectedStep?.id ?? 'original', [{ line, change }]);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The operation could not be applied.', 'error');
    }
  }

  function experiment() {
    if (!selectedMath) return;

    try {
      const { line, expression } = selectedExpression({ ...selectedMath, expressions: selectedExpressions ?? selectedMath.expressions }, symbol);
      const change = rewrite(expression, parse(argument, newId()), 'Proposed rewrite');
      commitStep(selectedMath, selectedStep?.id ?? 'original', [{
        line, change: legacyChange(change, 'propose-rewrite', change.verdict.status !== 'valid'),
      }]);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enter a proposed expression.', 'error');
    }
  }

  function offsetSymbol(item: ExpressionItem, axis: 'x' | 'y', value: number) {
    if (!symbol || !Number.isFinite(value)) return;
    const offsets = {
      ...item.offsets,
      [symbol]: { ...(item.offsets?.[symbol] ?? { x: 0, y: 0 }), [axis]: Math.max(-200, Math.min(200, value)) },
    };
    commit({ ...project, items: project.items.map(current => current.id === item.id ? { ...item, offsets } : current) });
  }

  function halveRectangle(item: SpatialItem) {
    const bound = expressionItems.find(expression => expression.id === item.spec.expressionId);
    if (!bound) return;

    try {
      const before = bound.expressions[0];
      rectangleDimensions(item.spec.parameters, before);
      const value = before;

      if (value.kind === 'operation' && value.op === '=' && value.args[0].kind === 'symbol') {
        const [left, right] = value.args;
        const source = format(right).replaceAll('·', '').replaceAll('*', '');
        const area = source === 'hb' || source === 'bh' ? '(h/2)*(b/2)' : `(${format(right)})/4`;
        const change = rewrite(before, parse(`${format(left)}=${area}`, newId()), 'Halve dimensions', {
          status: 'valid',
          reason: 'Each dimension is multiplied by ½, so the area is multiplied by ¼.',
        });
        commitStep(bound, bound.derivation?.head ?? 'original', [{
          line: 0, change: legacyChange(change, 'halve-dimensions', true),
        }]);
      } else {
        const change = rewrite(before, parse(`(${format(before)})/4`, newId()), 'Halve dimensions', {
          status: 'valid',
          reason: 'The area is multiplied by ¼.',
        });
        commitStep(bound, bound.derivation?.head ?? 'original', [{
          line: 0, change: legacyChange(change, 'halve-dimensions', true),
        }]);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to scale this rectangle.', 'error');
    }
  }

  function renameItem(value: string) {
    if (!selected || !value.trim() || value.trim() === selected.name) return;
    commit({ ...project, items: project.items.map(item => item.id === selected?.id ? { ...item, name: value.trim() } : item) });
  }

  function updateParameter(item: SpatialItem, key: string, value: number | undefined) {
    if (value !== undefined && (!Number.isFinite(value) || Math.abs(value) > 1e6)) {
      notify('Enter a finite value between −1,000,000 and 1,000,000.', 'error');
      return;
    }
    if (key === 'parts' && value !== undefined && (!Number.isInteger(value) || value < 1)) {
      notify('Enter a positive whole number of parts, or clear the field to use the denominator.', 'error');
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
    commit({ ...project, items: project.items.map(current => current.id === item.id ? updated : current) });
    notice = '';
  }

  function followWrittenDenominator(item: SpatialItem, follow: boolean) {
    const spec = { ...item.spec, followWrittenDenominator: follow };
    commit({ ...project, items: project.items.map(current => current.id === item.id ? { ...item, spec } : current) });
  }

  function setBinding(item: SpatialItem, expressionId: string) {
    const existing = project.links.find(link => link.source === expressionId && link.target === item.id);
    const links = project.links.filter(link => link.id !== existing?.id && !(link.binding && link.target === item.id));
    if (expressionId) links.push({ id: existing?.id ?? newId(), source: expressionId, target: item.id, binding: true });
    commit({
      ...project,
      links,
      items: project.items.map(current => current.id === item.id
        ? { ...item, spec: { ...item.spec, expressionId: expressionId || undefined } } : current),
    });
  }

  function moveNodes(nodes: { id: string; position: Point }[]) {
    const positions = new Map(nodes.map(node => [node.id, node.position]));
    const deltas = new Map<string, Point>();
    let changed = false;

    for (const item of project.items) {
      const newPosition = positions.get(item.id);
      if (item.group && newPosition && !deltas.has(item.group) && (item.position.x !== newPosition.x || item.position.y !== newPosition.y)) {
        deltas.set(item.group, { x: newPosition.x - item.position.x, y: newPosition.y - item.position.y });
      }
    }

    const items = project.items.map(item => {
      const group = item.group ? deltas.get(item.group) : undefined;
      const position = group ? { x: item.position.x + group.x, y: item.position.y + group.y } : positions.get(item.id);
      if (!position || (position.x === item.position.x && position.y === item.position.y)) return item;
      changed = true;
      return { ...item, position };
    });

    if (changed) commit({ ...project, items });
  }

  function groupObjects() {
    if (selection.length < 2) return;
    const group = newId();
    commit({ ...project, items: project.items.map(item => selection.includes(item.id) ? { ...item, group } : item) });
    notify('Selected objects will move together.');
  }

  function ungroupObjects() {
    const groups = new Set(project.items.filter(item => selection.includes(item.id)).map(item => item.group).filter(Boolean));
    if (groups.size) commit({ ...project, items: project.items.map(item => groups.has(item.group) ? { ...item, group: undefined } : item) });
  }

  function alignObjects() {
    const items = project.items.filter(item => selection.includes(item.id));
    if (items.length < 2) return;
    const x = Math.min(...items.map(item => item.position.x));
    commit({ ...project, items: project.items.map(item => selection.includes(item.id) ? { ...item, position: { ...item.position, x } } : item) });
  }

  function removeObjects(ids: string[], edges: string[] = []) {
    if (!ids.length && !edges.length) return;
    const links = project.links.filter(link => !edges.includes(link.id) && !ids.includes(link.source) && !ids.includes(link.target));
    const disconnected = new Set(project.links.filter(link => link.binding && edges.includes(link.id)).map(link => link.target));
    const items = project.items.filter(item => !ids.includes(item.id)).map(item => {
      if (item.kind === 'spatial' && item.spec.expressionId
        && (ids.includes(item.spec.expressionId) || disconnected.has(item.id))) {
        return { ...item, spec: { ...item.spec, expressionId: undefined } };
      }
      return item;
    });
    commit({ ...project, items, links, clips: project.clips.filter(clip => !ids.includes(clip.objectId)) });
  }

  function connect(connection: { source: string; target: string }) {
    const { source, target } = connection;
    if (source === target) return;
    const expression = project.items.find(item => item.id === source);
    const destination = project.items.find(item => item.id === target);
    if (expression?.kind === 'expression' && destination?.kind === 'spatial') {
      if (destination.spec.expressionId !== source) setBinding(destination, source);
      return;
    }

    if (!project.links.some(link => link.source === source && link.target === target)) {
      commit({ ...project, links: [...project.links, { id: newId(), source, target }] });
    }
  }

  function exportFile() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.name.replace(/[^\w -]/g, '_') || 'workspace'}.axiom.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showFiles = false;
  }

  function openProject(next: Project) {
    commit(next, true);
    setFocus(next.items.length ? [next.items[0].id] : []);
    fitRequest++;
  }

  async function importFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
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
    const item = project.items.find(candidate => candidate.id === id);
    if (item?.kind !== 'expression') return;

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

  function expressionKeydown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (event.isComposing) return;

    if (event.key === 'Enter' && (!event.shiftKey || event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      applyDraft();
    } else if (event.key === 'Escape' && selectedMath) {
      draft = selectedExpressions?.map(line => format(line)).join('\n') ?? sourceText(selectedMath);
      dirty = false;
      event.currentTarget.blur();
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      const character = keypadCharacter(event.code);
      if (character !== undefined && character !== event.key) {
        event.preventDefault();
        const editor = event.currentTarget;
        editor.setRangeText(character, editor.selectionStart, editor.selectionEnd, 'end');
        draft = editor.value;
        dirty = true;
      }
    }
  }

  function shortcut(event: KeyboardEvent) {
    const modified = event.metaKey || event.ctrlKey;
    if (modified && event.key.toLowerCase() === 's') {
      event.preventDefault();
      persist();
      return;
    }

    const target = event.target instanceof Element ? event.target : undefined;
    if (target?.closest('input, textarea, select, [contenteditable]') || event.defaultPrevented || event.isComposing) return;
    if (modified && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }

    if (!modified && !event.altKey && selection.length === 1 && selectedMath) {
      const character = expressionCharacter(event.key, event.code);
      if (event.key === 'F2' || character !== undefined) {
        event.preventDefault();
        void editExpression(selectedMath.id, character);
        return;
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
    return spatialTools.find(tool => tool.kind === item.spec.kind)?.icon ?? Square;
  }

  function parameterFields(item: SpatialItem): { key: string; name: string; fallback?: number }[] {
    const { kind } = item.spec;
    if (kind === 'rectangle') return [{ key: 'b', name: 'Base (b)', fallback: 8 }, { key: 'h', name: 'Height (h)', fallback: 6 }];
    if (kind === 'square') return [{ key: 'b', name: 'Side (b)', fallback: 8 }];
    if (kind === 'circle') return [{ key: 'radius', name: 'Radius', fallback: 4 }];
    if (kind.startsWith('fraction')) return [{ key: 'parts', name: 'Parts override' }];
    if (kind === 'algebra-area') return [{ key: 'a', name: 'a', fallback: 3 }, { key: 'b', name: 'b', fallback: 2 }];

    if (kind === 'graph' || kind === 'plane') {
      const fields = [
        { key: 'xMin', name: 'x min', fallback: -2 }, { key: 'xMax', name: 'x max', fallback: 6 },
        { key: 'yMin', name: 'y min' }, { key: 'yMax', name: 'y max' },
      ];
      if (item.spec.expressionId) {
        fields.unshift({ key: 'marker', name: 'Sample x', fallback: 2 });
        const expression = expressionItems.find(value => value.id === item.spec.expressionId)?.expressions[0];
        if (expression) {
          const variables = new Set(walk(expression).flatMap(part => part.kind === 'symbol' && !['x', 'y', 'π', 'e'].includes(part.value) ? [part.value] : []));
          for (const variable of variables) fields.push({ key: variable, name: variable, fallback: 1 });
        }
      }
      return fields;
    }

    return [];
  }

  function result(item: ExpressionItem): string {
    const line = item.expressions.length - 1;
    const anchor = projectionAnchor(item.derivation, line);
    const conditions = item.derivation ? stepAt(item.derivation).conditions[line] : undefined;
    return semanticLabel(anchor?.expression ?? item.expressions[line], conditions);
  }
</script>

<svelte:window onkeydown={shortcut} />

<div class="studio" class:dark>
  <header class="app-header">
    <div class="brand">
      <div class="brand-mark"><Sigma size={20} strokeWidth={2} /></div>
      <span>Axiom</span>
      <span class="brand-divider"></span>
      <span class="brand-caption">Math Studio</span>
    </div>
    <div class="document-heading">
      <input aria-label="Workspace name" class="document-name" value={project.name}
        onchange={(event) => {
          const name = event.currentTarget.value.trim();
          if (name && name !== project.name) commit({ ...project, name });
          else event.currentTarget.value = project.name;
        }} />
      <span class="save-status"><span class="status-dot"></span>{savedStatus}</span>
    </div>
    <div class="header-actions">
      <div class="header-history">
        <IconButton icon={Undo2} label="Undo" onclick={undo} disabled={!undoStack.length} />
        <IconButton icon={Redo2} label="Redo" onclick={redo} disabled={!redoStack.length} />
      </div>
      <span class="action-divider"></span>
      <div class="menu-anchor">
        <IconButton icon={FolderOpen} label="Workspace files" onclick={() => showFiles = !showFiles} active={showFiles} />
        {#if showFiles}
          <div class="dropdown file-menu">
            <button type="button" onclick={() => fileInput.click()}><FolderOpen size={16} /> Open workspace file</button>
            <button type="button" onclick={exportFile}><Save size={16} /> Export workspace</button>
            <button type="button" onclick={() => {
              try {
                const saved = openLocal();
                if (saved) openProject(saved);
                else notify('No locally saved workspace yet.');
              } catch {
                notify('The saved workspace could not be opened.', 'error');
              }
              showFiles = false;
            }}><FolderOpen size={16} /> Reopen local workspace</button>
            <button type="button" onclick={() => {
              openProject({ version: 1, name: 'Untitled workspace', items: [], links: [], clips: [] });
              showFiles = false;
            }}><Plus size={16} /> New workspace</button>
            <button type="button" onclick={() => {
              openProject(demoProject());
              seek(1.5);
              showFiles = false;
            }}><Sigma size={16} /> Load example workspace</button>
          </div>
        {/if}
      </div>
      <input type="file" accept=".json,application/json" bind:this={fileInput} onchange={importFile} hidden />
      <IconButton icon={dark ? Sun : Moon} label={dark ? 'Use light theme' : 'Use dark theme'} onclick={toggleTheme} />
      <button type="button" class="save-button" aria-label="Save workspace" onclick={() => persist()}><Save size={15} /> <span>Save</span></button>
    </div>
  </header>

  <div class="studio-main" class:sidebar-hidden={!leftOpen}>
    {#if leftOpen}
      <aside class="library" aria-label="Workspace objects and tools">
        <div class="panel-heading"><h2>Workspace</h2><IconButton icon={PanelLeftClose} label="Collapse workspace panel" onclick={() => leftOpen = false} /></div>
        <div class="library-section tools-section">
          <p class="section-label">CREATE</p>
          <button type="button" class="library-tool add-expression" onclick={addExpression}>
            <FunctionSquare size={17} /> <span>Expression</span><Plus size={14} class="trailing-icon" />
          </button>
          {#each spatialTools.slice(0, 2) as tool (tool.kind)}
            <button type="button" class="library-tool" onclick={() => addSpatial(tool)}>
              <tool.icon size={17} /> <span>{tool.name}</span><Plus size={14} class="trailing-icon" />
            </button>
          {/each}
          <button type="button" class="library-tool more-tools" aria-expanded={showShapes} onclick={() => showShapes = !showShapes}>
            <Grid2X2 size={17} /> <span>More objects</span><ChevronDown size={14} class={showShapes ? 'rotated' : ''} />
          </button>
          {#if showShapes}
            <div class="spatial-menu">
              {#each spatialTools.slice(2) as tool (tool.kind)}
                <button type="button" class="library-tool" onclick={() => addSpatial(tool)}><tool.icon size={16} /> <span>{tool.name}</span></button>
              {/each}
            </div>
          {/if}
        </div>
        <div class="library-section objects-section">
          <div class="section-heading"><p class="section-label">OBJECTS</p><span>{project.items.length}</span></div>
          {#each project.items as item (item.id)}
            {@const Icon = itemIcon(item)}
            <button type="button" class="object-row" class:active={selection.includes(item.id)}
              aria-pressed={selection.includes(item.id)} onclick={(event) => choose(item, event.shiftKey || event.metaKey || event.ctrlKey)}>
              <Icon size={17} strokeWidth={1.75} /> <span>{item.name}</span>
              {#if item.kind === 'spatial' && item.spec.expressionId}<Link2 size={13} class="trailing-icon" />{/if}
            </button>
          {:else}
            <p class="empty-copy">Add an object to start.</p>
          {/each}
        </div>
        <div class="library-footer">
          <IconButton icon={Group} label="Group selected objects" onclick={groupObjects} disabled={selection.length < 2} />
          <IconButton icon={AlignStartVertical} label="Align selected objects left" onclick={alignObjects} disabled={selection.length < 2} />
          <IconButton icon={Trash2} label="Delete selected objects" onclick={() => removeObjects(selection)} disabled={!selection.length} />
        </div>
      </aside>
    {/if}

    <div class="work-area" class:inspector-hidden={!rightOpen}>
      <div class="canvas-column">
        <div class="canvas-heading">
          {#if !leftOpen}
            <IconButton icon={PanelLeftOpen} label="Expand workspace panel" onclick={() => leftOpen = true} />
          {/if}
          <Layers3 size={16} strokeWidth={1.75} />
          <span>Canvas</span>
          <span class="canvas-count">{project.items.length} {project.items.length === 1 ? 'object' : 'objects'}</span>
          {#if !rightOpen}
            <div class="expand-inspector"><IconButton icon={PanelRightOpen} label="Expand inspector" onclick={() => rightOpen = true} /></div>
          {/if}
        </div>
        <div class="canvas" aria-label="Mathematical workspace">
          <WorkspaceCanvas {visuals} links={project.links} focused={selection} {symbol} {dark} {fitRequest} {centerRequest}
            {playbackFocus} {presenting} onEdit={editExpression} onFocus={setFocus} onSymbol={focusSymbol} onMove={moveNodes} onConnect={connect} onDelete={removeObjects} onMathAction={runMathAction}
            onInspectSubstitution={inspectSubstitution} onApplySubstitution={applySubstitution}
            onBrowseStep={browseMathStep} onActivateBranch={activateMathBranch} onAuthorStep={authorMathStep} onResizeMath={resizeMath} />
          {#if !project.items.length}
            <div class="empty-canvas"><Sigma size={29} /><strong>Your canvas is empty</strong>
              <button type="button" class="primary-button" onclick={addExpression}><Plus size={15} /> Add expression</button>
            </div>
          {/if}
        </div>
      </div>

      {#if rightOpen}
        <aside class="inspector" aria-label="Properties inspector">
          <div class="panel-heading"><h2><Settings2 size={16} /> Inspector</h2>
            <IconButton icon={PanelRightClose} label="Collapse inspector" onclick={() => rightOpen = false} /></div>
          <div class="inspector-body">
            {#if selection.length > 1}
              <div class="inspector-section">
                <p class="section-label">SELECTION</p>
                <p class="empty-copy">{selection.length} objects selected</p>
                <div class="selection-actions">
                  <button type="button" class="secondary-button" onclick={groupObjects}><Group size={15} /> Group</button>
                  <button type="button" class="secondary-button" onclick={alignObjects}><AlignStartVertical size={15} /> Align left</button>
                </div>
                <button type="button" class="secondary-button" onclick={ungroupObjects}>Ungroup</button>
              </div>
            {:else if selected}
              {@const Icon = itemIcon(selected)}
              <div class="inspector-object">
                <span class="inspector-object-icon"><Icon size={20} strokeWidth={1.65} /></span>
                <div>
                  <input class="item-name" aria-label="Object name" value={selected.name} onchange={(event) => renameItem(event.currentTarget.value)} />
                  <div class="object-type">{selected.kind === 'expression' ? 'Mathematical expression' : 'Spatial representation'}</div>
                </div>
              </div>
              {#if selected.kind === 'expression'}
                <div class="inspector-section source-section">
                  <label class="field-title" for="expression-source">{time < duration ? 'Final expression' : 'Expression'}</label>
                  <div class="expression-editor">
                    <Code2 size={15} />
                    <textarea id="expression-source" rows="2" spellcheck="false" bind:this={sourceInput} bind:value={draft}
                      oninput={() => dirty = true}
                      onkeydown={expressionKeydown}></textarea>
                  </div>
                  <p class="input-hint">Enter applies edits. Shift+Enter adds a line.</p>
                  {#if dirty}<button type="button" class="secondary-button edit-button" onclick={applyDraft}>Apply expression</button>{/if}
                  {#if selectedGlyph}
                    <div class="symbol-detail">
                      <span>Selected symbol</span>
                      <strong>{selectedGlyph.kind === 'text' ? selectedGlyph.text : selectedGlyph.label ?? 'Operator'}</strong>
                      <IconButton icon={X} label="Clear symbol selection" onclick={() => symbol = undefined} size={13} />
                    </div>
                    <div class="fields-grid symbol-position">
                      {#each ['x', 'y'] as axis}
                        <label>{axis.toUpperCase()} offset
                          <input type="number" step="1" min="-200" max="200"
                            value={symbol && selected.offsets?.[symbol]?.[axis as 'x' | 'y'] || 0}
                            onchange={(event) => {
                              if (selected?.kind === 'expression') offsetSymbol(selected, axis as 'x' | 'y', event.currentTarget.valueAsNumber);
                            }} />
                        </label>
                      {/each}
                    </div>
                  {/if}
                  {#if result(selected)}
                    <div class="computed-result"><span>Value</span><strong>{result(selected)}</strong></div>
                  {/if}
                </div>
                <div class="inspector-section transformation-section">
                  <h3>Transform</h3>
                  <label class="field-title" for="operation">Operation</label>
                  <div class="select-wrap">
                    <select id="operation" bind:value={operation}>
                      {#each operations as value}<option {value}>{value}</option>{/each}
                      <option value="Propose rewrite">Propose rewrite</option>
                    </select><ChevronDown size={15} />
                  </div>
                  {#if ['Substitute', 'Balance equation', 'Propose rewrite'].includes(operation)}
                    <label class="field-title argument-label" for="argument">{operation === 'Propose rewrite' ? 'Proposed expression' : 'Argument'}</label>
                    <input id="argument" class="field-input" bind:value={argument}
                      placeholder={operation === 'Substitute' ? 'x=2' : operation === 'Balance equation' ? '+2' : 'Enter a replacement'} />
                  {/if}
                  <button type="button" class="primary-button apply-transform" onclick={() => String(operation) === 'Propose rewrite' ? experiment() : transform()}>
                    <Sigma size={16} /> Apply transformation
                  </button>
                  <details class="animation-options">
                    <summary>Animation settings</summary>
                    <div class="fields-grid">
                      <label>Duration (s)<input type="number" min="0.1" max="20" step="0.05" value={stepDuration}
                        onchange={(event) => stepDuration = Math.min(20, Math.max(0.1, event.currentTarget.valueAsNumber || 1.25))} /></label>
                      <label>Easing<select bind:value={easing}><option value="ease-in-out">Ease in/out</option>
                        <option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option></select></label>
                    </div>
                  </details>
                </div>
              {:else}
                <div class="inspector-section">
                  <h3>Spatial properties</h3>
                  <label class="field-title" for="binding">Bound expression</label>
                  {#if ['fraction-bar', 'fraction-circle'].includes(selected.spec.kind)}
                    <label class="field-title">
                      <input
                        type="checkbox"
                        checked={selected.spec.followWrittenDenominator !== false}
                        onchange={(event) => selected?.kind === 'spatial'
                          && followWrittenDenominator(selected, event.currentTarget.checked)}
                      />
                      Follow written denominator
                    </label>
                  {/if}
                  <div class="select-wrap">
                    <select id="binding" value={selected.spec.expressionId ?? ''} onchange={(event) => {
                      if (selected?.kind === 'spatial') setBinding(selected, event.currentTarget.value);
                    }}>
                      <option value="">Unbound</option>
                      {#each expressionItems as item (item.id)}<option value={item.id}>{item.name}</option>{/each}
                    </select><ChevronDown size={15} />
                  </div>
                  <div class="fields-grid">
                    {#each parameterFields(selected) as field (field.key)}
                      <label>{field.name}
                        <input type="number" step={field.key === 'parts' ? '1' : 'any'}
                          min={field.key === 'parts' ? 1 : undefined}
                          placeholder={field.fallback === undefined ? 'Auto' : undefined}
                          value={selected.spec.parameters[field.key] ?? field.fallback ?? ''}
                          onchange={(event) => {
                            if (selected?.kind !== 'spatial') return;
                            const input = event.currentTarget;
                            const automatic = field.fallback === undefined && !input.value && !input.validity.badInput;
                            updateParameter(selected, field.key, automatic ? undefined : input.valueAsNumber);
                          }} />
                      </label>
                    {/each}
                  </div>
                  {#if selected.spec.kind === 'rectangle' && selected.spec.expressionId}
                    <button type="button" class="secondary-button edit-button" onclick={() => {
                      if (selected?.kind === 'spatial') halveRectangle(selected);
                    }}>Halve both dimensions</button>
                  {/if}
                  {#if selectedVisual?.error}<p class="input-hint">{selectedVisual.error}</p>{/if}
                </div>
              {/if}
              {#if selected.group}
                <div class="inspector-section"><button type="button" class="secondary-button" onclick={ungroupObjects}>Ungroup object</button></div>
              {/if}
            {:else}
              <div class="inspector-section"><p class="empty-copy">Select an object to edit its properties.</p></div>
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

      <Timeline tracks={plan.tracks} {duration} {time} {playing} playingStep={activeStep?.id} {canAdvance} collapsed={timelineClosed}
        toggleCollapsed={() => timelineClosed = !timelineClosed} {seek} {play} {playClip} {playNext} />
    </div>
  </div>
</div>
