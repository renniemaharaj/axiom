import { tileNotationSize } from '../../../engine/layout/notation-typography';
import { tick } from 'svelte';
import { layoutNotation } from '../../../engine/layout/notation';
import { walk } from '../../../engine/mathematics/expression';
import { indexExpression } from '../../../engine/mathematics/structure';
import {
  actionsFor,
  containingTerm,
  dragRules,
  explainElement,
  pendingShiftTargets,
} from '../../../engine/transformations/registry';
import type { ExpressionInteraction } from './expression-interaction.svelte';
import { placements } from './expression-types';

export class ExpressionViewport {
  viewport = $state<HTMLDivElement>();
  selectedOwners = $state<string[]>([]);
  suppressClick = false;
  focus = $derived.by(() => this.selectedOwners.at(-1));
  selection = $derived.by(() => {
    const line = this.interaction.history.step.expressions.findIndex(
      (expression) => this.focus && indexExpression(expression).has(this.focus),
    );
    const root = this.interaction.history.step.expressions[line];
    const node = root && this.focus ? indexExpression(root).get(this.focus)?.node : undefined;
    return root && node ? { line, root, node } : undefined;
  });
  glyphSize = $derived.by(() => tileNotationSize(this.interaction.props.item.id));
  scene = $derived.by(() =>
    this.interaction.history.displayingHead
      ? this.interaction.props.initialScene
      : layoutNotation(
          this.interaction.history.step.expressions,
          this.glyphSize,
          this.interaction.props.item.offsets,
        ),
  );
  structure = $derived.by(() =>
    this.selection ? containingTerm(this.selection.root, this.selection.node.id) : undefined,
  );
  highlighted = $derived.by(() =>
    this.interaction.notation.participants.flatMap((id) => {
      const node = this.selection && indexExpression(this.selection.root).get(id)?.node;
      return node ? walk(node).map((part) => part.id) : [id];
    }),
  );
  parent = $derived.by(
    () => this.selection && indexExpression(this.selection.root).get(this.selection.node.id)?.parent,
  );
  info = $derived.by(() => (this.selection ? explainElement(this.selection.node) : undefined));

  constructor(private readonly interaction: ExpressionInteraction) {}

  elementFor = (owner: string): HTMLElement | SVGElement | undefined => {
    return [...(this.viewport?.querySelectorAll<SVGElement>('[data-symbol]') ?? [])].find(
      (element) => element.dataset.symbol === owner,
    );
  };

  toolbarAnchor = (): HTMLElement | SVGElement | undefined => {
    if (this.interaction.overlay.mode === 'history')
      return this.interaction.overlay.dial ?? this.viewport;
    return this.focus ? (this.elementFor(this.focus) ?? this.viewport) : this.viewport;
  };

  select = (owner: string, event?: MouseEvent | KeyboardEvent): void => {
    if (this.suppressClick) return;
    if (
      this.interaction.overlay.mode === 'notation' &&
      this.focus &&
      this.interaction.gestures.targets[owner] !== undefined
    ) {
      if (this.interaction.notation.notation === 'normalize')
        this.interaction.notation.choosePartner(owner);
      else if (this.interaction.notation.notation === 'pending')
        this.interaction.gestures.partner = owner;
      else if (this.interaction.notation.pendingMatches.some((node) => node.id === owner))
        this.interaction.notation.balanceChoice = 'pending:' + owner;
      else this.interaction.notation.balanceChoice = 'partner:' + owner;
      return;
    }
    if (this.interaction.gestures.pickup && this.focus && this.selection && owner !== this.focus) {
      const root = this.selection.root;
      const source = this.focus;
      const rules = placements.flatMap((placement) => dragRules(root, source, owner, placement));
      this.interaction.gestures.finishDrop(rules);
      return;
    }
    this.interaction.overlay.closeTransient();
    const first = this.selectedOwners[0];
    const multiple =
      event?.shiftKey &&
      first &&
      first !== owner &&
      this.interaction.history.step.expressions.some((line) => {
        const index = indexExpression(line);
        return index.has(first) && index.has(owner);
      });
    this.selectedOwners = multiple ? [first, owner] : [owner];
    this.interaction.props.onSelect?.(owner);
    this.interaction.overlay.mode = 'actions';
    this.interaction.overlay.open = true;
    if (
      !multiple &&
      this.selection &&
      this.interaction.notation.pending &&
      pendingShiftTargets(this.selection.node).length
    )
      this.interaction.notation.openNotation('pending');
    if (event instanceof KeyboardEvent && ['Enter', ' '].includes(event.key)) {
      void tick().then(() => this.interaction.overlay.focusOverlay());
    }
  };

  navigate = (event: KeyboardEvent, owner: string): void => {
    const root = this.interaction.history.step.expressions.find((line) =>
      indexExpression(line).has(owner),
    );
    if (!root) return;
    const index = indexExpression(root);
    const selected = index.get(owner);
    if (!selected) return;
    if (event.key === 'F10' || (event.key === 'ArrowDown' && event.altKey)) {
      event.preventDefault();
      event.stopPropagation();
      this.select(owner);
      void tick().then(() =>
        this.interaction.overlay.overlay?.querySelector<HTMLButtonElement>('button')?.focus(),
      );
      return;
    }
    if (event.key === 'Enter' && event.altKey) {
      event.stopPropagation();
      event.preventDefault();
      this.select(owner);
      const action = actionsFor(root, owner).find((command) => command.id === 'execute');
      if (action) this.interaction.actions.beginAction(action, false);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      this.interaction.overlay.dismiss(true);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'ArrowUp' && selected.parent) {
      this.select(selected.parent.id, event);
      this.elementFor(selected.parent.id)?.focus();
      return;
    }
    if (event.key === 'ArrowDown' && selected.node.kind === 'operation') {
      const child = selected.node.args[0];
      this.select(child.id, event);
      this.elementFor(child.id)?.focus();
      return;
    }

    const owners = [...new Set(this.scene.elements.flatMap((part) => (part.owner ? [part.owner] : [])))];
    const next = owners[owners.indexOf(owner) + (event.key === 'ArrowLeft' ? -1 : 1)];
    if (next && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      this.select(next, event);
      this.elementFor(next)?.focus();
      this.elementFor(next)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
}
