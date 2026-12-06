<script lang="ts">
  import { glyphPath, type MathGlyph } from '../engine/layout/mathGlyphs';

  const { glyph, size = 18 }: { glyph: MathGlyph; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
  <path
    d={glyphPath(glyph)}
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linejoin="round"
    stroke-linecap="round"
  />
</svg>
