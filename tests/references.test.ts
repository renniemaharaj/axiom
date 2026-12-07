import { describe, expect, it } from 'vitest';
import { externalSquares, rearrangedTriangles } from '../src/lib/engine/education/pythagoras';
import type { Point } from '../src/lib/engine/scene/model';
import { deserialize } from '../src/lib/stores/storage';
import { placeHelp, type Rect } from '../src/lib/renderers/svelte-flow/references/help-layout';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { workspaceScene, type Project } from '../src/lib/workspace/project';
import { allReferences, referenceById, referencesFor } from '../src/lib/workspace/references/registry';
import { required } from '../src/lib/invariant';

function triangle(id: string, sides: number[]) {
  let item = geometryItem('triangle', id, { x: 0, y: 0 });
  for (const [index, key] of ['a', 'b', 'c'].entries()) {
    item = recordGeometry(
      item,
      required(item.derivation?.head, 'Triangle history required'),
      {
        kind: 'dimension-source',
        key,
        text: String(sides[index]),
      },
      id + '-' + key,
    );
  }
  return item;
}

function project(items: Project['items']): Project {
  return { version: 1, name: 'References', items, links: [], clips: [] };
}

function area(points: Point[]) {
  return (
    Math.abs(
      points.reduce((sum, point, index) => {
        const next = required(points[(index + 1) % points.length], 'Missing polygon vertex');
        return sum + point.x * next.y - point.y * next.x;
      }, 0),
    ) / 2
  );
}

function separates(first: Point[], second: Point[]) {
  return [first, second].some((polygon) =>
    polygon.some((point, index) => {
      const next = required(polygon[(index + 1) % polygon.length], 'Missing polygon vertex');
      const project = (vertex: Point) => (next.y - point.y) * vertex.x - (next.x - point.x) * vertex.y;
      const a = first.map(project);
      const b = second.map(project);
      return Math.max(...a) <= Math.min(...b) + 1e-8 || Math.max(...b) <= Math.min(...a) + 1e-8;
    }),
  );
}

describe('shared references', () => {
  it('uses the solved classification, exposes missing information, and rejects an invalid triangle', () => {
    const objects = project([
      triangle('right', [3, 4, 5]),
      triangle('acute', [4, 4, 5]),
      triangle('invalid', [1, 1, 4]),
      recordGeometry(
        geometryItem('triangle', 'unknown', { x: 0, y: 0 }),
        'original',
        { kind: 'triangle-clear' },
        'cleared',
      ),
    ]);
    const visuals = workspaceScene(objects, 0);
    const members = (index: number) =>
      Object.fromEntries(
        referencesFor(required(visuals[index], 'Missing visual item')).map(
          ({ definition, assessment }) => [definition.id, assessment.state],
        ),
      );

    expect(members(0)).toMatchObject({
      pythagoras: 'applies',
      'scalene-triangle': 'applies',
      'acute-triangle': 'unavailable',
    });
    expect(members(1)).toMatchObject({
      pythagoras: 'unavailable',
      'isosceles-triangle': 'applies',
      'acute-triangle': 'applies',
    });
    expect(members(2).pythagoras).toBe('unavailable');
    expect(members(3).pythagoras).toBe('possible');
    const proof = required(referenceById('pythagoras-proof'), 'Missing geometric proof');
    expect(proof.independentOptions?.({ parent: visuals[0], options: {} })).toEqual({ a: 3, b: 4 });
    expect(
      proof.independentOptions?.({
        parent: workspaceScene(project([triangle('updated', [6, 8, 10])]), 0)[0],
        options: {},
      }),
    ).toEqual({ a: 6, b: 8 });

    for (const definition of allReferences()) {
      expect(definition.content({ options: {} }).length).toBeGreaterThan(0);
    }
  });

  it('round trips help preferences and a linked reference alongside geometry', () => {
    const parent = triangle('right', [3, 4, 5]);
    parent.help = {
      enabled: true,
      selected: { pythagoras: false },
      expanded: ['pythagoras-proof'],
      layout: 'columns',
    };
    const workspace = project([
      parent,
      {
        id: 'proof',
        name: 'Proof',
        kind: 'reference',
        reference: 'pythagoras-proof',
        parentId: parent.id,
        position: { x: 400, y: 100 },
        dimensions: { width: 335, height: 425 },
        options: { a: 3, b: 4 },
      },
    ]);

    expect(deserialize(JSON.stringify(workspace))).toEqual(workspace);
    expect(workspaceScene(workspace, 0)[1]?.signal).toBeUndefined();
  });

  it('preserves square areas and rigid, disjoint pieces throughout rearrangement', () => {
    for (const [a, b] of [
      [3, 4],
      [4, 3],
      [5, 5],
      [1, 11],
    ] as const) {
      const areas = externalSquares(a, b).squares.map(area);
      expect(areas).toEqual([a * a, b * b, a * a + b * b]);

      for (let tenth = 0; tenth <= 30; tenth++) {
        const triangles = rearrangedTriangles(a, b, tenth / 10);
        for (const [index, triangle] of triangles.entries()) {
          const [right, first, second] = triangle;
          expect(Math.hypot(first.x - right.x, first.y - right.y)).toBeCloseTo(a);
          expect(Math.hypot(second.x - right.x, second.y - right.y)).toBeCloseTo(b);
          expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeCloseTo(Math.hypot(a, b));
          expect(area(triangle)).toBeCloseTo((a * b) / 2);
          expect(
            triangle.every(
              ({ x, y }) => x >= -1e-8 && y >= -1e-8 && x <= a + b + 1e-8 && y <= a + b + 1e-8,
            ),
          ).toBe(true);
          expect(triangles.slice(index + 1).every((other) => separates(triangle, other))).toBe(true);
        }
      }
    }
  });

  it('leaves measured help cards clear of multiple owners and other objects', () => {
    const left = { x: 0, y: 0, width: 320, height: 300 };
    const right = { x: 395, y: 90, width: 320, height: 280 };
    const obstacle = { x: 80, y: 480, width: 470, height: 180 };
    const cards = [left, right].flatMap((owner, group) =>
      Array.from({ length: 5 }, (_, index) => ({
        owner,
        key: group + ':' + index,
        width: 290,
        height: 200 + 13 * index,
        columns: false,
      })),
    );
    const viewport = { x: -350, y: -250, width: 1450, height: 870 };
    const positions = placeHelp(cards, [left, right, obstacle], new Map<string, Rect>(), viewport);
    const boxes = [
      ...cards.map(({ owner, key }) => {
        const rect = required(positions.get(key), 'Missing help placement');
        return { ...rect, x: rect.x + owner.x, y: rect.y + owner.y };
      }),
      left,
      right,
      obstacle,
    ];
    const overlaps = (a: Rect, b: Rect) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

    for (const [index, box] of boxes.entries()) {
      expect(boxes.slice(index + 1).some((other) => overlaps(box, other))).toBe(false);
    }
  });

  it('reserves surviving help positions before placing newly applicable references', () => {
    const owner = { x: 0, y: 0, width: 340, height: 300 };
    const viewport = { x: -400, y: -300, width: 1200, height: 900 };
    const card = { owner, width: 290, height: 220, columns: false };
    const properties = { ...card, key: 'properties' };
    const before = placeHelp(
      [properties, { ...card, key: 'right' }],
      [owner],
      new Map<string, Rect>(),
      viewport,
    );

    const after = placeHelp([{ ...card, key: 'obtuse' }, properties], [owner], before, viewport);
    expect(after.get('properties')).toEqual(before.get('properties'));
    expect(after.get('obtuse')).not.toEqual(before.get('properties'));
  });
});
