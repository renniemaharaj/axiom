<script lang="ts">
  import type { Snippet } from 'svelte';
  const { title, children }: { title: string; children: Snippet } = $props();
</script>

<details class="learning-disclosure">
  <summary>{title}</summary>
  {@render children()}
</details>

<style>
  details {
    margin-top: var(--space-8);
  }

  details summary {
    cursor: pointer;
    font: var(--type-panel-heading);
    padding-block: var(--space-5);
  }

  details :global(ol) {
    padding-inline-start: var(--space-24);
  }
</style>
