import {
  Boxes,
  ChartNoAxesCombined,
  Circle,
  Divide,
  Grid2X2,
  RectangleHorizontal,
  ScanLine,
  Square,
} from 'lucide-svelte';

export const spatialTools = [
  { kind: 'rectangle', name: 'Rectangle', icon: RectangleHorizontal, sample: 'A=hb' },
  { kind: 'graph', name: 'Graph', icon: ChartNoAxesCombined, sample: 'y=x^2-4x+3' },
  { kind: 'number-line', name: 'Number line', icon: ScanLine, sample: '3/2' },
  { kind: 'blocks', name: 'Arithmetic blocks', icon: Boxes, sample: '3+4' },
  { kind: 'fraction-bar', name: 'Fraction bar', icon: Divide, sample: '3/4' },
  { kind: 'fraction-circle', name: 'Fraction circle', icon: Circle, sample: '3/4' },
  { kind: 'square', name: 'Square', icon: Square, sample: 'b^2' },
  { kind: 'circle', name: 'Circle', icon: Circle },
  { kind: 'plane', name: 'Coordinate plane', icon: Grid2X2 },
  { kind: 'algebra-area', name: 'Algebraic area', icon: Grid2X2, sample: '(a+b)^2' },
];

export const offsetAxes = ['x', 'y'] as const;
