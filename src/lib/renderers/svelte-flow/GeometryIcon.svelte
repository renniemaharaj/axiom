<script lang="ts">
  import type { ShapeId } from '../../engine/geometry/definitions';

  const { shape, size = 17 }: { shape: ShapeId; size?: number } = $props();

  const drawings: Record<ShapeId, string> = {
    square: 'M5 5h14v14H5z',
    rectangle: 'M3 7h18v10H3z',
    triangle: 'M12 4l9 15H3z',
    parallelogram: 'M8 6h13l-5 12H3z',
    trapezium: 'M8 6h8l5 12H3z',
    rhombus: 'M12 4l9 8-9 8-9-8z',
    kite: 'M12 3l8 7-8 11-8-11z M4 10h16',
    'regular-polygon': 'M7 4h10l5 8-5 8H7l-5-8z',
    composite: 'M4 4h12v4h4v12H8v-4H4z M8 16V8h8',
    cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9',
    cuboid: 'M3 8l6-4h12v11l-6 4H3z M3 8h12l6-4 M15 8v11',
    'triangular-prism': 'M7 9l5-5 9 9v5l-5 3H3z M7 9l9 12 M16 21l5-8',
    'square-pyramid': 'M12 3l9 13-9 5-9-5z M12 3v18',
    'rectangular-pyramid': 'M11 3l11 12-7 5L2 17z M11 3l4 17',
  };
</script>

<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width="1.65"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d={drawings[shape]} />
</svg>
