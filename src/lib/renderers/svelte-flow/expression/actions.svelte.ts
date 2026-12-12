import { tick } from 'svelte';
import { indexExpression } from '../../../engine/mathematics/structure';
import {
  actionsFor,
  traceRule,
  type MathematicalChange,
  type RuleRequest,
} from '../../../engine/transformations/registry';
import type { ExpressionInteraction } from './expression-interaction.svelte';
import { type Offer } from './expression-types';

export class ExpressionActions {
  parameter = $state('');
  offer = $state<Offer>();
  draft = $state<MathematicalChange>();
  actions = $derived.by(() => {
    if (!this.interaction.viewport.selection) return [];
    const secondary =
      this.interaction.viewport.selectedOwners.length === 2
        ? this.interaction.viewport.selectedOwners[0]
        : undefined;
    return actionsFor(
      this.interaction.viewport.selection.root,
      this.interaction.viewport.selection.node.id,
      secondary,
    ).filter((action) => {
      if (
        action.id.startsWith('compensate-') ||
        action.id === 'defer-left' ||
        action.id === 'defer-right'
      )
        return false;
      return (
        this.interaction.viewport.selectedOwners.length < 2 ||
        ['commute', 'combine', 'factor', 'cancel', 'combine-powers'].includes(action.id)
      );
    });
  });

  constructor(private readonly interaction: ExpressionInteraction) {}

  beginAction = (action: Offer, inspect: boolean): void => {
    if (!this.interaction.viewport.selection) return;
    this.offer = action;
    this.interaction.overlay.error = '';
    this.interaction.overlay.more = false;
    if (action.id === 'normalize' || action.id === 'consume-shift' || action.id.startsWith('shift-')) {
      const command =
        action.id === 'normalize'
          ? 'normalize'
          : action.id === 'consume-shift'
            ? 'pending'
            : action.id === 'shift-left'
              ? 'left'
              : 'right';
      this.interaction.notation.openNotation(command);
      return;
    }
    if (action.parameter) {
      this.parameter = '';
      this.interaction.overlay.mode = 'parameter';
      return;
    }
    const request: RuleRequest = {
      rule: action.id,
      source: this.interaction.viewport.selection.node.id,
    };
    if (this.interaction.viewport.selectedOwners.length === 2) {
      request.target = this.interaction.viewport.selectedOwners[0];
      request.placement = 'onto';
    }
    this.preview(request, inspect);
  };

  preview = (request: RuleRequest, inspect = true): void => {
    if (!this.interaction.viewport.selection) return;
    try {
      const trace = traceRule(this.interaction.viewport.selection.root, request);
      const [first] = trace;
      const last = trace.at(-1);
      if (!first || !last) return;
      const change =
        first === last
          ? first
          : { ...first, after: last.after, label: this.offer?.name ?? first.label, request };
      if (
        inspect ||
        this.interaction.history.historical ||
        change.proof === 'modification' ||
        change.proof === 'conditional'
      ) {
        this.draft = change;
        this.interaction.overlay.mode = 'confirm';
        this.interaction.overlay.error = '';
      } else {
        this.apply(change);
      }
    } catch (problem) {
      this.interaction.overlay.error =
        problem instanceof Error ? problem.message : 'This transformation is unavailable.';
    }
  };

  previewParameter = (): void => {
    if (!this.interaction.viewport.selection || !this.offer) return;
    const request = {
      rule: this.offer.id,
      source: this.interaction.viewport.selection.node.id,
      target: this.interaction.gestures.partner,
      argument: this.parameter,
    };
    this.preview(request);
  };

  apply = (change: MathematicalChange): void => {
    if (this.interaction.gestures.foreign && change.request?.sourceReference) {
      const problem = this.interaction.session.applySubstitution?.(this.interaction.gestures.foreign);
      if (problem) this.interaction.overlay.error = problem;
      else this.interaction.overlay.dismiss();
      return;
    }
    if (!this.interaction.viewport.selection || !change.request) return;
    const { line } = this.interaction.viewport.selection;
    const trace = traceRule(this.interaction.viewport.selection.root, change.request);
    const last = trace.at(-1);
    if (!last) return;
    const problem = this.interaction.session.action(
      this.interaction.props.item.id,
      this.interaction.history.step.id,
      line,
      change.request,
    );
    if (problem) {
      this.interaction.overlay.error = problem;
      return;
    }

    this.interaction.overlay.dismiss();
    const source = change.request.source;
    const successor = indexExpression(last.after).has(source)
      ? source
      : last.provenance.find((pair) => pair.from === source)?.to;
    this.interaction.viewport.selectedOwners = successor ? [successor] : [];
    if (successor)
      void tick().then(() =>
        this.interaction.viewport.elementFor(successor)?.focus({ preventScroll: true }),
      );
  };
}
