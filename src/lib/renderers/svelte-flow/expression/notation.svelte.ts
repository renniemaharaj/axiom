import { pendingShift } from '../../../engine/mathematics/pending-shift';
import {
  describeNormalization,
  factorPairs,
  normalizationCandidates,
} from '../../../engine/transformations/normalization';
import {
  matchingPendingShifts,
  pendingShiftTargets,
  previewRule,
  type RuleRequest,
} from '../../../engine/transformations/registry';
import type { ExpressionInteraction } from './expression-interaction.svelte';
import { type Notation, type TransformationMode } from './expression-types';

export class ExpressionNotation {
  notation = $state<Notation>('left');
  transformationMode = $state<TransformationMode>('Individual');
  balanceChoice = $state('defer');
  candidates = $derived.by(() =>
    this.interaction.overlay.mode === 'notation' &&
    this.notation === 'normalize' &&
    this.interaction.viewport.selection
      ? normalizationCandidates(
          this.interaction.viewport.selection.root,
          this.interaction.viewport.selection.node.id,
        ).slice(0, 50)
      : [],
  );
  candidate = $derived.by(() =>
    this.candidates.find((entry) => entry.node.id === this.interaction.gestures.partner),
  );
  safeScale = $derived.by(() => this.candidate?.scales.find((scale) => scale.recommended));
  pending = $derived.by(() =>
    this.interaction.viewport.selection
      ? pendingShift(this.interaction.viewport.selection.node)
      : undefined,
  );
  consumptionTargets = $derived.by(() =>
    this.interaction.overlay.mode === 'notation' &&
    this.notation === 'pending' &&
    this.interaction.viewport.selection
      ? pendingShiftTargets(this.interaction.viewport.selection.node)
      : [],
  );
  balancedShift = $derived.by(
    () =>
      this.interaction.overlay.mode === 'notation' &&
      this.transformationMode === 'Balanced' &&
      (this.notation === 'left' || this.notation === 'right'),
  );
  partners = $derived.by(() =>
    this.balancedShift && this.interaction.viewport.selection
      ? factorPairs(
          this.interaction.viewport.selection.root,
          this.interaction.viewport.selection.node.id,
        )
      : [],
  );
  pendingMatches = $derived.by(() =>
    this.balancedShift &&
    this.interaction.viewport.selection &&
    (this.notation === 'left' || this.notation === 'right')
      ? matchingPendingShifts(
          this.interaction.viewport.selection.root,
          this.interaction.viewport.selection.node.id,
          this.notation,
        )
      : [],
  );
  selectedPending = $derived.by(() =>
    this.pendingMatches.find((entry) => this.balanceChoice === 'pending:' + entry.id),
  );
  selectedPeer = $derived.by(() =>
    this.partners.find((entry) => this.balanceChoice === 'partner:' + entry.id),
  );
  participants = $derived.by(() =>
    this.interaction.overlay.mode === 'notation'
      ? [
          ...this.interaction.viewport.selectedOwners,
          ...[this.interaction.gestures.partner, this.selectedPeer?.id, this.selectedPending?.id].filter(
            (id): id is string => !!id,
          ),
        ]
      : this.interaction.viewport.selectedOwners,
  );
  notationPreview = $derived.by(() => {
    if (this.interaction.overlay.mode !== 'notation' || !this.interaction.viewport.selection) return;
    const source = this.interaction.viewport.selection.node.id;
    const argument = this.interaction.actions.parameter;
    let request: RuleRequest;
    if (this.notation === 'normalize' || this.notation === 'pending') {
      if (!this.interaction.gestures.partner) return;
      request = {
        rule: this.notation === 'normalize' ? 'normalize' : 'consume-shift',
        source,
        target: this.interaction.gestures.partner,
        argument,
      };
    } else if (this.transformationMode === 'Individual') {
      request = { rule: 'shift-' + this.notation, source, argument };
    } else if (this.selectedPending) {
      request = { rule: 'consume-shift', source: this.selectedPending.id, target: source, argument };
    } else if (this.selectedPeer) {
      request = { rule: 'compensate-' + this.notation, source, target: this.selectedPeer.id, argument };
    } else {
      request = { rule: 'defer-' + this.notation, source, argument };
    }

    try {
      return { change: previewRule(this.interaction.viewport.selection.root, request) };
    } catch (problem) {
      return {
        error: problem instanceof Error ? problem.message : 'This transformation is unavailable.',
      };
    }
  });
  recommendation = $derived.by(() => this.describePair());

  constructor(private readonly interaction: ExpressionInteraction) {}

  choosePartner = (owner: string): void => {
    const pair = this.candidates.find((entry) => entry.node.id === owner);
    if (!pair) return;
    this.interaction.gestures.partner = owner;
    this.interaction.actions.parameter =
      pair.scales.find((value) => value.recommended)?.scale.toString() ?? '';
    this.interaction.overlay.error = '';
  };

  defaultBalance = (): string => {
    const deferred = this.pendingMatches[0];
    const peer = this.partners[0];
    if (deferred) return 'pending:' + deferred.id;
    if (peer) return 'partner:' + peer.id;
    return 'defer';
  };

  openNotation = (command: Notation, nextMode?: TransformationMode): void => {
    this.interaction.overlay.mode = 'notation';
    this.notation = command;
    this.transformationMode =
      nextMode ?? (command === 'normalize' || command === 'pending' ? 'Balanced' : 'Individual');
    this.interaction.actions.parameter =
      command === 'pending' && this.consumptionTargets.length === 1
        ? String(this.pending?.places ?? 1)
        : '1';
    this.interaction.gestures.partner =
      command === 'pending' && this.consumptionTargets.length === 1
        ? this.consumptionTargets[0]?.id
        : undefined;
    this.balanceChoice = this.defaultBalance();
    if (command === 'normalize') {
      this.interaction.actions.parameter = '';
      const [single] = this.candidates;
      if (single && this.candidates.length === 1) this.choosePartner(single.node.id);
    }
    this.interaction.overlay.error = '';
  };

  changeMode = (nextMode: TransformationMode): void => {
    if (nextMode === this.transformationMode) return;
    this.openNotation(
      this.notation === 'normalize' && nextMode === 'Individual' ? 'left' : this.notation,
      nextMode,
    );
  };

  describePair = (): ReturnType<typeof describeNormalization> => {
    if (
      !this.interaction.viewport.selection ||
      !this.candidate ||
      !this.interaction.actions.parameter.trim()
    )
      return;
    const value = this.candidate.scales.find(
      (choice) => choice.scale.toString() === this.interaction.actions.parameter.trim(),
    );
    if (value) return value;
    return describeNormalization(
      this.interaction.viewport.selection.node,
      this.candidate.node,
      this.interaction.actions.parameter,
    );
  };
}
