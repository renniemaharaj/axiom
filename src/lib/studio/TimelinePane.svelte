<script lang="ts">
  import PaneResizer from '../components/PaneResizer.svelte';
  import Timeline from './timeline/Timeline.svelte';
  import { getStudio } from './studio.svelte';

  const { layout } = getStudio();
</script>

<div class="timeline-pane" class:collapsed={layout.timelineClosed} bind:this={layout.timelinePane}>
  {#if !layout.timelineClosed}
    <PaneResizer
      pane="timeline"
      target={() => layout.timelinePane}
      onPreview={(size: number) => (layout.panePreview.timeline = size)}
      onFinish={(size?: number) => layout.finishPaneResize('timeline', size)}
    />
  {/if}
  <Timeline />
</div>
