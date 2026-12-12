<script lang="ts">
  import { useLessonInspector } from './lesson-inspector';
  import { untrack } from 'svelte';
  import { RotateCcw } from 'lucide-svelte';
  import IconButton from '../../../components/IconButton.svelte';
  import { parse, type Expr } from '../../../engine/mathematics/expression';
  import { evaluateValue, evaluationLabel } from '../../../engine/mathematics/evaluation';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import { layoutNotation } from '../../../engine/layout/notation';
  import { tileNotationSize } from '../../../engine/layout/notation-typography';
  import ExpressionWorkspace from '../ExpressionWorkspace.svelte';
  import { useCanvasAccess } from '../canvas-access';
  import { useWorkpad, type LessonWorkpad } from './lesson-workpad.svelte';

  const { initial, model }: { initial: Expr; model?: LessonWorkpad } = $props();
  const pad = untrack(() => model ?? useWorkpad(initial));
  const access = useCanvasAccess();
  const inspector = useLessonInspector();
  $effect(() => (access.edit ? () => inspector?.clear(pad) : undefined));
  const item = $derived(pad.item);
  const current = $derived(pad.step.expressions[0]);
  const result = $derived(current && evaluateValue(current));
  const exact = $derived(
    result?.state === 'resolved' && result.exact ? parse(result.exact.toString()) : undefined,
  );
  const scene = $derived(layoutNotation(item.expressions, tileNotationSize(pad.id)));
</script>

<section class="lesson-expression" aria-label="Worked expression">
  <ExpressionWorkspace
    {item}
    initialScene={scene}
    selected
    view={pad.view}
    explanations
    committedTrace={pad.trace}
    commands={pad}
    onSelect={() => inspector?.open(pad)}
  />
  {#if result && result.state !== 'unresolved'}
    <div class="lesson-value">
      <span>Value</span>{#if exact}<ExpressionNotation
          expression={exact}
          role="compact"
        />{result.state === 'resolved' && result.unit && result.unit !== '1'
          ? result.unit
          : ''}{:else}{evaluationLabel(result)}{/if}
    </div>
  {/if}
  {#if access.edit}
    <footer>
      <span>Select a number or operator to transform it.</span>
      <IconButton
        icon={RotateCcw}
        label="Reset worked expression"
        disabled={pad.derivation.steps.length < 2}
        onclick={pad.reset}
      />
    </footer>
  {/if}
</section>
