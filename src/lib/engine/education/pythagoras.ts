import type { Point, Scene, Tone } from '../scene/model';
import { label, point, polygon, rectangle } from './diagrams';

type Triangle = [Point, Point, Point];

export function externalSquares(
  a: number,
  b: number,
): { triangle: Triangle; squares: [Point[], Point[], Point[]] } {
  const origin = point(0, 0);
  const first = point(a, 0);
  const second = point(0, b);
  const square = (from: Point, to: Point) => {
    const x = to.y - from.y;
    const y = from.x - to.x;
    return [from, to, point(to.x + x, to.y + y), point(from.x + x, from.y + y)];
  };

  return {
    triangle: [origin, first, second],
    squares: [square(origin, first), square(second, origin), square(first, second)],
  };
}

export const squareTones = ['reference-a', 'reference-b', 'reference-c'] satisfies [Tone, Tone, Tone];

export function squareAreaScene(a: number, b: number): Scene {
  const scaleBase = Math.max(a, b);
  const lengths = [a / scaleBase, b / scaleBase] as const;
  const { triangle, squares } = externalSquares(...lengths);
  const vertices = squares.flat();
  const left = Math.min(...vertices.map(({ x }) => x));
  const top = Math.min(...vertices.map(({ y }) => y));
  const width = Math.max(...vertices.map(({ x }) => x)) - left;
  const height = Math.max(...vertices.map(({ y }) => y)) - top;
  const scale = Math.min(248 / width, 184 / height);
  const transform = ({ x, y }: Point) => point(11 + (x - left) * scale, 11 + (y - top) * scale);
  const regions = [
    { points: squares[0], length: lengths[0], symbol: 'a', tone: squareTones[0] },
    { points: squares[1], length: lengths[1], symbol: 'b', tone: squareTones[1] },
    { points: squares[2], length: Math.hypot(...lengths), symbol: 'c', tone: squareTones[2] },
  ];

  return {
    width: width * scale + 22,
    height: height * scale + 22,
    elements: [
      ...regions.flatMap(({ points: region, length, symbol, tone }) => {
        const points = region.map(transform);
        const x = points.reduce((sum, vertex) => sum + vertex.x / 4, 0);
        const y = points.reduce((sum, vertex) => sum + vertex.y / 4, 0);
        const shape = polygon('square-' + symbol, tone, points);

        return length * scale >= 24 ? [shape, label('area-' + symbol, symbol + '²', x, y + 5)] : [shape];
      }),
      polygon('right-triangle', 'accent', triangle.map(transform)),
      polygon(
        'right-angle',
        'ink',
        [
          transform(point(Math.min(...lengths) / 6, 0)),
          transform(point(Math.min(...lengths) / 6, Math.min(...lengths) / 6)),
          transform(point(0, Math.min(...lengths) / 6)),
        ],
        false,
      ),
    ],
  };
}

export function rearrangedTriangles(a: number, b: number, progress: number): Triangle[] {
  const size = a + b;
  const slide = (index: number) => Math.max(0, Math.min(1, progress - index));
  const finalSlide = slide(2);

  // The sequential slides keep all four interiors disjoint throughout the proof.
  const pieces: Triangle[] = [
    [point(0, a * (1 - slide(0))), point(a, 0), point(0, b)],
    [point(size, 0), point(0, a), point(-b, 0)],
    [point(a + b * slide(1), size), point(-a, 0), point(0, -b)],
    [point(a * (1 - finalSlide), a + b * finalSlide), point(0, -a), point(b, 0)],
  ];

  return pieces.map(([corner, first, second]) => [
    corner,
    point(corner.x + first.x, corner.y + first.y),
    point(corner.x + second.x, corner.y + second.y),
  ]);
}

export function rearrangementScene(a: number, b: number, progress: number): Scene {
  const scaleBase = Math.max(a, b);
  a /= scaleBase;
  b /= scaleBase;

  const board = 176;
  const scale = board / (a + b);
  const inset = 15;
  const transform = ({ x, y }: Point) => point(inset + x * scale, inset + y * scale);
  const regions = [];

  if (progress === 0) {
    regions.push(rectangle('a-square', 'reference-a', inset, inset, a * scale, a * scale));
    regions.push(
      rectangle('b-square', 'reference-b', inset + a * scale, inset + a * scale, b * scale, b * scale),
    );
    if (a * scale > 24)
      regions.push(label('a-area', 'a²', inset + (a * scale) / 2, inset + (a * scale) / 2 + 5));
    if (b * scale > 24)
      regions.push(label('b-area', 'b²', inset + (a + b / 2) * scale, inset + (a + b / 2) * scale + 5));
  }

  if (progress === 3) {
    regions.push(
      polygon(
        'c-square',
        'reference-c',
        [point(a, 0), point(a + b, a), point(b, a + b), point(0, b)].map(transform),
      ),
    );
    regions.push(label('c-area', 'c²', inset + board / 2, inset + board / 2 + 5));
  }

  return {
    width: board + inset * 2,
    height: board + inset * 2,
    elements: [
      polygon(
        'board',
        'muted',
        [point(0, 0), point(a + b, 0), point(a + b, a + b), point(0, a + b), point(0, 0)].map(transform),
        false,
      ),
      ...regions,
      label('board-side', 'a + b', inset + board / 2, inset + board + 12, 13),
      ...rearrangedTriangles(a, b, progress).map((triangle, index) =>
        polygon('piece-' + index, index < 2 ? 'accent' : 'axis', triangle.map(transform)),
      ),
    ],
  };
}
