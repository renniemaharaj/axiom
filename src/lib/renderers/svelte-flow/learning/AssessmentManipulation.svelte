<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../../components/ui/Button.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import { parse, ungroup } from '../../../engine/mathematics/expression';
  import type { Question, Response, TransformAction } from '../../../workspace/learning/assessment';
  import LessonExpression from './LessonExpression.svelte';
  import { LessonWorkpad } from './lesson-workpad.svelte';

  const {
    question,
    response,
  }: { question: Extract<Question, { kind: 'manipulation' }>; response: Response } = $props();
  const pad = untrack(() => new LessonWorkpad(parse(question.initial)));
  let error = $state('');
  $effect(() => {
    const expression = pad.step.parent ? pad.step.expressions[0] : undefined;
    if (expression) response.expression = expression;
    else delete response.expression;
  });
  function apply(action: TransformAction) {
    const expression = pad.step.expressions[0];
    if (!expression) return;
    const root = ungroup(expression);
    error = pad.action(pad.id, pad.step.id, 0, { rule: action.rule, source: root.id }) ?? '';
  }
</script>

<LessonExpression initial={pad.initial} model={pad} />
<div class="learning-question-actions">
  {#each question.actions as action (action.label)}<Button tone="secondary" onclick={() => apply(action)}
      >{action.label}</Button
    >{/each}
</div>
<StatusMessage message={error} kind="unverified" />
