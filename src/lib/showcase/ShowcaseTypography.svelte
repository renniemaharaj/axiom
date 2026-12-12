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
  <p class="type-app-title">Application title</p>
  <p class="type-workspace-title">Workspace title</p>
  <p class="type-panel-heading">Panel heading</p>
  <p class="type-section-heading">Section heading</p>
  <p class="type-tile-title">Tile title</p>
  <p class="type-body">Standard interface text</p>
  <p class="type-control">Control label</p>
  <p class="type-description">Secondary description</p>
  <p class="type-metadata">Metadata</p>
  <p class="type-caption">Caption</p>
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
  <p class="type-math-result">12 cm²</p>
</div>
