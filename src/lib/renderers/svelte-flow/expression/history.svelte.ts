import {
  beginDerivation,
  branchOf,
  branchOrder,
  stepAt,
  stepPath,
} from '../../../workspace/derivations';
import type { ExpressionInteraction } from './expression-interaction.svelte';

export class ExpressionHistory {
  folded = $state<Record<string, boolean>>({});
  derivation = $derived.by(
    () =>
      this.interaction.props.item.derivation ?? beginDerivation(this.interaction.props.item.expressions),
  );
  step = $derived.by(() => stepAt(this.derivation, this.interaction.props.view?.step));
  branches = $derived.by(() => branchOrder(this.derivation));
  branch = $derived.by(
    () =>
      this.branches.find((branch) => branch.id === this.interaction.props.view?.branch) ??
      branchOf(this.derivation, this.step.id),
  );
  path = $derived.by(() => stepPath(this.derivation, this.branch.tip));
  position = $derived.by(() => this.path.findIndex((candidate) => candidate.id === this.step.id));
  historical = $derived.by(() => this.step.id !== this.branch.tip);
  displayingHead = $derived.by(() => this.step.id === this.derivation.head);

  constructor(private readonly interaction: ExpressionInteraction) {}

  browse = (id: string | undefined, branchId = this.branch.id, keepHistory = false): void => {
    if (!id) return;
    cancelAnimationFrame(this.interaction.animation.animationId);
    this.interaction.animation.animated = undefined;
    this.interaction.session.browse(this.interaction.props.item.id, id, branchId);
    this.interaction.viewport.selectedOwners = [];
    if (!keepHistory) this.interaction.overlay.dismiss();
  };

  showHistory = (): void => {
    this.interaction.overlay.closeTransient();
    this.interaction.overlay.mode = 'history';
    this.interaction.overlay.open = true;
  };
}
