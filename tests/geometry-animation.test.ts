import { describe, expect, it } from 'vitest';
import { geometryAnimation } from '../src/lib/engine/geometry/geometry-animation';
import { projectGeometry, type GeometryProjection } from '../src/lib/engine/geometry/geometry';
import { editGeometry, newGeometry } from '../src/lib/engine/geometry/state';
import { parse } from '../src/lib/engine/mathematics/expression';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { required } from '../src/lib/invariant';
import { connectWorkspace } from '../src/lib/workspace/connections';
import { beginDerivation, legacyChange, recordStep } from '../src/lib/workspace/derivations';
import { geometryItem } from '../src/lib/workspace/geometry';
import { workspaceScene, type ExpressionItem, type Project } from '../src/lib/workspace/project';
import { geometryInput } from '../src/lib/workspace/signals';
import { playbackPlan, samplePlayback } from '../src/lib/workspace/timeline';

const viewport = { width: 400, height: 320, visualScale: 1 };
const options = { mode: 'shape', traversal: -1, viewport, settings: {} } as const;
const origin = { x: 0, y: 0 };
const draw = (geometry: GeometryProjection) => geometryAnimation(geometry, undefined, options);

function polygon(diagram: ReturnType<typeof draw>, id = 'geometry-face-0') {
  const path = diagram.scene.elements.find((element) => element.id === id);
  if (path?.kind !== 'path') throw new Error('Missing diagram path');
  return path.points.map((point) => required(point, 'Missing vertex'));
}

function changingSource(id: string, before: string, after: string): ExpressionItem {
  const initial = parse(before);
  const next = parse(after);
  const change = legacyChange(
    rewrite(initial, next, 'Change measurement', { status: 'valid', reason: 'Measurement' }),
    'source-edit',
    true,
  );
  return {
    kind: 'expression',
    name: id,
    id,
    position: origin,
    expressions: [next],
    derivation: recordStep(beginDerivation([initial]), 'original', 'changed', [{ line: 0, change }]),
  };
}

