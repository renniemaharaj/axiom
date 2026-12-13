import { label, point, rectangle, segment } from '../../../engine/education/diagrams';
import type { Primitive, Scene } from '../../../engine/scene/model';
import { text } from '../../references/content';
import {
  numericOption,
  type NumberField,
  type ReferenceBlock,
  type ReferenceContext,
} from '../../references/model';

// Durations are measured continuously. Classes include the lower but not the upper boundary.
const intervals = [
  [0, 10, 4],
  [10, 20, 6],
  [20, 40, 6],
] as const;
const classes = intervals.map(([lo, hi, value]) => ({
  lo,
  hi,
  field: { key: `under${hi}`, label: `${lo} to under ${hi} min`, value, min: 0, max: 20 },
}));
const percentile: NumberField = { key: 'percentile', label: 'Percentile', value: 50, min: 1, max: 99 };
function groupedTimes({ options }: ReferenceContext) {
  let cumulative = 0;
  return classes.map(({ lo, hi, field }) => {
    const frequency = Math.round(numericOption(options, field));
    cumulative += frequency;
    return { lo, hi, frequency, cumulative, density: frequency / (hi - lo) };
  });
}
type Classes = ReturnType<typeof groupedTimes>;
type Display = 'histogram' | 'cumulative';
// Interpolate within the first class to reach the requested count. At a plateau
// this reads the left boundary of the plateau; no percentile exists for an empty sample.
function crossing(bins: Classes, percent: number) {
  const total = bins.at(-1)?.cumulative ?? 0;
  const level = (total * percent) / 100;
  const bin = bins.find((b) => b.frequency > 0 && b.cumulative >= level);
  if (!bin) return;
  const before = bin.cumulative - bin.frequency;
  return { level, time: bin.lo + ((bin.hi - bin.lo) * (level - before)) / bin.frequency };
}
function chart(bins: Classes, display: Display, guide: ReturnType<typeof crossing>): Scene {
  const curve = display === 'cumulative';
  const height = (bin: Classes[number]) => (curve ? bin.cumulative : bin.density);
  const max = Math.max(curve ? 1 : 0.1, ...bins.map(height));
  const x = (time: number) => 40 + time * 5.5,
    y = (v: number) => 125 - (v / max) * 88;
  const elements: Primitive[] = [
    label('quantity', curve ? 'Journeys below boundary' : 'Journeys per minute', 129, 16, 12),
  ];
  const points = [point(x(0), y(0))];
  for (const bin of bins) {
    if (curve) points.push(point(x(bin.hi), y(bin.cumulative)));
    else
      elements.push(
        rectangle(
          `bin-${bin.hi}`,
          'region',
          x(bin.lo),
          y(bin.density),
          x(bin.hi) - x(bin.lo),
          125 - y(bin.density),
        ),
      );
  }
  if (guide) {
    const marker = point(x(guide.time), y(guide.level));
    elements.push(
      segment('read-across', point(x(0), marker.y), marker),
      segment('read-down', marker, point(marker.x, y(0))),
    );
  }
  if (curve) {
    elements.push({ id: 'curve', kind: 'path', tone: 'accent', points, stroke: 2 });
    for (const [i, p] of points.entries())
      elements.push({ id: `boundary-${i}`, kind: 'circle', tone: 'accent', radius: 3, ...p });
  }
  elements.push(
    segment('horizontal', point(x(0), 125), point(x(40), 125), 'axis'),
    segment('vertical', point(x(0), 125), point(x(0), 30), 'axis'),
    label('zero', '0', 25, 128, 11),
    label('maximum', String(max), 23, 41, 11),
    label('duration', 'Journey time (minutes)', 150, 161, 12),
  );
  for (const t of [0, 10, 20, 40]) elements.push(label(`tick-${t}`, String(t), x(t), 143, 11));
  return { width: 284, height: 170, elements };
}
export function timeDistribution(context: ReferenceContext, display: Display): ReferenceBlock[] {
  const bins = groupedTimes(context),
    curve = display === 'cumulative';
  const p = Math.round(numericOption(context.options, percentile));
  const guide = curve ? crossing(bins, p) : undefined;
  const fields = classes.map((c) => c.field);
  return [
    { kind: 'numbers', fields: curve ? [...fields, percentile] : fields },
    {
      kind: 'table',
      label: 'Grouped journey times',
      headings: ['Minutes', 'Frequency', curve ? 'Running total' : 'Density (/min)'],
      rows: bins.map((b) => [
        `${b.lo} to <${b.hi}`,
        String(b.frequency),
        String(curve ? b.cumulative : b.density),
      ]),
    },
    {
      kind: 'diagram',
      label: curve
        ? 'Cumulative journeys by upper time boundary'
        : 'Journey histogram by frequency density',
      scene: chart(bins, display, guide),
    },
    ...(curve
      ? [
          guide
            ? text(
                `Follow the guides from ${p}% of the journeys (count ${guide.level}) to the first crossing. The estimated time is ${guide.time.toFixed(1)} minutes, to the nearest tenth.`,
              )
            : text('There are no journeys, so there is no percentile to estimate.'),
        ]
      : []),
    curve
      ? text(
          'Read heights at the class boundaries. Subtract neighbouring heights to recover a class count. Between boundaries the straight joins estimate accumulation; the individual times are unknown.',
        )
      : text(
          'Compare width as well as height. Each rectangle has area (minutes) × (journeys per minute), giving the number of journeys.',
        ),
  ];
}

export function distributionPicture(display: Display): Extract<ReferenceBlock, { kind: 'diagram' }> {
  const bins = groupedTimes({ options: {} });
  return {
    kind: 'diagram',
    label:
      display === 'histogram'
        ? 'Histogram: widths 10, 10 and 20 minutes; heights 0.4, 0.6 and 0.3 journeys per minute'
        : 'Running journey totals zero, four, ten and sixteen',
    scene: chart(bins, display, display === 'cumulative' ? crossing(bins, 50) : undefined),
  };
}
