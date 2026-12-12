<script lang="ts">
  import { Code2 } from 'lucide-svelte';
  import ExpressionSource from '../ExpressionSource.svelte';
  import StatusMessage from '../ui/StatusMessage.svelte';
  import Button from '../ui/Button.svelte';

  let {
    id,
    label,
    hint,
    rows = 1,
    value = $bindable(''),
    element = $bindable<HTMLTextAreaElement>(),
    error = '',
    applyLabel,
    onInput,
    onCommit,
    onCancel,
  }: {
    id: string;
    label: string;
    hint: string;
    rows?: number;
    value?: string;
    element?: HTMLTextAreaElement | undefined;
    error?: string;
    applyLabel?: string | undefined;
    onInput: () => void;
    onCommit: () => void;
    onCancel: () => void;
  } = $props();
</script>

<label class="inspector-source-label" for={id}>{label}</label>
<div class="expression-editor">
  <Code2 size={15} aria-hidden="true" />
  <ExpressionSource
    {id}
    {rows}
    bind:element
    bind:value
    describedBy={id + '-hint'}
    invalid={!!error}
    {onInput}
    {onCommit}
    {onCancel}
  />
</div>
{#if error}
  <StatusMessage id={id + '-hint'} message={error} kind="error" class="input-hint" inline assertive />
{:else}
  <p id={id + '-hint'} class="input-hint">{hint}</p>
{/if}
{#if applyLabel}
  <Button tone="field" class="edit-button" onclick={onCommit}>{applyLabel}</Button>
{/if}
