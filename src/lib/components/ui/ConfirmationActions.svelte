<script lang="ts">
  import Button from './Button.svelte';

  const {
    confirmLabel,
    cancelLabel = 'Cancel',
    onConfirm,
    onCancel,
  }: {
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
    onCancel: () => void;
  } = $props();
</script>

<div class="panel-actions">
  <Button tone="text" onclick={onCancel}>{cancelLabel}</Button>
  <Button tone="text" class="primary" onclick={onConfirm}>{confirmLabel}</Button>
</div>
