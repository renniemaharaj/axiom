import { isRelation, ungroup } from '../engine/mathematics/expression';
import { evaluationLabel } from '../engine/mathematics/evaluation';
import { semanticLabel } from '../engine/mathematics/semantics';
import { branchColor, projectionAnchor, stepAt } from '../workspace/derivations';
import {
  derivationScene,
  navigationScene,
  workspaceScene,
  type ExpressionItem,
} from '../workspace/project';
import { samplePlayback, type PlaybackFrame } from '../workspace/timeline';
import type { Studio } from './studio.svelte';

export class StudioPresentation {
  visuals = $derived.by(() => {
    const legacyEnd = Math.max(
      0,
      ...this.studio.playback.plan.clips.map((clip) => clip.start + clip.duration),
    );
    const { samples, displayed: expressionFrames } = this.studio.playback.previewing
      ? samplePlayback(
          this.studio.playback.plan,
          this.studio.playback.time,
          matchMedia('(prefers-reduced-motion: reduce)').matches,
        )
      : { samples: new Map<string, PlaybackFrame[]>(), displayed: new Map<string, PlaybackFrame>() };
    const base = workspaceScene(
      this.studio.document.project,
      this.studio.playback.time,
      this.studio.playback.plan.clips,
      this.studio.playback.previewing && this.studio.playback.time < legacyEnd
        ? 'timeline'
        : 'committed',
      samples,
      this.studio.selection.selections,
      expressionFrames,
      this.studio.editing.invalidSources,
    );
    return base.map((visual) => {
      const item = visual.item;
      if (item.kind !== 'expression') return visual;
      const mathSelection = this.studio.selection.selections[item.id];
      const branches = this.studio.playback.playingBranches
        .filter((run) => run.objectId === item.id)
        .map((run) => run.branch.id);
      const frame = expressionFrames.get(item.id);
      const legacyClip = this.studio.playback.previewing
        ? this.studio.playback.plan.clips.find(
            (clip) =>
              clip.objectId === item.id &&
              this.studio.playback.time >= clip.start &&
              this.studio.playback.time < clip.start + clip.duration,
          )
        : undefined;
      const timelineChange = frame?.step?.state?.changes.at(-1)?.change;
      const operation = timelineChange ?? legacyClip?.change;
      const referencePlayback =
        this.studio.playback.explanations && operation
          ? { rule: timelineChange?.rule, expression: operation.after }
          : undefined;
      const committedTrace =
        this.studio.playback.commitAnimation?.tile === item.id &&
        this.studio.playback.commitAnimation.step === mathSelection?.step &&
        item.derivation?.head === this.studio.playback.commitAnimation.step
          ? this.studio.playback.commitAnimation.trace
          : undefined;
      if (!frame || visual.geometry) {
        return {
          ...visual,
          mathSelection,
          referencePlayback,
          timeline: visual.geometry
            ? !!frame || !!visual.geometryTransition
            : (visual.timeline ?? false),
          committedTrace,
          playingBranches: branches,
          legacyInteractive: visual.timeline && !this.studio.playback.playing,
        };
      }

      const display = (expression: ExpressionItem, frame: PlaybackFrame, branchName?: string) => {
        if (frame.navigation && frame.from) {
          const scene = navigationScene(expression, frame.from, frame.state, frame.progress);
          return {
            ...scene,
            explanation: this.studio.playback.explanations
              ? 'Return to ' + branchName + '’s starting state.'
              : undefined,
          };
        }
        return derivationScene(expression, frame, this.studio.playback.explanations);
      };

      const frames = samples.get(item.id) ?? [];
      const names = new Map(
        this.studio.playback.plan.runs
          .filter((run) => run.objectId === item.id)
          .map((run) => [run.branch.id, run.branch]),
      );
      if (this.studio.playback.mode === 'parallel' && frames.length > 1) {
        const comparisons = frames.flatMap((frame) => {
          const branch = names.get(frame.branch);
          return branch
            ? [
                {
                  id: branch.id,
                  name: branch.name,
                  color: branchColor(branch.color),
                  referencePlayback,
                  scene: display(item, frame, branch.name),
                },
              ]
            : [];
        });
        return {
          ...visual,
          referencePlayback,
          timeline: true,
          comparisons,
          mathSelection,
          playingBranches: branches,
        };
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
  selectedVisual = $derived.by(() =>
    this.visuals.find((visual) => visual.item.id === this.studio.selection.selected?.id),
  );

  constructor(private readonly studio: Studio) {}

  result = (item: ExpressionItem): string => {
    const signal = this.selectedVisual?.signal;
    if (!signal) return '';
    const tree = signal.trees.at(-1);
    const value = this.studio.editing.invalidSources.has(item.id)
      ? signal.result
      : (tree?.result ?? signal.result);
    if (value.state !== 'unresolved' || (tree === signal.trees[0] && signal.binding))
      return evaluationLabel(value);

    const view = this.studio.selection.selections[item.id];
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
  };
}