describe('geometry animation', () => {
  it('uses the configured easing for outlines and measurement labels', () => {
    const state = newGeometry('rectangle');
    const before = projectGeometry(state);
    const after = projectGeometry(
      editGeometry(state, { kind: 'dimension-source', key: 'w', text: '8' }),
    );
    const start = draw(before);
    const finish = draw(after);
    const sample = geometryAnimation(before, { to: after, progress: 0.5, easing: 'ease-in' }, options);
    expect(polygon(sample)).not.toEqual(polygon(start));
    expect(polygon(sample)).not.toEqual(polygon(finish));
    const first = required(polygon(start)[0], 'Missing starting corner');
    const last = required(polygon(finish)[0], 'Missing ending corner');
    expect(polygon(sample)[0]?.x).toBeCloseTo(first.x + (last.x - first.x) * 0.25);
    expect(polygon(sample)[0]?.y).toBeCloseTo(first.y + (last.y - first.y) * 0.25);
    const label = required(
      start.labels.find(({ key }) => key === 'l'),
      'Missing starting label',
    );
    const destination = required(
      finish.labels.find(({ id }) => id === label.id),
      'Missing ending label',
    );
    expect(sample.labels.find(({ id }) => id === label.id)?.x).toBeCloseTo(
      label.x + (destination.x - label.x) * 0.25,
    );
  });

  it('rotates rigidly, even when the starting and ending outlines coincide', () => {
    const state = newGeometry('rectangle');
    const before = projectGeometry(state);
    const after = projectGeometry(
      editGeometry(state, {
        kind: 'pose',
        pose: { ...state.pose, angle: 360 },
        label: 'Full turn',
      }),
    );
    const sample = geometryAnimation(
      before,
      { to: after, progress: 0.25, easing: 'linear', motion: 'pose' },
      options,
    );
    const expected = draw(
      projectGeometry(
        editGeometry(state, {
          kind: 'pose',
          pose: { ...state.pose, angle: 90 },
          label: 'Quarter turn',
        }),
      ),
    );
    expect(polygon(sample)).toEqual(polygon(expected));
    expect(polygon(sample)).not.toEqual(polygon(draw(after)));
  });

  it('moves the congruent copy into the parallelogram during the area derivation', () => {
    const state = newGeometry('triangle');
    const before = projectGeometry(state);
    const after = projectGeometry(
      editGeometry(state, { kind: 'derive', illustration: 'triangle-pair' }),
    );
    const sample = geometryAnimation(before, { to: after, progress: 0.5, easing: 'linear' }, options);
    const source = polygon(sample);
    const copy = polygon(sample, 'geometry-overlay-0');
    const distance = (points: typeof copy) => {
      const first = required(points[0], 'Missing first vertex');
      const second = required(points[1], 'Missing second vertex');
      return Math.hypot(second.x - first.x, second.y - first.y);
    };
    expect(copy).not.toEqual(source);
    expect(copy).not.toEqual(polygon(draw(after), 'geometry-overlay-0'));
    expect(distance(copy)).toBeCloseTo(distance(source));
  });

  it('makes uniform scaling visible inside an auto-fitted tile', () => {
    const state = newGeometry('square');
    const before = projectGeometry(state);
    const after = projectGeometry(editGeometry(state, { kind: 'scale', factor: '2' }));
    const sample = geometryAnimation(
      before,
      { to: after, progress: 0.25, easing: 'linear', motion: 'scale' },
      options,
    );
    expect(polygon(draw(before))).toEqual(polygon(draw(after)));
    expect(polygon(sample)).not.toEqual(polygon(draw(after)));
  });

  it('uses a connected source step as the geometry animation driver', () => {
    const source = changingSource('length', 'l=5', 'l=10');
    const rectangle = geometryItem('rectangle', 'rectangle', origin);
    const project: Project = {
      version: 1,
      name: 'Geometry playback',
      items: [source, rectangle],
      links: [],
      clips: [],
    };
    const connected = connectWorkspace(
      project,
      {
        source: source.id,
        target: rectangle.id,
        sourceHandle: 'branch:main',
        targetHandle: geometryInput('l'),
      },
      () => 'length-link',
    );
    const plan = playbackPlan(connected, { mode: 'active', duration: 2, easing: 'ease-out' });
    const time = 0.5;
    const { samples, displayed } = samplePlayback(plan, time);
    const visual = required(
      workspaceScene(connected, time, [], 'committed', samples, {}, displayed)[1],
      'Missing rectangle',
    );
    expect(visual.geometry?.dimensions.get('l')?.result).toMatchObject({ value: 5 });
    expect(visual.geometryTransition).toMatchObject({ progress: 0.25, easing: 'ease-out' });
    expect(visual.geometryTransition?.to.dimensions.get('l')?.result).toMatchObject({ value: 10 });
  });

  it('continues from the preceding shape when connected steps end at different times', () => {
    const length = changingSource('length', 'l=5', 'l=10');
    const width = changingSource('width', 'w=3', 'w=6');
    const rectangle = geometryItem('rectangle', 'rectangle', origin);
    let project: Project = {
      version: 1,
      name: 'Parallel measurements',
      items: [length, width, rectangle],
      links: [],
      clips: [],
      transitions: {
        length: { changed: { duration: 1, easing: 'linear' } },
        width: { changed: { duration: 2, easing: 'linear' } },
      },
    };
    for (const [source, key] of [
      [length, 'l'],
      [width, 'w'],
    ] as const) {
      project = connectWorkspace(
        project,
        {
          source: source.id,
          target: rectangle.id,
          sourceHandle: 'branch:main',
          targetHandle: geometryInput(key),
        },
        () => source.id + '-link',
      );
    }

    const plan = playbackPlan(project, { mode: 'parallel' });
    function sample(time: number) {
      const { samples, displayed } = samplePlayback(plan, time);
      return required(
        workspaceScene(project, time, [], 'committed', samples, {}, displayed)[2],
        'Missing rectangle',
      );
    }
    const first = sample(0.5).geometryTransition;
    expect(first?.to.dimensions.get('l')?.result).toMatchObject({ value: 10 });
    expect(first?.to.dimensions.get('w')?.result).toMatchObject({ value: 3 });
    expect(sample(1).geometryTransition).toBeUndefined();
    const second = sample(1.25);
    expect(second.geometry?.dimensions.get('l')?.result).toMatchObject({ value: 10 });
    expect(second.geometryTransition?.progress).toBeCloseTo(0.25);
    expect(second.geometryTransition?.to.dimensions.get('w')?.result).toMatchObject({ value: 6 });
  });
});
