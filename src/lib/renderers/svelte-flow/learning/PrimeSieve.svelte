<script lang="ts">
  import ActionGroup from '../../../components/ui/ActionGroup.svelte';
  import Button from '../../../components/ui/Button.svelte';
  import { sieve } from '../../../engine/education/number-classification';

  const bases = [2, 3, 5, 7];
  const limit = 50;
  let step = $state(0);
  const removed = $derived(sieve(limit, bases[step - 1] ?? 1));
  const numbers = Array.from({ length: limit - 1 }, (_, index) => index + 2);
</script>

<section class="sieve-experiment">
  <h4>Sieve of Eratosthenes</h4>
  <p aria-live="polite">
    {#if step === bases.length}
      The surviving numbers up to {limit} are prime.
    {:else if step}
      Multiples of {bases[step - 1]} from its square have been crossed out.
    {:else}
      Keep 2 and cross out its multiples, starting at 4. Repeat with each next prime base.
    {/if}
  </p>
  <ol class="learning-sieve" aria-label="Numbers from 2 to 50">
    {#each numbers as number (number)}
      {@const by = removed.get(number)}
      <li
        class:removed={by !== undefined}
        class:base={number === bases[step - 1]}
        aria-label={by ? number + `, crossed out by ${by}` : String(number)}
      >
        {#if by}<s>{number}</s>{:else}{number}{/if}
      </li>
    {/each}
  </ol>
  <ActionGroup label="Sieve steps" class="sieve-actions">
    <Button tone="secondary" disabled={!step} onclick={() => step--}>Previous base</Button>
    {#if step < bases.length}<Button tone="primary" onclick={() => step++}
        >Cross out multiples of {bases[step]}</Button
      >
    {:else}<Button tone="primary" onclick={() => (step = 0)}>Start again</Button>{/if}
  </ActionGroup>
</section>
