<script lang="ts">
  import { Check, CircleAlert } from 'lucide-svelte';

  const {
    id,
    message,
    kind = 'neutral',
    inline = false,
    assertive = false,
    class: className = '',
  }: {
    id?: string;
    message: string;
    kind?: 'neutral' | 'error' | 'valid' | 'invalid' | 'unverified';
    inline?: boolean;
    assertive?: boolean;
    class?: string;
  } = $props();
</script>

{#if message}
  {#if inline}
    <p {id} class={['ui-validation', className]} data-kind={kind} role={assertive ? 'alert' : 'status'}>
      {message}
    </p>
  {:else}
    <div {id} class="notice notice-{kind}" role="status">
      {#if kind === 'valid'}
        <Check size={16} />
      {:else}
        <CircleAlert size={16} />
      {/if}
      <span>{message}</span>
    </div>
  {/if}
{/if}
