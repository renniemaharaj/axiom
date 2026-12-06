<script lang="ts">
  import Button from '../components/ui/Button.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import type { GeometryProjection } from '../engine/geometry/geometry';

  const {
    geometry,
    playing,
    onSelect,
  }: {
    geometry: GeometryProjection;
    playing: boolean;
    onSelect: (key: string, trigger: HTMLButtonElement) => void;
  } = $props();
</script>

<InspectorSection title="Edit parameters" expanded={false}>
  <div class="parameter-list">
    {#each geometry.definition.fields as field (field.key)}
      <Button
        tone="secondary"
        disabled={playing || geometry.linked.has(field.key)}
        aria-label={'Edit ' + field.label.toLowerCase() + ' parameter'}
        onclick={(event: MouseEvent & { currentTarget: HTMLButtonElement }) =>
          onSelect(field.key, event.currentTarget)}
      >
        {field.label}
      </Button>
    {/each}
  </div>
</InspectorSection>
