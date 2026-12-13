<script lang="ts">
  import { parse } from '../engine/mathematics/expression';
  import ExpressionNotation from '../renderers/svelte-flow/ExpressionNotation.svelte';
  import InspectorExpressionSource from '../components/inspector/InspectorExpressionSource.svelte';

  let source = $state('x_1^2/3');
  let expression = $state(parse('x_1^2/3'));
  let invalid = $state(false);

  function apply() {
    try {
      expression = parse(source);
      invalid = false;
    } catch {
      invalid = true;
    }
  }
</script>

<div class="showcase-typography">
  <h2 class="type-reading-title">Reading mathematics</h2>
  <p class="type-reading-body">
    Use the reading measure for explanations, not for control labels or notation.
  </p>
  <h3 class="type-reading-heading">Working with an expression</h3>
  <h4 class="type-reading-subheading">Written source and typeset result</h4>
  <InspectorExpressionSource
    id="showcase-expression"
    hint="Enter applies the expression."
    applyLabel="Apply expression"
    onInput={() => (invalid = false)}
    label="Example expression"
    bind:value={source}
    error={invalid ? 'Enter a valid expression.' : ''}
    onCommit={apply}
    onCancel={() => {
      source = 'x_1^2/3';
      apply();
    }}
  />
  <ExpressionNotation {expression} role="display" fit />
  <p class="type-metadata">Notation size follows its mathematical role.</p>
</div>
