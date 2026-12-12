import { pendingShift } from '../../../engine/mathematics/pending-shift';
import {
  dragRules,
  previewRule,
  type MathematicalChange,
} from '../../../engine/transformations/registry';
import { type CrossTilePreview } from '../mathInteraction';
import type { ExpressionInteraction } from './expression-interaction.svelte';
import { placements, type PointerGesture } from './expression-types';

export class ExpressionGestures {
  foreign = $state.raw<CrossTilePreview>();
  availableDrops = $state<MathematicalChange[]>([]);
  hoverTarget = $state<string>();
  pickup = $state(false);
  partner = $state<string>();
  pointer = $state<PointerGesture>();
  dragPoint = $state<{ x: number; y: number }>();
  dragTargets = $derived.by(() => {
    if (
      (!this.pointer?.active && !this.pickup) ||
      !this.interaction.viewport.focus ||
      !this.interaction.viewport.selection
    )
      return {};
    const root = this.interaction.viewport.selection.root;
    const focus = this.interaction.viewport.focus;
    const all = new Set(
      this.interaction.viewport.scene.elements
        .map((part) => part.owner)
        .filter((id): id is string => !!id && id !== this.interaction.viewport.focus),
    );
    const valid: Record<string, number> = {};
    for (const target of [...all].slice(0, 160)) {
      if (placements.some((placement) => dragRules(root, focus, target, placement).length)) {
        valid[target] = 1;
      }
    }
    return valid;
  });
  targets = $derived.by(() =>
    this.interaction.overlay.mode === 'notation'
      ? Object.fromEntries<number>([
          ...this.interaction.notation.candidates.map(
            (entry, index) =>
              [entry.node.id, entry.scales[0]?.recommended ? index + 1 : index + 2] as const,
          ),
          ...this.interaction.notation.consumptionTargets.map((entry) => [entry.id, 1] as const),
          ...this.interaction.notation.partners.map((entry) => [entry.id, 1] as const),
          ...this.interaction.notation.pendingMatches.map((entry) => [entry.id, 1] as const),
        ])
      : this.dragTargets,
  );
  targetQualities = $derived.by(() =>
    Object.fromEntries(
      this.interaction.notation.candidates.map((entry, index) => {
        const quality = !entry.scales[0]?.recommended ? 'low' : index === 0 ? 'high' : 'moderate';
        return [entry.node.id, quality] as const;
      }),
    ),
  );

  constructor(private readonly interaction: ExpressionInteraction) {}

  inspectFactor = (event: PointerEvent): void => {
    if (this.interaction.overlay.mode !== 'notation' || !(event.target instanceof Element)) return;
    this.hoverTarget = event.target.closest<SVGElement>('[data-symbol]')?.dataset.symbol;
  };

  startPointer = (event: PointerEvent): void => {
    const glyph =
      event.target instanceof Element ? event.target.closest<SVGElement>('[data-symbol]') : null;
    if (
      !glyph?.dataset.symbol ||
      event.button !== 0 ||
      this.pickup ||
      (this.interaction.overlay.mode === 'notation' && this.targets[glyph.dataset.symbol] !== undefined)
    )
      return;
    this.pointer = {
      id: event.pointerId,
      source: glyph.dataset.symbol,
      x: event.clientX,
      y: event.clientY,
      active: false,
    };
  };

