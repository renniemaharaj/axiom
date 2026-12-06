<script lang="ts">
  import { Code2 } from 'lucide-svelte';
  import ExpressionSource from '../ExpressionSource.svelte';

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
    invalid={!!error}
    {onInput}
    {onCommit}
    {onCancel}
  />
</div>
{#if error}
  <p class="input-hint inspector-error" role="alert">{error}</p>
{:else}
  <p class="input-hint">{hint}</p>
{/if}
{#if applyLabel}
  <button type="button" class="inspector-action edit-button" onclick={onCommit}>{applyLabel}</button>
{/if}
