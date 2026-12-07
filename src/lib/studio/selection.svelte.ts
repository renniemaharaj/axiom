import { beginDerivation, branchOf, solutionBranches, stepAt, stepPath } from '../workspace/derivations';
import { type ExpressionItem, type WorkspaceItem } from '../workspace/project';
import { type MathSelection } from '../workspace/timeline';
import type { Studio } from './studio.svelte';

export class StudioSelection {
  selection: string[];
  symbol = $state<string>();
  views: Record<string, MathSelection>;
  selections = $derived.by(() =>
    Object.fromEntries<MathSelection>(
      this.studio.document.project.items.flatMap((item) => {
        if (item.kind !== 'expression') return [];
        const derivation = item.derivation ?? beginDerivation(item.expressions);
        const remembered = this.views[item.id];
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
  focusedExpression = $derived.by(() => {
    const item = this.studio.document.project.items.find((item) => item.id === this.selection[0]);
    if (item?.kind === 'expression') return item.id;
    return (
      (item?.kind === 'spatial' ? item.spec.expressionId : undefined) ??
      this.studio.document.project.items.find((item) => item.kind === 'expression')?.id
    );
  });
  selected = $derived.by(() =>
    this.studio.document.project.items.find((item) => item.id === this.selection[0]),
  );
  selectedMath = $derived.by(() => (this.selected?.kind === 'expression' ? this.selected : undefined));
  mathView = $derived.by(() => this.selectedMath && this.selections[this.selectedMath.id]);
  selectedStep = $derived.by(() =>
    this.selectedMath?.derivation
      ? stepAt(this.selectedMath.derivation, this.mathView?.step)
      : undefined,
  );
  selectedExpressions = $derived.by(
    () => this.selectedStep?.expressions ?? this.selectedMath?.expressions,
  );
  selectedGlyph = $derived.by(
    () =>
      this.symbol &&
      this.studio.presentation.selectedVisual?.scene.elements.find(
        (element) => element.owner === this.symbol,
      ),
  );
  expressionItems = $derived.by(() =>
    this.studio.document.project.items.filter(
      (item): item is ExpressionItem => item.kind === 'expression',
    ),
  );

  constructor(private readonly studio: Studio) {
    const playback = studio.embed?.settings.playback;
    const focus = playback?.branch?.tile ?? playback?.focusedExpression ?? studio.document.firstItem?.id;
    const views = { ...studio.document.startup.project.views };
    const branch = playback?.branch;
    if (branch) {
      const item = studio.document.startup.project.items.find((item) => item.id === branch.tile);
      if (item?.kind === 'expression' && item.derivation) {
        const tip = solutionBranches(item.derivation).find((entry) => entry.id === branch.id)?.tip;
        if (tip) views[item.id] = { tile: item.id, branch: branch.id, step: tip };
      }
    }

    const saved = studio.embed ? undefined : studio.document.startup.project.mainSelection;
    this.selection = $state<string[]>(
      saved?.filter((id) => studio.document.project.items.some((item) => item.id === id)) ??
        (focus ? [focus] : []),
    );
    this.views = $state.raw(views);
  }

  bringIntoView = (item: ExpressionItem): void => {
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
      this.studio.layout.centerRequest = {
        x: item.position.x + (item.dimensions?.width ?? 318) / 2,
        y: item.position.y + (item.dimensions?.height ?? 140) / 2,
        request: performance.now(),
        preserveZoom: true,
      };
    }
  };

  browseMathStep = (id: string, step?: string, branchId?: string, pan = false): void => {
    const item = this.expressionItems.find((candidate) => candidate.id === id);
    if (!item) return;
    this.studio.playback.stop();
    this.studio.playback.commitAnimation = undefined;
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    const current = this.selections[id];
    const branch =
      solutionBranches(derivation).find((branch) => branch.id === (branchId ?? current?.branch)) ??
      branchOf(derivation, step ?? derivation.head);
    const state = stepAt(derivation, step ?? branch.tip);
    this.views = { ...this.views, [id]: { tile: id, step: state.id, branch: branch.id } };
    this.selection = [id];
    this.symbol = undefined;
    const timing = this.studio.playback.plan.runs.find(
      (run) => run.objectId === id && run.branch.id === branch.id,
    );
    const target =
      timing?.steps.find((entry) => entry.state?.id === state.id) ??
      this.studio.playback.plan.tracks
        .find((track) => track.id === id)
        ?.lanes.flatMap((lane) => lane.steps)
        .find((entry) => entry.state?.id === state.id);
    this.studio.playback.time = Math.min(
      this.studio.playback.duration,
      target?.end ?? timing?.start ?? 0,
    );
    if (pan) this.bringIntoView(item);
  };

  activateMathBranch = (id: string, branch: string): void => {
    this.browseMathStep(id, undefined, branch, true);
  };

  renameBranch = (id: string, branch: string, name: string): void => {
    const item = this.expressionItems.find((item) => item.id === id);
    if (!item || !name.trim()) return;
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    const branches = solutionBranches(derivation);
    if (branches.find((entry) => entry.id === branch)?.name === name.trim()) return;
    const updated = {
      ...derivation,
      branches: branches.map((entry) => (entry.id === branch ? { ...entry, name: name.trim() } : entry)),
    };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((current) =>
        current.id === id ? { ...item, derivation: updated } : current,
      ),
    });
  };

  pinState = (id: string, branch: string, step: string): void => {
    const item = this.expressionItems.find((item) => item.id === id);
    if (!item?.derivation) return;
    const pins = item.derivation.pins ?? [];
    if (pins.some((pin) => pin.step === step && pin.branch === branch)) return;
    const pin = { id: this.studio.document.newId(), branch, step, name: 'Pinned ' + (pins.length + 1) };
    const derivation = { ...item.derivation, pins: [...pins, pin] };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((current) =>
        current.id === id ? { ...item, derivation } : current,
      ),
    });
  };

  setFocus = (ids: string[]): void => {
    this.selection = ids;
    if (!this.studio.playback.playing || this.studio.playback.scope === 'branch') {
      this.studio.playback.stop();
      const [id] = ids;
      if (ids.length === 1 && id) {
        const view = this.selections[id];
        const run =
          view &&
          this.studio.playback.plan.runs.find(
            (run) => run.objectId === view.tile && run.branch.id === view.branch,
          );
        if (run)
          this.studio.playback.time =
            run.steps.find((step) => step.state?.id === view.step)?.end ?? run.start;
      }
    }
    this.symbol = undefined;
    this.studio.document.notice = '';
  };

  choose = (item: WorkspaceItem, toggle = false): void => {
    if (toggle) {
      this.setFocus(
        this.selection.includes(item.id)
          ? this.selection.filter((id) => id !== item.id)
          : [...this.selection, item.id],
      );
      return;
    }
    this.setFocus([item.id]);
  };

  focusSymbol = (id: string, owner: string): void => {
    this.selection = [id];
    this.symbol = owner;
    this.studio.document.notice = '';
  };
}
