<script lang="ts">
  const { label, value, max }: { label: string; value: number; max: number } = $props();
</script>

<progress aria-label={label} {value} {max}></progress>

<style>
  progress {
    display: block;
    width: 100%;
    height: var(--space-6);
    appearance: none;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--accent-soft);
  }

  progress::-webkit-progress-bar {
    background: var(--accent-soft);
    border-radius: inherit;
  }

  progress::-webkit-progress-value {
    background: var(--accent);
    border-radius: inherit;
  }

  progress::-moz-progress-bar {
    background: var(--accent);
    border-radius: inherit;
  }
</style>