  choicesAt = (event: PointerEvent): MathematicalChange[] => {
    const viewport = this.interaction.viewport.viewport;
    if (!this.pointer || !this.interaction.viewport.selection || !viewport) return [];
    const node = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<SVGElement>('[data-symbol]');
    this.foreign = undefined;
    if (!node?.dataset.symbol) {
      this.hoverTarget = undefined;
      const bounds = viewport.getBoundingClientRect();
      const side =
        event.clientX > this.pointer.x + 10 &&
        event.clientX <= bounds.right + 110 &&
        event.clientY >= bounds.top - 16 &&
        event.clientY <= bounds.bottom + 16;
      if (
        side &&
        this.interaction.viewport.selection.node.kind === 'operation' &&
        this.interaction.viewport.selection.node.op === '%'
      ) {
        return [
          previewRule(this.interaction.viewport.selection.root, {
            rule: 'translate-percent',
            source: this.pointer.source,
          }),
        ];
      }
      return [];
    }
    if (!viewport.contains(node)) {
      const destination = node.closest<HTMLElement>('[data-math-tile]');
      const targetTile = destination?.dataset.mathTile;
      const targetStep = destination?.dataset.mathStep;
      if (!targetTile || !targetStep) return [];
      this.foreign = this.interaction.session.inspectSubstitution?.({
        tile: this.interaction.props.item.id,
        step: this.interaction.history.step.id,
        element: this.pointer.source,
        targetTile,
        targetStep,
        targetElement: node.dataset.symbol,
      });
      return this.foreign ? [this.foreign.change] : [];
    }

    this.hoverTarget = node.dataset.symbol;
    const box = node.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / Math.max(1, box.width);
    const placement = fraction < 0.27 ? 'before' : fraction > 0.73 ? 'after' : 'onto';
    if (pendingShift(this.interaction.viewport.selection.node)) {
      return dragRules(
        this.interaction.viewport.selection.root,
        this.pointer.source,
        this.hoverTarget,
        'onto',
      );
    }
    const rules = dragRules(
      this.interaction.viewport.selection.root,
      this.pointer.source,
      this.hoverTarget,
      placement,
    );
    if (rules.length || placement !== 'onto') return rules;
    return dragRules(
      this.interaction.viewport.selection.root,
      this.pointer.source,
      this.hoverTarget,
      fraction < 0.5 ? 'before' : 'after',
    );
  };

  movePointer = (event: PointerEvent): void => {
    if (this.pointer?.id !== event.pointerId) return;
    if (!this.pointer.active) {
      if (Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y) < 7) return;
      this.pointer.active = true;
      this.interaction.viewport.viewport?.setPointerCapture(event.pointerId);
      this.interaction.viewport.select(this.pointer.source);
      this.interaction.overlay.open = false;
    }

    this.dragPoint = { x: event.clientX, y: event.clientY };
    this.availableDrops = this.choicesAt(event);
  };

  endPointer = (event: PointerEvent, cancelled = false): void => {
    if (this.pointer?.id !== event.pointerId) return;
    const active = this.pointer.active;
    this.pointer = undefined;
    this.dragPoint = undefined;
    const viewport = this.interaction.viewport.viewport;
    if (viewport?.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    if (cancelled) {
      this.interaction.overlay.dismiss();
      return;
    }
    if (!active) return;

    this.interaction.viewport.suppressClick = true;
    setTimeout(() => (this.interaction.viewport.suppressClick = false));
    this.finishDrop(this.availableDrops);
  };

  finishDrop = (rules: MathematicalChange[]): void => {
    this.pickup = false;
    if (!rules.length) {
      this.interaction.overlay.error =
        'This target has no valid transformation for the selected element.';
      this.interaction.overlay.mode = 'actions';
      this.interaction.overlay.open = true;
      return;
    }

    if (rules.length > 1) {
      this.availableDrops = rules;
      this.interaction.overlay.mode = 'choose';
      this.interaction.overlay.open = true;
      return;
    }

    const [change] = rules;
    if (!change) return;
    if (
      change.proof === 'conditional' ||
      change.proof === 'modification' ||
      change.rule === 'normalize' ||
      this.interaction.history.historical
    ) {
      this.inspectDrop(change);
      this.interaction.overlay.open = true;
      return;
    }
    this.interaction.actions.apply(change);
  };

  inspectDrop = (change: MathematicalChange): void => {
    if (change.rule === 'normalize' && this.interaction.viewport.selection && change.request?.target) {
      this.interaction.notation.openNotation('normalize');
      this.partner = change.request.target;
      this.interaction.actions.parameter = change.request.argument ?? '';
      return;
    }

    this.interaction.actions.draft = change;
    this.interaction.overlay.mode = 'confirm';
  };
}
