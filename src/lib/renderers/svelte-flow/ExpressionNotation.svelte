<script lang="ts">
  import { layoutInlineNotation } from '../../engine/layout/notation';
  import type { Expr } from '../../engine/mathematics/expression';
  import SvgScene from './SvgScene.svelte';

  const {
    expression,
    size = 19,
    onSymbol,
    selected,
    fit = false,
  }: {
    expression: Expr;
    size?: number;
    onSymbol?: ((id: string, event: MouseEvent | KeyboardEvent) => void) | undefined;
    selected?: string | undefined;
    fit?: boolean;
  } = $props();
</script>

<SvgScene
  scene={layoutInlineNotation(expression, size)}
  {onSymbol}
  {selected}
  {fit}
  decorative={!onSymbol}
/>
