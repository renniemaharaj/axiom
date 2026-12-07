import { useCanvasAccess } from '../canvas-access';
import { onDestroy } from 'svelte';
import { animationFrame, planMathematicalAnimation } from '../../../engine/animation/animation';
import { layoutNotation } from '../../../engine/layout/notation';
import type { Scene } from '../../../engine/scene/model';
import type { VisualItem } from '../../../workspace/project';
import type { ExpressionInteraction } from './expression-interaction.svelte';

export class ExpressionAnimation {
  animated = $state.raw<Scene>();
  animationId = 0;

  constructor(private readonly interaction: ExpressionInteraction) {}

  connect(): void {
    const access = useCanvasAccess();
    $effect(() => {
      const trace = this.interaction.props.committedTrace;
      if (!access.visible() || !trace) {
        cancelAnimationFrame(this.animationId);
        this.animated = undefined;
        return;
      }
      this.runAnimation(trace);
      return () => cancelAnimationFrame(this.animationId);
    });

    onDestroy(() => cancelAnimationFrame(this.animationId));
  }

  runAnimation = (trace: NonNullable<VisualItem['committedTrace']>): void => {
    cancelAnimationFrame(this.animationId);
    this.animated = undefined;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const expressions = trace.before.slice();
    const plans = trace.changes.map(({ line, change }) => {
      const start = layoutNotation(
        expressions,
        this.interaction.viewport.glyphSize,
        this.interaction.props.item.offsets,
      );
      expressions[line] = change.after;
      const finish = layoutNotation(
        trace.replacement ?? expressions,
        this.interaction.viewport.glyphSize,
        this.interaction.props.item.offsets,
      );
      return planMathematicalAnimation(
        start,
        finish,
        change,
        'ease-in-out',
        this.interaction.props.explanations,
      );
    });
    const duration = trace.changes.length === 1 ? 330 : 700;
    const started = performance.now();
    const frame = (time: number) => {
      const elapsed = (time - started) / duration;
      const index = Math.floor(elapsed);
      const plan = plans[index];
      if (!plan) {
        this.animated = undefined;
        return;
      }
      this.animated = animationFrame(plan, elapsed - index);
      this.animationId = requestAnimationFrame(frame);
    };
    const [first] = plans;
    if (!first) return;
    this.animated = first.before;
    this.animationId = requestAnimationFrame(frame);
  };
}
