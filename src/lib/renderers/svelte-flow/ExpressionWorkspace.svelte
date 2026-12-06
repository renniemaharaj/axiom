<script lang="ts">
  import { getContext, onDestroy, tick } from 'svelte';
  import {
    ArrowLeftRight,
    BookOpen,
    Brackets,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    Divide,
    Ellipsis,
    Equal,
    Eye,
    Hand,
    History,
    Merge,
    Pencil,
    Play,
    Sigma,
    X,
  } from 'lucide-svelte';
  import MathGlyph from '../../components/MathGlyph.svelte';
  import { animationFrame, planMathematicalAnimation } from '../../engine/animation/animation';
  import { layoutNotation } from '../../engine/layout/notation';
  import { format, walk } from '../../engine/mathematics/expression';
  import { pendingShift, type ShiftDirection } from '../../engine/mathematics/pending-shift';
  import { indexExpression } from '../../engine/mathematics/structure';
  import {
    describeNormalization,
    factorPairs,
    normalizationCandidates,
  } from '../../engine/transformations/normalization';
  import {
    actionsFor,
    containingTerm,
    dragRules,
    explainElement,
    matchingPendingShifts,
    pendingShiftTargets,
    previewRule,
    traceRule,
    type MathematicalChange,
    type RuleRequest,
  } from '../../engine/transformations/registry';
  import type { Scene } from '../../engine/scene/model';
  import {
    beginDerivation,
    branchColor,
    branchOf,
    branchOrder,
    ownedSteps,
    stepAt,
    stepLabel,
    stepPath,
    stepText,
  } from '../../workspace/derivations';
  import type { MathSelection } from '../../workspace/timeline';
  import type { ExpressionItem, VisualItem } from '../../workspace/project';
  import { mathInteraction, type CrossTilePreview, type MathInteraction } from './mathInteraction';
  import MathHint from './MathHint.svelte';
  import SvgScene from './SvgScene.svelte';

  const {
    item,
    initialScene,
    selected,
    onSelect,
    view,
    explanations,
    committedTrace,
  }: {
    item: ExpressionItem;
    initialScene: Scene;
    selected: boolean;
    view?: MathSelection | undefined;
    explanations: boolean;
    committedTrace?: VisualItem['committedTrace'];
    onSelect: (owner: string) => void;
  } = $props();

  const session = getContext<MathInteraction>(mathInteraction);
  const icons = {
    play: Play,
    group: Brackets,
    combine: Merge,
    factor: Sigma,
    balance: Equal,
    fraction: Divide,
    edit: Pencil,
    substitute: ArrowLeftRight,
  };
  const placements = ['onto', 'before', 'after'] as const;
  const transformations = ['Individual', 'Balanced'] as const;
  const shiftDirections = ['left', 'right'] as const;
  const modes = [
    'actions',
    'explain',
    'inverse',
    'parameter',
    'confirm',
    'notation',
    'history',
    'choose',
  ] as const;
  type Mode = (typeof modes)[number];
  type Notation = ShiftDirection | 'normalize' | 'pending';
  type TransformationMode = 'Individual' | 'Balanced';
  type Offer = ReturnType<typeof actionsFor>[number];
  type PointerGesture = { id: number; source: string; x: number; y: number; active: boolean };

  let viewport: HTMLDivElement;
  let overlay = $state<HTMLDivElement>();
  let dial = $state<HTMLButtonElement>();
  let selectedOwners = $state<string[]>([]);
  const folded = $state<Record<string, boolean>>({});
  let mode = $state<Mode>('actions');
  let anchor = $state<{ x: number; y: number }>();
  let open = $state(false);
  let more = $state(false);
  let error = $state('');
  let parameter = $state('');
  let offer = $state<Offer>();
  let draft = $state<MathematicalChange>();
  let foreign = $state.raw<CrossTilePreview>();
  let availableDrops = $state<MathematicalChange[]>([]);
  let hoverTarget = $state<string>();
  let pickup = $state(false);
  let partner = $state<string>();
  let notation = $state<Notation>('left');
  let transformationMode = $state<TransformationMode>('Individual');
  let balanceChoice = $state('defer');
  let pointer = $state<PointerGesture>();
  let dragPoint = $state<{ x: number; y: number }>();
  let animated = $state.raw<Scene>();
  let animationId = 0;
  let suppressClick = false;

  const derivation = $derived(item.derivation ?? beginDerivation(item.expressions));
  const step = $derived(stepAt(derivation, view?.step));
  const branches = $derived(branchOrder(derivation));
  const branch = $derived(
    branches.find((branch) => branch.id === view?.branch) ?? branchOf(derivation, step.id),
  );
  const path = $derived(stepPath(derivation, branch.tip));
  const position = $derived(path.findIndex((candidate) => candidate.id === step.id));
  const historical = $derived(step.id !== branch.tip);
  const displayingHead = $derived(step.id === derivation.head);
  const focus = $derived(selectedOwners.at(-1));
  const selection = $derived.by(() => {
    const line = step.expressions.findIndex(
      (expression) => focus && indexExpression(expression).has(focus),
    );
    const root = step.expressions[line];
    const node = root && focus ? indexExpression(root).get(focus)?.node : undefined;
    return root && node ? { line, root, node } : undefined;
  });
  const actions = $derived.by(() => {
    if (!selection) return [];
    const secondary = selectedOwners.length === 2 ? selectedOwners[0] : undefined;
    return actionsFor(selection.root, selection.node.id, secondary).filter((action) => {
      if (
        action.id.startsWith('compensate-') ||
        action.id === 'defer-left' ||
        action.id === 'defer-right'
      )
        return false;
      return (
        selectedOwners.length < 2 ||
        ['commute', 'combine', 'factor', 'cancel', 'combine-powers'].includes(action.id)
      );
    });
  });
  const glyphSize = $derived.by(() => {
    if (!item.dimensions) return item.id === 'quadratic' ? 35 : 39;
    const controls = derivation.steps.length > 1 ? 86 : 57;
    const height = (item.dimensions.height - controls - 16) / 1.08;
    return Math.max(20, Math.min(40, item.dimensions.width / 8, height));
  });
  const scene = $derived(
    displayingHead && !item.dimensions
      ? initialScene
      : layoutNotation(step.expressions, glyphSize, item.offsets),
  );
  const candidates = $derived(
    mode === 'notation' && notation === 'normalize' && selection
      ? normalizationCandidates(selection.root, selection.node.id).slice(0, 50)
      : [],
  );
  const candidate = $derived(candidates.find((entry) => entry.node.id === partner));
  const safeScale = $derived(candidate?.scales.find((scale) => scale.recommended));
  const pending = $derived(selection ? pendingShift(selection.node) : undefined);
  const consumptionTargets = $derived(
    mode === 'notation' && notation === 'pending' && selection
      ? pendingShiftTargets(selection.node)
      : [],
  );
  const balancedShift = $derived(
    mode === 'notation' &&
      transformationMode === 'Balanced' &&
      (notation === 'left' || notation === 'right'),
  );
  const partners = $derived(
    balancedShift && selection ? factorPairs(selection.root, selection.node.id) : [],
  );
  const pendingMatches = $derived(
    balancedShift && selection && (notation === 'left' || notation === 'right')
      ? matchingPendingShifts(selection.root, selection.node.id, notation)
      : [],
  );
  const selectedPending = $derived(
    pendingMatches.find((entry) => balanceChoice === 'pending:' + entry.id),
  );
  const selectedPeer = $derived(partners.find((entry) => balanceChoice === 'partner:' + entry.id));
  const participants = $derived(
    mode === 'notation'
      ? [
          ...selectedOwners,
          ...[partner, selectedPeer?.id, selectedPending?.id].filter((id): id is string => !!id),
        ]
      : selectedOwners,
  );
  const structure = $derived(selection ? containingTerm(selection.root, selection.node.id) : undefined);
  const highlighted = $derived(
    participants.flatMap((id) => {
      const node = selection && indexExpression(selection.root).get(id)?.node;
      return node ? walk(node).map((part) => part.id) : [id];
    }),
  );
  const parent = $derived(selection && indexExpression(selection.root).get(selection.node.id)?.parent);
  const info = $derived(selection ? explainElement(selection.node) : undefined);

  const dragTargets = $derived.by(() => {
    if ((!pointer?.active && !pickup) || !focus || !selection) return {};
    const root = selection.root;
    const all = new Set(
      scene.elements.map((part) => part.owner).filter((id): id is string => !!id && id !== focus),
    );
    const valid: Record<string, number> = {};
    for (const target of [...all].slice(0, 160)) {
      if (placements.some((placement) => dragRules(root, focus, target, placement).length)) {
        valid[target] = 1;
      }
    }
    return valid;
  });
  const targets = $derived(
    mode === 'notation'
      ? Object.fromEntries<number>([
          ...candidates.map(
            (entry, index) =>
              [entry.node.id, entry.scales[0]?.recommended ? index + 1 : index + 2] as const,
          ),
          ...consumptionTargets.map((entry) => [entry.id, 1] as const),
          ...partners.map((entry) => [entry.id, 1] as const),
          ...pendingMatches.map((entry) => [entry.id, 1] as const),
        ])
      : dragTargets,
  );
  const targetQualities = $derived(
    Object.fromEntries(
      candidates.map((entry, index) => {
        const quality = !entry.scales[0]?.recommended ? 'low' : index === 0 ? 'high' : 'moderate';
        return [entry.node.id, quality] as const;
      }),
    ),
  );

  $effect(() => {
    if (!selected && open) {
      open = false;
      closeTransient();
    }
  });

  $effect(() => {
    const element = overlay;
    if (!open || !element) return;
    const scroll = viewport;
    const canvas = scroll.closest('.svelte-flow__viewport');
    const observer = new MutationObserver(place);
    if (canvas) observer.observe(canvas, { attributes: true, attributeFilter: ['style'] });
    const resize = new ResizeObserver(place);
    resize.observe(scroll);
    resize.observe(element);
    window.addEventListener('resize', place);
    scroll.addEventListener('scroll', place);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', place);
      scroll.removeEventListener('scroll', place);
    };
  });

  $effect(() => {
    if (open && scene) {
      const activeMode = mode;
      const element = focus;
      void tick().then(() => {
        if (mode === activeMode && focus === element) place();
      });
    }
  });

  $effect(() => {
    const trace = committedTrace;
    if (!trace) {
      cancelAnimationFrame(animationId);
      animated = undefined;
      return;
    }
    runAnimation(trace);
    return () => cancelAnimationFrame(animationId);
  });

  onDestroy(() => cancelAnimationFrame(animationId));

  function portal(element: HTMLDivElement) {
    const parent = element.closest('.studio');
    parent?.append(element);
    return { destroy: () => element.remove() };
  }

  function elementFor(owner: string): HTMLElement | SVGElement | undefined {
    return [...viewport.querySelectorAll<SVGElement>('[data-symbol]')].find(
      (element) => element.dataset.symbol === owner,
    );
  }

  function toolbarAnchor() {
    if (mode === 'history') return dial ?? viewport;
    return focus ? (elementFor(focus) ?? viewport) : viewport;
  }

  function place() {
    if (!open || !overlay || !viewport) return;
    const element = toolbarAnchor();
    const rect = element.getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    const clipped =
      mode !== 'history' &&
      (rect.bottom < bounds.top - 45 ||
        rect.top > bounds.bottom ||
        rect.right < bounds.left ||
        rect.left > bounds.right);
    if (
      clipped ||
      rect.right < 0 ||
      rect.left > window.innerWidth ||
      rect.bottom < 0 ||
      rect.top > window.innerHeight
    ) {
      anchor = undefined;
      return;
    }

    const width = overlay.offsetWidth;
    const height = overlay.offsetHeight;
    const x = Math.min(window.innerWidth - width - 8, Math.max(8, rect.left + (rect.width - width) / 2));
    const above = rect.top - height - 8;
    const below = rect.bottom + 8;
    const y = above >= 8 ? above : Math.min(below, window.innerHeight - height - 8);
    anchor = { x, y: Math.max(8, y) };
  }

  function closeTransient() {
    more = false;
    partner = undefined;
    balanceChoice = 'defer';
    parameter = '';
    draft = undefined;
    offer = undefined;
    pickup = false;
    availableDrops = [];
    foreign = undefined;
    hoverTarget = undefined;
    error = '';
  }

  function dismiss(restoreFocus = false) {
    open = false;
    closeTransient();
    if (restoreFocus) {
      if (mode === 'history') dial?.focus();
      else if (focus) elementFor(focus)?.focus();
    }
    mode = 'actions';
  }

  function select(owner: string, event?: MouseEvent | KeyboardEvent) {
    if (suppressClick) return;
    if (mode === 'notation' && focus && targets[owner] !== undefined) {
      if (notation === 'normalize') choosePartner(owner);
      else if (notation === 'pending') partner = owner;
      else if (pendingMatches.some((node) => node.id === owner)) balanceChoice = 'pending:' + owner;
      else balanceChoice = 'partner:' + owner;
      return;
    }
    if (pickup && focus && selection && owner !== focus) {
      const root = selection.root;
      const source = focus;
      const rules = placements.flatMap((placement) => dragRules(root, source, owner, placement));
      finishDrop(rules);
      return;
    }
    closeTransient();
    const first = selectedOwners[0];
    const multiple =
      event?.shiftKey &&
      first &&
      first !== owner &&
      step.expressions.some((line) => {
        const index = indexExpression(line);
        return index.has(first) && index.has(owner);
      });
    selectedOwners = multiple ? [first, owner] : [owner];
    onSelect(owner);
    mode = 'actions';
    open = true;
    if (!multiple && selection && pending && pendingShiftTargets(selection.node).length)
      openNotation('pending');
    if (event instanceof KeyboardEvent && ['Enter', ' '].includes(event.key)) {
      void tick().then(() => focusOverlay());
    }
  }

  function focusOverlay() {
    const control =
      overlay?.querySelector<HTMLElement>('[data-primary-control]') ??
      overlay?.querySelector<HTMLButtonElement>('button');
    control?.focus();
  }

  function navigate(event: KeyboardEvent, owner: string) {
    const root = step.expressions.find((line) => indexExpression(line).has(owner));
    if (!root) return;
    const index = indexExpression(root);
    const selected = index.get(owner);
    if (!selected) return;
    if (event.key === 'F10' || (event.key === 'ArrowDown' && event.altKey)) {
      event.preventDefault();
      event.stopPropagation();
      select(owner);
      void tick().then(() => overlay?.querySelector<HTMLButtonElement>('button')?.focus());
      return;
    }
    if (event.key === 'Enter' && event.altKey) {
      event.stopPropagation();
      event.preventDefault();
      select(owner);
      const action = actionsFor(root, owner).find((command) => command.id === 'execute');
      if (action) beginAction(action, false);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss(true);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'ArrowUp' && selected.parent) {
      select(selected.parent.id, event);
      elementFor(selected.parent.id)?.focus();
      return;
    }
    if (event.key === 'ArrowDown' && selected.node.kind === 'operation') {
      const child = selected.node.args[0];
      select(child.id, event);
      elementFor(child.id)?.focus();
      return;
    }

    const owners = [...new Set(scene.elements.flatMap((part) => (part.owner ? [part.owner] : [])))];
    const next = owners[owners.indexOf(owner) + (event.key === 'ArrowLeft' ? -1 : 1)];
    if (next && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      select(next, event);
      elementFor(next)?.focus();
      elementFor(next)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function inspectFactor(event: PointerEvent) {
    if (mode !== 'notation' || !(event.target instanceof Element)) return;
    hoverTarget = event.target.closest<SVGElement>('[data-symbol]')?.dataset.symbol;
  }

  function startPointer(event: PointerEvent) {
    const glyph =
      event.target instanceof Element ? event.target.closest<SVGElement>('[data-symbol]') : null;
    if (
      !glyph?.dataset.symbol ||
      event.button !== 0 ||
      pickup ||
      (mode === 'notation' && targets[glyph.dataset.symbol] !== undefined)
    )
      return;
    pointer = {
      id: event.pointerId,
      source: glyph.dataset.symbol,
      x: event.clientX,
      y: event.clientY,
      active: false,
    };
  }

  function choicesAt(event: PointerEvent) {
    if (!pointer || !selection) return [];
    const node = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<SVGElement>('[data-symbol]');
    foreign = undefined;
    if (!node?.dataset.symbol) {
      hoverTarget = undefined;
      const bounds = viewport.getBoundingClientRect();
      const side =
        event.clientX > pointer.x + 10 &&
        event.clientX <= bounds.right + 110 &&
        event.clientY >= bounds.top - 16 &&
        event.clientY <= bounds.bottom + 16;
      if (side && selection.node.kind === 'operation' && selection.node.op === '%') {
        return [previewRule(selection.root, { rule: 'translate-percent', source: pointer.source })];
      }
      return [];
    }
    if (!viewport.contains(node)) {
      const destination = node.closest<HTMLElement>('[data-math-tile]');
      const targetTile = destination?.dataset.mathTile;
      const targetStep = destination?.dataset.mathStep;
      if (!targetTile || !targetStep) return [];
      foreign = session.inspectSubstitution({
        tile: item.id,
        step: step.id,
        element: pointer.source,
        targetTile,
        targetStep,
        targetElement: node.dataset.symbol,
      });
      return foreign ? [foreign.change] : [];
    }

    hoverTarget = node.dataset.symbol;
    const box = node.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / Math.max(1, box.width);
    const placement = fraction < 0.27 ? 'before' : fraction > 0.73 ? 'after' : 'onto';
    if (pendingShift(selection.node)) {
      return dragRules(selection.root, pointer.source, hoverTarget, 'onto');
    }
    const rules = dragRules(selection.root, pointer.source, hoverTarget, placement);
    if (rules.length || placement !== 'onto') return rules;
    return dragRules(selection.root, pointer.source, hoverTarget, fraction < 0.5 ? 'before' : 'after');
  }

  function movePointer(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return;
    if (!pointer.active) {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 7) return;
      pointer.active = true;
      viewport.setPointerCapture(event.pointerId);
      select(pointer.source);
      open = false;
    }

    dragPoint = { x: event.clientX, y: event.clientY };
    availableDrops = choicesAt(event);
  }

  function endPointer(event: PointerEvent, cancelled = false) {
    if (pointer?.id !== event.pointerId) return;
    const active = pointer.active;
    pointer = undefined;
    dragPoint = undefined;
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    if (cancelled) {
      dismiss();
      return;
    }
    if (!active) return;

    suppressClick = true;
    setTimeout(() => (suppressClick = false));
    finishDrop(availableDrops);
  }

  function finishDrop(rules: MathematicalChange[]) {
    pickup = false;
    if (!rules.length) {
      error = 'This target has no valid transformation for the selected element.';
      mode = 'actions';
      open = true;
      return;
    }

    if (rules.length > 1) {
      availableDrops = rules;
      mode = 'choose';
      open = true;
      return;
    }

    const [change] = rules;
    if (!change) return;
    if (
      change.proof === 'conditional' ||
      change.proof === 'modification' ||
      change.rule === 'normalize' ||
      historical
    ) {
      inspectDrop(change);
      open = true;
      return;
    }
    apply(change);
  }

  function inspectDrop(change: MathematicalChange) {
    if (change.rule === 'normalize' && selection && change.request?.target) {
      openNotation('normalize');
      partner = change.request.target;
      parameter = change.request.argument ?? '';
      return;
    }

    draft = change;
    mode = 'confirm';
  }

  function choosePartner(owner: string) {
    const pair = candidates.find((entry) => entry.node.id === owner);
    if (!pair) return;
    partner = owner;
    parameter = pair.scales.find((value) => value.recommended)?.scale.toString() ?? '';
    error = '';
  }

  function defaultBalance() {
    const deferred = pendingMatches[0];
    const peer = partners[0];
    if (deferred) return 'pending:' + deferred.id;
    if (peer) return 'partner:' + peer.id;
    return 'defer';
  }

  function openNotation(command: Notation, nextMode?: TransformationMode) {
    mode = 'notation';
    notation = command;
    transformationMode =
      nextMode ?? (command === 'normalize' || command === 'pending' ? 'Balanced' : 'Individual');
    parameter =
      command === 'pending' && consumptionTargets.length === 1 ? String(pending?.places ?? 1) : '1';
    partner =
      command === 'pending' && consumptionTargets.length === 1 ? consumptionTargets[0]?.id : undefined;
    balanceChoice = defaultBalance();
    if (command === 'normalize') {
      parameter = '';
      const [single] = candidates;
      if (single && candidates.length === 1) choosePartner(single.node.id);
    }
    error = '';
  }

  function changeMode(nextMode: TransformationMode) {
    if (nextMode === transformationMode) return;
    openNotation(notation === 'normalize' && nextMode === 'Individual' ? 'left' : notation, nextMode);
  }

  const notationPreview = $derived.by(() => {
    if (mode !== 'notation' || !selection) return;
    const source = selection.node.id;
    const argument = parameter;
    let request: RuleRequest;
    if (notation === 'normalize' || notation === 'pending') {
      if (!partner) return;
      request = {
        rule: notation === 'normalize' ? 'normalize' : 'consume-shift',
        source,
        target: partner,
        argument,
      };
    } else if (transformationMode === 'Individual') {
      request = { rule: 'shift-' + notation, source, argument };
    } else if (selectedPending) {
      request = { rule: 'consume-shift', source: selectedPending.id, target: source, argument };
    } else if (selectedPeer) {
      request = { rule: 'compensate-' + notation, source, target: selectedPeer.id, argument };
    } else {
      request = { rule: 'defer-' + notation, source, argument };
    }

    try {
      return { change: previewRule(selection.root, request) };
    } catch (problem) {
      return {
        error: problem instanceof Error ? problem.message : 'This transformation is unavailable.',
      };
    }
  });

  function beginAction(action: Offer, inspect: boolean) {
    if (!selection) return;
    offer = action;
    error = '';
    more = false;
    if (action.id === 'normalize' || action.id === 'consume-shift' || action.id.startsWith('shift-')) {
      const command =
        action.id === 'normalize'
          ? 'normalize'
          : action.id === 'consume-shift'
            ? 'pending'
            : action.id === 'shift-left'
              ? 'left'
              : 'right';
      openNotation(command);
      return;
    }
    if (action.parameter) {
      parameter = '';
      mode = 'parameter';
      return;
    }
    const request: RuleRequest = { rule: action.id, source: selection.node.id };
    if (selectedOwners.length === 2) {
      request.target = selectedOwners[0];
      request.placement = 'onto';
    }
    preview(request, inspect);
  }

  function preview(request: RuleRequest, inspect = true) {
    if (!selection) return;
    try {
      const trace = traceRule(selection.root, request);
      const [first] = trace;
      const last = trace.at(-1);
      if (!first || !last) return;
      const change =
        first === last
          ? first
          : { ...first, after: last.after, label: offer?.name ?? first.label, request };
      if (inspect || historical || change.proof === 'modification' || change.proof === 'conditional') {
        draft = change;
        mode = 'confirm';
        error = '';
      } else {
        apply(change);
      }
    } catch (problem) {
      error = problem instanceof Error ? problem.message : 'This transformation is unavailable.';
    }
  }

  function previewParameter() {
    if (!selection || !offer) return;
    const request = { rule: offer.id, source: selection.node.id, target: partner, argument: parameter };
    preview(request);
  }

  function apply(change: MathematicalChange) {
    if (foreign && change.request?.sourceReference) {
      const problem = session.applySubstitution(foreign);
      if (problem) error = problem;
      else dismiss();
      return;
    }
    if (!selection || !change.request) return;
    const { line } = selection;
    const trace = traceRule(selection.root, change.request);
    const last = trace.at(-1);
    if (!last) return;
    const problem = session.action(item.id, step.id, line, change.request);
    if (problem) {
      error = problem;
      return;
    }

    dismiss();
    const source = change.request.source;
    const successor = indexExpression(last.after).has(source)
      ? source
      : last.provenance.find((pair) => pair.from === source)?.to;
    selectedOwners = successor ? [successor] : [];
    if (successor) void tick().then(() => elementFor(successor)?.focus({ preventScroll: true }));
  }

  function runAnimation(trace: NonNullable<VisualItem['committedTrace']>) {
    cancelAnimationFrame(animationId);
    animated = undefined;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const expressions = trace.before.slice();
    const plans = trace.changes.map(({ line, change }) => {
      const start = layoutNotation(expressions, glyphSize, item.offsets);
      expressions[line] = change.after;
      const finish = layoutNotation(trace.replacement ?? expressions, glyphSize, item.offsets);
      return planMathematicalAnimation(start, finish, change, 'ease-in-out', explanations);
    });
    const duration = trace.changes.length === 1 ? 330 : 700;
    const started = performance.now();
    const frame = (time: number) => {
      const elapsed = (time - started) / duration;
      const index = Math.floor(elapsed);
      const plan = plans[index];
      if (!plan) {
        animated = undefined;
        return;
      }
      animated = animationFrame(plan, elapsed - index);
      animationId = requestAnimationFrame(frame);
    };
    const [first] = plans;
    if (!first) return;
    animated = first.before;
    animationId = requestAnimationFrame(frame);
  }

  function browse(id: string | undefined, branchId = branch.id, keepHistory = false): void {
    if (!id) return;
    cancelAnimationFrame(animationId);
    animated = undefined;
    session.browse(item.id, id, branchId);
    selectedOwners = [];
    if (!keepHistory) dismiss();
  }

  function historyGroups(steps: ReturnType<typeof ownedSteps>) {
    const groups: { id: string; label?: string | undefined; steps: typeof steps }[] = [];
    for (const step of steps) {
      const last = groups.at(-1);
      if (step.group && last?.id === step.group.id) last.steps.push(step);
      else groups.push({ id: step.group?.id ?? step.id, label: step.group?.label, steps: [step] });
    }
    return groups;
  }

  function showHistory() {
    closeTransient();
    mode = 'history';
    open = true;
  }

  function menuKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismiss(true);
      return;
    }
    if (mode !== 'actions' || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...(overlay?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    if (!buttons.length) return;
    const current = buttons.findIndex((button) => button === document.activeElement);
    const offset = event.key === 'ArrowLeft' ? -1 : 1;
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (buttons.length + current + offset) % buttons.length;
    event.preventDefault();
    event.stopPropagation();
    buttons[index]?.focus();
  }

  function outside(event: PointerEvent) {
    if (!(event.target instanceof Node) || !open) return;
    if (!viewport.contains(event.target) && !overlay?.contains(event.target) && event.target !== dial)
      dismiss();
  }

  function describePair() {
    if (!selection || !candidate || !parameter.trim()) return;
    const value = candidate.scales.find((choice) => choice.scale.toString() === parameter.trim());
    if (value) return value;
    return describeNormalization(selection.node, candidate.node, parameter);
  }

  const recommendation = $derived(describePair());
</script>

<svelte:window
  onpointerdown={outside}
  onpointermove={movePointer}
  onpointerup={(event: PointerEvent) => endPointer(event)}
  onpointercancel={(event: PointerEvent) => endPointer(event, true)}
/>

{#snippet actionButton(action: Offer, inspect = false)}
  <button
    type="button"
    aria-label={action.name}
    title={action.name}
    onclick={() => beginAction(action, inspect)}
  >
    {#if action.icon === 'left' || action.icon === 'right' || action.icon === 'normalize'}
      <MathGlyph glyph={action.icon} />
    {:else}
      {@const Icon = icons[action.icon]}
      <Icon size={17} strokeWidth={1.75} />
    {/if}
  </button>
{/snippet}

{#snippet historyStep(entry: typeof step, branchId: string)}
  <button
    type="button"
    class:current={entry.id === step.id}
    aria-current={entry.id === step.id ? 'step' : undefined}
    onclick={() => browse(entry.id, branchId, true)}
  >
    <History size={13} />
    <span><strong>{stepLabel(entry)}</strong><small>{stepText(entry)}</small></span>
    {#if entry.id === step.id}<Check size={14} />{/if}
  </button>
  {#each branches.filter((child) => child.parent === branchId && child.fork === entry.id) as child (child.id)}
    {@render historyBranch(child)}
  {/each}
{/snippet}

{#snippet historyBranch(lane: typeof branch)}
  <section
    class="history-branch"
    class:active-branch={lane.id === branch.id}
    style:--branch-color={branchColor(lane.color)}
  >
    <header>
      <button
        type="button"
        aria-label={'Toggle ' + lane.name + ' history'}
        aria-expanded={!folded[lane.id]}
        onclick={() => (folded[lane.id] = !folded[lane.id])}>{folded[lane.id] ? '▸' : '▾'}</button
      >
      <input
        aria-label={'Rename ' + lane.name}
        value={lane.name}
        onchange={(event) => session.rename(item.id, lane.id, event.currentTarget.value)}
      />
    </header>
    {#if !folded[lane.id]}
      {#each historyGroups(ownedSteps(derivation, lane)) as group (group.id)}
        {#if group.label}
          <details open>
            <summary>{group.label} · {group.steps.length} steps</summary>
            {#each group.steps as entry (entry.id)}{@render historyStep(entry, lane.id)}{/each}
          </details>
        {:else if group.steps[0]}
          {@render historyStep(group.steps[0], lane.id)}
        {/if}
      {/each}
    {/if}
  </section>
{/snippet}

<div class="expression-workspace">
  <div
    class="expression-viewport nodrag nopan nowheel"
    class:dragging={pointer?.active}
    data-math-tile={item.id}
    data-math-step={step.id}
    bind:this={viewport}
    role="group"
    aria-label="Expression workspace"
    onpointerdown={startPointer}
    onpointerover={inspectFactor}
    onlostpointercapture={(event) => endPointer(event, true)}
  >
    <div class="notation" class:animating={!!animated}>
      <SvgScene
        {scene}
        selected={focus}
        selections={highlighted}
        {targets}
        {targetQualities}
        activeTarget={hoverTarget}
        onSymbol={select}
        onNavigate={navigate}
      />
      {#if animated}
        <div class="transition-layer">
          <SvgScene scene={animated} decorative />
          <MathHint tile={item.id} scene={animated} />
        </div>
      {/if}
    </div>
  </div>
  {#if derivation.steps.length > 1}
    <div class="solution-navigation nodrag nopan" role="group" aria-label="Solution steps">
      <button
        type="button"
        aria-label="Previous solution step"
        title="Previous solution step"
        disabled={position <= 0}
        onclick={() => browse(path[position - 1]?.id)}><ChevronLeft size={14} /></button
      >
      <button
        type="button"
        bind:this={dial}
        class="solution-counter"
        aria-label="Inspect solution history"
        title="Inspect solution history"
        onclick={showHistory}>{Math.max(1, position + 1)} / {path.length}</button
      >
      <button
        type="button"
        aria-label="Next solution step"
        title="Next solution step"
        disabled={position < 0 || position >= path.length - 1}
        onclick={() => browse(path[position + 1]?.id)}><ChevronRight size={14} /></button
      >
      {#if step.conditions.some((line) => line.length)}
        <button
          type="button"
          aria-label="Inspect mathematical conditions"
          title={step.conditions.flat().join(', ')}
          onclick={showHistory}><CircleHelp size={14} /></button
        >
      {/if}
    </div>
  {/if}
</div>

{#if dragPoint && selection}
  <div
    class="math-drag-ghost"
    use:portal
    style:left={dragPoint.x + 12 + 'px'}
    style:top={dragPoint.y + 12 + 'px'}
    aria-hidden="true"
  >
    <strong
      >{selection.node.kind === 'operation' && selection.node.op === '%'
        ? '%'
        : format(selection.node)}</strong
    >
    {#if availableDrops[0]}<span>{format(availableDrops[0].after)}</span>{/if}
  </div>
{/if}

{#if open}
  <div
    use:portal
    bind:this={overlay}
    class="math-overlay nodrag nopan"
    class:compact-notation={mode === 'notation'}
    class:toolbar={mode === 'actions' && !pickup}
    style:visibility={anchor ? 'visible' : 'hidden'}
    style:left={(anchor?.x ?? 0) + 'px'}
    style:top={(anchor?.y ?? 0) + 'px'}
    role={mode === 'actions' ? 'toolbar' : 'group'}
    aria-label={mode === 'history' ? 'Solution history' : 'Mathematical actions'}
    onkeydown={menuKeys}
  >
    {#if mode === 'actions' && !pickup}
      <div class="action-row">
        {#each actions.slice(0, 5) as action (action.id)}{@render actionButton(action)}{/each}
        <span class="action-divider"></span>
        <button
          type="button"
          aria-label="Explain selected element"
          title="Explain selected element"
          onclick={() => (mode = 'explain')}><BookOpen size={17} /></button
        >
        {#if info?.inverse}
          <button
            type="button"
            aria-label="Explain inverse operation"
            title="Explain inverse operation"
            onclick={() => (mode = 'inverse')}><ArrowLeftRight size={17} /></button
          >
        {/if}
        {#if parent}
          <button
            type="button"
            aria-label="Select containing expression"
            title="Select containing expression"
            onclick={() => parent && select(parent.id)}><Brackets size={17} /></button
          >
        {/if}
        {#if structure && structure.node.id !== focus && structure.node.id !== structure.side.id}
          <button
            type="button"
            aria-label="Select whole signed term"
            title="Select whole signed term"
            onclick={() => structure && select(structure.node.id)}><Sigma size={17} /></button
          >
        {/if}
        {#if structure && structure.side.id !== focus && structure.side.id !== selection?.root.id}
          <button
            type="button"
            aria-label="Select equation side"
            title="Select equation side"
            onclick={() => structure && select(structure.side.id)}><Equal size={17} /></button
          >
        {/if}
        <button
          type="button"
          aria-label="More mathematical actions"
          title="More mathematical actions"
          aria-expanded={more}
          onclick={() => (more = !more)}><Ellipsis size={17} /></button
        >
      </div>
      {#if more}
        <div class="action-row more-actions">
          {#each actions.slice(5) as action (action.id)}{@render actionButton(action)}{/each}
          {#if actions[0]}
            <button
              type="button"
              aria-label="Preview transformation"
              title="Preview transformation"
              onclick={() => actions[0] && beginAction(actions[0], true)}><Eye size={17} /></button
            >
          {/if}
          {#if selection}
            <button
              type="button"
              aria-label="Pick up mathematical element"
              title="Pick up mathematical element"
              onclick={() => (pickup = true)}><Hand size={17} /></button
            >
          {/if}
        </div>
      {/if}
    {:else}
      <div class="panel-title">
        <strong>
          {#if mode === 'explain'}Selected element
          {:else if mode === 'inverse'}Inverse operation
          {:else if mode === 'history'}Solution history
          {:else if mode === 'choose'}Choose a transformation
          {:else if mode === 'notation'}
            {#if notation === 'pending'}Pending decimal shift{:else if notation === 'normalize'}Paired
              normalization{:else}Decimal shift{/if}
          {:else if pickup}Choose a destination
          {:else}{draft?.label ?? offer?.name}{/if}
        </strong>
        <button
          type="button"
          title="Close mathematical actions"
          aria-label="Close mathematical actions"
          onclick={() => dismiss(true)}><X size={15} /></button
        >
      </div>
      {#if mode === 'explain' || mode === 'inverse'}
        {#if structure && structure.node.id === focus && structure.sign === -1}<p>
            Selected term −{format(structure.node)}
          </p>{/if}
        <p>{mode === 'inverse' ? info?.inverse : info?.explanation}</p>
      {:else if mode === 'history'}
        <div class="history-list">
          {#if branches[0]}{@render historyBranch(branches[0])}{/if}
        </div>
        {#each step.changes as { change }, index (index)}
          <p>{change.verdict.reason}</p>
          <details class="history-diff">
            <summary>Mathematical diff</summary>
            <div><span>Before</span> <code>{format(change.before)}</code></div>
            <div><span>After</span> <code>{format(change.after)}</code></div>
          </details>
        {/each}
        {#if step.conditions.some((line) => line.length)}<p>
            Conditions {step.conditions.flat().join(', ')}
          </p>{/if}
        <div class="panel-actions">
          <button
            type="button"
            class="text-button"
            onclick={() => session.pin(item.id, branch.id, step.id)}>Pin this state as an output</button
          >
        </div>
      {:else if mode === 'notation'}
        <form
          class="notation-controls"
          onsubmit={(event) => {
            event.preventDefault();
            if (notationPreview?.change) apply(notationPreview.change);
          }}
        >
          {#if notation !== 'pending'}
            <div class="notation-choice-row">
              <div class="notation-switch" role="group" aria-label="Transformation mode">
                {#each transformations as choice}
                  <button
                    type="button"
                    aria-pressed={transformationMode === choice}
                    onclick={() => changeMode(choice)}>{choice}</button
                  >
                {/each}
              </div>
              <div class="notation-glyphs action-row" role="group" aria-label="Notation">
                {#each shiftDirections as direction}
                  <button
                    type="button"
                    aria-label={'Shift decimal ' + direction}
                    title={'Shift decimal ' + direction}
                    aria-pressed={notation === direction}
                    onclick={() => openNotation(direction, transformationMode)}
                    ><MathGlyph glyph={direction} size={17} /></button
                  >
                {/each}
                {#if transformationMode === 'Balanced' && (candidates.length || partners.length)}
                  <button
                    type="button"
                    aria-label="Normalize paired factors"
                    title="Normalize paired factors"
                    aria-pressed={notation === 'normalize'}
                    onclick={() => openNotation('normalize')}
                    ><MathGlyph glyph="normalize" size={17} /></button
                  >
                {/if}
              </div>
            </div>
          {/if}

          {#if notation === 'normalize'}
            <label class="notation-field">
              <span>Partner</span>
              <select
                aria-label="Compatible factors"
                value={partner ?? ''}
                onchange={(event) => choosePartner(event.currentTarget.value)}
                data-primary-control
              >
                <option value="" disabled>Choose a factor</option>
                {#each candidates as entry, index (entry.node.id)}
                  <option value={entry.node.id}>
                    {format(entry.node)} · {entry.scales[0]?.recommended
                      ? 'Rank ' + (index + 1)
                      : 'Manual scale'}
                  </option>
                {/each}
              </select>
            </label>
            {#if candidate}
              <label class="notation-field">
                <span>Scale</span>
                <input
                  aria-label={'Multiply ' +
                    (selection ? format(selection.node) : '') +
                    ', divide ' +
                    format(candidate.node)}
                  bind:value={parameter}
                  inputmode="text"
                  placeholder={safeScale?.scale.toString() ?? 'Nonzero scale'}
                  maxlength="140"
                />
              </label>
              {#if safeScale}<small>Recommended scale {safeScale.scale.toString()}</small>{/if}
              {#if candidate.scales.some((scale) => scale.recommended && scale !== safeScale)}
                <label class="notation-field">
                  <span>Alternatives</span>
                  <select
                    value={parameter}
                    onchange={(event) => (parameter = event.currentTarget.value)}
                  >
                    <option value="">Choose a scale</option>
                    {#each candidate.scales
                      .filter((scale) => scale.recommended && scale !== safeScale)
                      .slice(0, 5) as scale (scale.scale.toString())}
                      <option value={scale.scale.toString()}
                        >{scale.scale.toString()} · {scale.left.toString()} × {scale.right.toString()}</option
                      >
                    {/each}
                  </select>
                </label>
              {/if}
            {/if}
          {:else if notation === 'pending'}
            {#if consumptionTargets.length}
              <label class="notation-field">
                <span>Apply to</span>
                <select aria-label="Apply pending shift to" bind:value={partner} data-primary-control>
                  <option value={undefined} disabled>Choose a number</option>
                  {#each consumptionTargets as target (target.id)}
                    <option value={target.id}>{format(target)}</option>
                  {/each}
                </select>
              </label>
            {:else}
              <p>Choose a calculation within this scope first.</p>
            {/if}
          {:else if transformationMode === 'Balanced'}
            <label class="notation-field">
              <span>Balance</span>
              <select aria-label="Balanced shift method" bind:value={balanceChoice}>
                {#each pendingMatches as shift (shift.id)}
                  <option value={'pending:' + shift.id}
                    >Use pending {pendingShift(shift)?.places}-place shift</option
                  >
                {/each}
                {#each partners as peer (peer.id)}
                  <option value={'partner:' + peer.id}>Compensate with {format(peer)}</option>
                {/each}
                <option value="defer">Defer the inverse shift</option>
              </select>
            </label>
          {/if}

          {#if notation !== 'normalize' && (notation !== 'pending' || consumptionTargets.length)}
            <label class="notation-field">
              <span>Decimal places</span>
              <input bind:value={parameter} inputmode="numeric" maxlength="3" />
            </label>
          {/if}

          {#if notationPreview?.change}
            <div class="notation-live" aria-label="Live transformation preview">
              <SvgScene scene={layoutNotation([notationPreview.change.after], 26)} decorative fit />
            </div>
            {#if notation === 'normalize' && recommendation?.reasons.length}
              <small>{recommendation.reasons.join(' · ')}</small>
            {:else if notation === 'pending' || selectedPending}
              <small>{notationPreview.change.verdict.reason} Value preserved.</small>
            {:else}
              <small
                >{notationPreview.change.proof === 'modification'
                  ? 'May change the result.'
                  : 'Value preserved.'}</small
              >
            {/if}
          {:else if notationPreview?.error && parameter.trim()}
            <p class="action-error" role="status">{notationPreview.error}</p>
          {/if}

          <div class="panel-actions">
            <button type="submit" class="text-button primary" disabled={!notationPreview?.change}>
              {historical ? 'Apply on new branch' : 'Apply transformation'}
            </button>
          </div>
        </form>
      {:else if mode === 'parameter'}
        <p>{offer?.explanation}</p>
        <form
          onsubmit={(event) => {
            event.preventDefault();
            previewParameter();
          }}
        >
          <label class="parameter-label">
            <span>{offer?.parameter}</span>
            <input bind:value={parameter} autocomplete="off" />
          </label>
          <div class="panel-actions"><button type="submit" class="text-button">Preview</button></div>
        </form>
      {:else if mode === 'confirm' && draft}
        <div class="preview-notation">
          <SvgScene scene={layoutNotation([draft.after], 24)} decorative />
        </div>
        <p class="preview-description">{draft.verdict.reason}</p>
        {#if draft.conditions.length}<p>Conditions {draft.conditions.join(', ')}</p>{/if}
        {#if draft.proof === 'modification'}<p>Intentional expression change.</p>{/if}
        <div class="panel-actions">
          <button
            type="button"
            class="text-button"
            onclick={() => (mode = offer?.parameter ? 'parameter' : 'actions')}>Back</button
          >
          <button type="button" class="text-button primary" onclick={() => draft && apply(draft)}
            >{historical ? 'Apply on new branch' : 'Apply transformation'}</button
          >
        </div>
      {:else if mode === 'choose'}
        {#each availableDrops as change}
          <button type="button" class="rule-choice" onclick={() => inspectDrop(change)}>
            <strong>{change.label}</strong><span>{format(change.after)}</span>
          </button>
        {/each}
      {:else if pickup}
        <p>Choose a highlighted mathematical element.</p>
        <div class="factor-list" aria-label="Valid drop targets">
          {#each Object.keys(dragTargets) as owner (owner)}
            {@const node = selection && indexExpression(selection.root).get(owner)?.node}
            {#if node}<button type="button" onclick={() => select(owner)}>{format(node)}</button>{/if}
          {/each}
        </div>
      {/if}
    {/if}
    {#if error}<p class="action-error" role="status">{error}</p>{/if}
  </div>
{/if}
