<script lang="ts">
  import { layoutInlineNotation, layoutNotation } from '../../engine/layout/notation';
  import { notationSize } from '../../engine/layout/notation-typography';
  type Role = Exclude<keyof typeof notationSize, 'tile' | 'compactTile'>;
  import type { Expr } from '../../engine/mathematics/expression';
  import SvgScene from './SvgScene.svelte';

  const {
    expression,
    role = 'inline',
    layout = 'inline',
    onSymbol,
    selected,
    fit = false,
  }: {
    expression: Expr;
    role?: Role;
    layout?: 'inline' | 'display';
    onSymbol?: ((id: string, event: MouseEvent | KeyboardEvent) => void) | undefined;
    selected?: string | undefined;
    fit?: boolean;
  } = $props();
</script>

<SvgScene
  scene={layout === 'inline'
    ? layoutInlineNotation(expression, notationSize[role])
    : layoutNotation([expression], notationSize[role])}
  {onSymbol}
  {selected}
  {fit}
  decorative={!onSymbol}
/>
