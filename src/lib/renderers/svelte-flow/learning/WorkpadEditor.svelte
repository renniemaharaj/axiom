<script lang="ts">
  import { format } from '../../../engine/mathematics/expression';
  import InspectorExpressionSource from '../../../components/inspector/InspectorExpressionSource.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import type { LessonWorkpad } from './lesson-workpad.svelte';

  const { pad }: { pad: LessonWorkpad } = $props();
  const source = $derived(pad.step.expressions.map((expression) => format(expression)).join('\n'));
  let draft = $state('');
  let error = $state('');
  $effect.pre(() => {
    void pad.step.id;
    draft = source;
    error = '';
  });
  const change = $derived(pad.step.changes.at(-1)?.change);
  function cancel() {
    draft = source;
    error = '';
  }
  function apply() {
    if (draft === source) return;
    try {
      pad.rewrite(draft);
      cancel();
    } catch (problem) {
      error = problem instanceof Error ? problem.message : 'Enter a valid expression.';
    }
  }
</script>

<InspectorExpressionSource
  id={pad.editorId}
  label="Expression"
  hint="Enter applies a rewrite. Escape restores this step."
  rows={1}
  bind:value={draft}
  {error}
  applyLabel={draft !== source ? 'Apply rewrite' : undefined}
  onInput={() => (error = '')}
  onCommit={apply}
  onCancel={cancel}
/>
{#if change?.rule === 'propose-rewrite'}<StatusMessage
    kind={change.verdict.status}
    message={change.verdict.reason}
    inline
  />{/if}
