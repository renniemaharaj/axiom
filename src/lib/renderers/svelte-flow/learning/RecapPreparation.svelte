<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import type { ReferenceOptions } from '../../../workspace/references/model';
  import { preparations } from '../../../workspace/learning/preparation/activities';
  import ReferenceBlockView from '../references/ReferenceBlockView.svelte';
  import type { ReviewSession } from './review-session.svelte';
  const {
    group,
    session,
    onNavigate,
    practise,
  }: {
    group: string;
    session: ReviewSession;
    practise: (id: string) => void;
    onNavigate: (id: string) => void;
  } = $props();
  function change(key: string, patch: ReferenceOptions) {
    session.preparation[key] = { ...session.preparation[key], ...patch };
  }
</script>

<p>
  Before practice, try a prediction and check how you read the result. These checks are not scored. You
  can return to them at any time.
</p>
{#each preparations[group] ?? [] as activity (activity.title)}
  {@const options = session.preparation[activity.title] ?? {}}
  <section class="learning-assessment" aria-label={activity.title}>
    <h3>{activity.title}</h3>
    {#each [...activity.explore({ options }), ...activity.checks] as block, i (`${i}:${block.kind}`)}
      <ReferenceBlockView
        {block}
        {options}
        referenceId={'recap-' + group}
        {onNavigate}
        changeOptions={(patch: ReferenceOptions) => change(activity.title, patch)}
      />
    {/each}
    <div>
      <Button tone="secondary" onclick={() => practise(activity.practice)}>Try related practice</Button>
    </div>
  </section>
{/each}
