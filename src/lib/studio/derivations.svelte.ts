import { type UnitId } from '../engine/measurement/units';
import { previewCrossTileSubstitution } from '../workspace/substitution';
import { format } from '../engine/mathematics/expression';
import {
  beginDerivation,
  branchOf,
  recordStep,
  stepAt,
  type DerivationStep,
} from '../workspace/derivations';
import { actionsFor, traceRule, type RuleRequest } from '../engine/transformations/registry';
import { type ExpressionItem } from '../workspace/project';
import type { CrossTileDrop, CrossTilePreview } from '../renderers/svelte-flow/mathInteraction';
import type { Studio } from './studio.svelte';

export class StudioDerivations {
  constructor(private readonly studio: Studio) {}

  commitStep = (
    item: ExpressionItem,
    base: string,
    changes: DerivationStep['changes'],
    groupLabel?: string,
    replacement?: ExpressionItem['expressions'],
    unit?: UnitId,
  ): void => {
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    let next = derivation;
    let parent = base;
    let branch = this.studio.selection.selections[item.id]?.branch;
    const id = this.studio.document.newId();
    const group = groupLabel ? { id, label: groupLabel } : undefined;
    if (group) {
      for (const entry of changes) {
        next = recordStep(
          next,
          parent,
          this.studio.document.newId(),
          [entry],
          branch,
          group,
          undefined,
          { unit },
        );
        parent = next.head;
        branch = branchOf(next, parent).id;
      }
    } else {
      next = recordStep(next, base, id, changes, branch, undefined, replacement, { unit });
    }
    if (next === derivation) return;
    const step = stepAt(next);
    this.studio.selection.views = {
      ...this.studio.selection.views,
      [item.id]: { tile: item.id, branch: branchOf(next, step.id).id, step: step.id },
    };
    const timings = { ...this.studio.document.project.transitions?.[item.id] };
    for (const entry of next.steps.slice(derivation.steps.length))
      timings[entry.id] = {
        duration: this.studio.playback.stepDuration,
        easing: this.studio.playback.easing,
      };
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        transitions: { ...this.studio.document.project.transitions, [item.id]: timings },
        clips: replacement
          ? this.studio.document.project.clips.filter(
              (clip) => clip.objectId !== item.id || clip.line < replacement.length,
            )
          : this.studio.document.project.clips,
        items: this.studio.document.project.items.map((current) =>
          current.id === item.id
            ? { ...item, expressions: step.expressions, derivation: next, pendingEntry: false }
            : current,
        ),
      },
      { goToEnd: true },
    );
    this.studio.playback.commitAnimation = {
      tile: item.id,
      step: step.id,
      trace: { before: stepAt(derivation, base).expressions, changes, replacement },
    };
    const verdict = changes.at(-1)?.change.verdict;
    if (verdict) this.studio.document.notify(verdict.reason, verdict.status);
  };

  runMathAction = (id: string, base: string, line: number, request: RuleRequest): string | undefined => {
    const item = this.studio.selection.expressionItems.find((candidate) => candidate.id === id);
    if (!item) return 'The expression is unavailable.';

    try {
      const derivation = item.derivation ?? beginDerivation(item.expressions);
      const step = derivation.steps.find((candidate) => candidate.id === base);
      if (!step?.expressions[line]) return 'This solution step is unavailable.';
      const expression = step.expressions[line];
      const trace = traceRule(expression, request);
      const result = this.studio.presentation.visuals.find((visual) => visual.item.id === item.id)
        ?.signal?.result;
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
      this.commitStep(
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
  };

  inspectSubstitution = (drop: CrossTileDrop): CrossTilePreview | undefined => {
    return previewCrossTileSubstitution(this.studio.selection.expressionItems, drop);
  };

  applySubstitution = (preview: CrossTilePreview): string | undefined => {
    const current = this.inspectSubstitution(preview.drop);
    const item = this.studio.selection.expressionItems.find(
      (expression) => expression.id === preview.drop.targetTile,
    );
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
    this.commitStep(item, step.id, [{ line, change: current.change }]);
    this.studio.selection.setFocus([item.id]);
    return undefined;
  };

  commitDomainStep = (item: ExpressionItem, updated: ExpressionItem): void => {
    if (updated === item || !updated.derivation) return;
    const step = stepAt(updated.derivation);
    this.studio.selection.views = {
      ...this.studio.selection.views,
      [item.id]: { tile: item.id, branch: branchOf(updated.derivation, step.id).id, step: step.id },
    };
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((entry) =>
          entry.id === item.id ? updated : entry,
        ),
        transitions: {
          ...this.studio.document.project.transitions,
          [item.id]: {
            ...this.studio.document.project.transitions?.[item.id],
            [step.id]: {
              duration: this.studio.playback.stepDuration,
              easing: this.studio.playback.easing,
            },
          },
        },
      },
      { goToEnd: true },
    );
  };
}
