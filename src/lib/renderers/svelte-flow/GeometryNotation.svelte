<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import type { Expr } from '../../engine/mathematics/expression';
  import ExpressionNotation from './ExpressionNotation.svelte';
  import { useGeometryHighlight } from './geometry-highlight.svelte';

  const {
    expression,
    ...props
  }: { expression: Expr } & Omit<ComponentProps<typeof ExpressionNotation>, 'expression'> = $props();
  const highlight = useGeometryHighlight();
</script>

<ExpressionNotation
  {...props}
  {expression}
  featureKeys={highlight?.symbols(expression)}
  activeFeatures={highlight?.active}
/>
