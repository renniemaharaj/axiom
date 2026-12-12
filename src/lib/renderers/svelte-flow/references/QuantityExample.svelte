<script lang="ts">
  import NumberStepper from '../../../components/ui/NumberStepper.svelte';
  import Input from '../../../components/ui/Input.svelte';
  import { parse } from '../../../engine/mathematics/expression';
  import ExpressionNotation from '../ExpressionNotation.svelte';

  const { initial }: { initial: number } = $props();
  let count = $state(0);
  let length = $state(1.5);
  const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  $effect.pre(() => {
    count = initial;
  });
</script>

<div class="quantity-example">
  <section aria-label="Discrete quantity">
    <h4>Discrete quantity (counting)</h4>
    <div class="quantity-display">
      <div class="quantity-objects" aria-hidden="true">
        {#each Array(count) as _, index (index)}<span></span>{/each}
      </div>
      <div class="quantity-numerals" aria-live="polite">
        {count}{count ? ' = ' + roman[count] : ''}
      </div>
    </div>
    <NumberStepper
      label="Objects"
      value={count}
      min={0}
      max={10}
      increaseLabel="Add an object"
      decreaseLabel="Remove an object"
      onChange={(value: number) => (count = value)}
    />
    <p>Different numerals can name the same quantity.</p>
  </section>
  <section aria-label="Continuous measurement">
    <h4>Continuous measurement</h4>
    <div class="measurement-scale">
      <div class="measurement-track" aria-hidden="true">
        <div class="measurement-fill" style:width={(length / 4) * 100 + '%'}></div>
        {#each [0, 1, 2, 3, 4] as tick (tick)}
          <span class="measurement-tick" style:left={tick * 25 + '%'}>{tick}</span>
        {/each}
        <div
          class="quantity-measure"
          style:left={'clamp(24px, ' + (length / 4) * 100 + '%, 100% - 24px)'}
        >
          <ExpressionNotation expression={parse(String(length))} role="compact" /> cm
        </div>
      </div>
      <Input
        type="range"
        min={0}
        max={4}
        step={0.05}
        bind:value={length}
        aria-label="Length"
        aria-valuetext={length + ' centimetres'}
      />
    </div>
    <p>Measurements can lie between whole units.</p>
  </section>
</div>
