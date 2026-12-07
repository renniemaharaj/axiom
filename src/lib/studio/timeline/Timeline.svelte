<script lang="ts">
  import { Clapperboard, ChevronDown, ChevronUp } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import PlaybackSettings from './PlaybackSettings.svelte';
  import TimelineTracks from './TimelineTracks.svelte';
  import TimelineTransport from './TimelineTransport.svelte';
  import { getStudio } from '../studio.svelte';
  const { layout, embed } = getStudio();
  const collapsed = $derived(layout.timelineClosed);
  const folded = $state<Record<string, boolean>>({});
</script>

<section class="timeline" aria-label="Animation timeline">
  <div class="timeline-header">
    <div class="timeline-heading">
      <Clapperboard size={16} />
      <h2>Timeline</h2>
    </div>
    {#if !embed || embed.settings.interface.transport}
      <TimelineTransport />
      <PlaybackSettings />
    {/if}
    <IconButton
      icon={collapsed ? ChevronUp : ChevronDown}
      label={collapsed ? 'Expand timeline' : 'Collapse timeline'}
      onclick={() => (layout.timelineClosed = !collapsed)}
    />
  </div>
  {#if !collapsed}
    <TimelineTracks {folded} />
  {/if}
</section>
