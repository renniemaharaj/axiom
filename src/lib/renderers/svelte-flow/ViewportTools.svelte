<script lang="ts">
  import { useSvelteFlow, useViewport } from '@xyflow/svelte';
  import { Minus, Plus, Maximize, MousePointer2, Hand } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import ActionGroup from '../../components/ui/ActionGroup.svelte';

  const {
    pan,
    setPan,
    fit,
  }: {
    pan: boolean;
    setPan: (value: boolean) => void;
    fit: () => void;
  } = $props();
  const flow = useSvelteFlow();
  const viewport = useViewport();
</script>

<div class="viewport-tools" aria-label="Canvas tools">
  <ActionGroup class="tool-segment" label="Canvas interaction mode">
    <IconButton
      icon={MousePointer2}
      size={16}
      label="Select objects"
      pressed={!pan}
      active={!pan}
      onclick={() => setPan(false)}
    />
    <IconButton
      icon={Hand}
      size={16}
      label="Pan canvas"
      pressed={pan}
      active={pan}
      onclick={() => setPan(true)}
    />
  </ActionGroup>
  <ActionGroup class="tool-segment" label="Canvas zoom">
    <IconButton
      icon={Minus}
      size={16}
      label="Zoom out"
      onclick={() => flow.zoomOut({ duration: 160 })}
    />
    <span class="zoom-level" aria-label="Zoom level">{Math.round(viewport.current.zoom * 100)}%</span>
    <IconButton icon={Plus} size={16} label="Zoom in" onclick={() => flow.zoomIn({ duration: 160 })} />
    <IconButton icon={Maximize} size={15} label="Fit all objects" onclick={() => fit()} />
  </ActionGroup>
</div>
