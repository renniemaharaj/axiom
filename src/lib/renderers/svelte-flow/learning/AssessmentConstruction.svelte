<script lang="ts">
  import NumberStepper from '../../../components/ui/NumberStepper.svelte';
  import { spatialScene } from '../../../engine/spatial/spatial';
  import ReferenceDiagram from '../references/ReferenceDiagram.svelte';
  import type { Response } from '../../../workspace/learning/assessment';

  const { response, disabled }: { response: Response; disabled: boolean } = $props();
  const scene = $derived(
    spatialScene({ kind: 'rectangle', parameters: { b: response.base, h: response.height } }),
  );
</script>

<div class="reference-numbers">
  <NumberStepper
    label="Width"
    value={response.base}
    min={1}
    max={20}
    {disabled}
    onChange={(value: number) => (response.base = value)}
  />
  <NumberStepper
    label="Height"
    value={response.height}
    min={1}
    max={20}
    {disabled}
    onChange={(value: number) => (response.height = value)}
  />
</div>
<ReferenceDiagram {scene} label={response.base + ' by ' + response.height + ' rectangle'} />
