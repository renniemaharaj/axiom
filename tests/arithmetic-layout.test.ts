import { required } from '../src/lib/invariant';
import { describe, expect, it } from 'vitest';
import {
  evaluateStructure,
  manualQuantity,
  type EvaluationScope,
} from '../src/lib/engine/mathematics/evaluation';
import { parse } from '../src/lib/engine/mathematics/expression';
import type { Primitive, Scene } from '../src/lib/engine/scene/model';
import { arithmeticScene, planArithmeticTransition } from '../src/lib/engine/spatial/arithmetic';

const sizes = [
  { width: 600, height: 160 },
  { width: 210, height: 520 },
  { width: 320, height: 320 },
  { width: 145, height: 52 },
  { width: 1180, height: 790 },
];

function scene(source: string, structural: boolean, size = sizes[2], scope?: EvaluationScope) {
  const tree = evaluateStructure(parse(source, 'math'), scope);
  return arithmeticScene(
    [{ result: tree.result, structural, trees: structural ? [tree] : [], id: 'input' }],
    size,
  );
}

type Rect = Extract<Primitive, { kind: 'rect' }>;
const units = (scene: Scene) =>
  scene.elements.filter((element): element is Rect => element.kind === 'rect' && !!element.owner);
const captions = (scene: Scene) =>
  scene.elements.flatMap((element) => (element.kind === 'text' ? [element.text] : []));
const resultLabel = (scene: Scene) =>
  scene.elements.find((element) => element.id.endsWith(':total'))?.label;
const mathLabels = (scene: Scene, section: string) =>
  scene.elements.flatMap((element) =>
    element.kind === 'text' && element.id.includes(section) ? [element.text] : [],
  );
const groups = (scene: Scene, suffix: string) =>
  scene.elements.filter((element) => element.kind === 'path' && element.id.includes(suffix));

const scope: EvaluationScope = {
  values: new Map([
    ['x', required(manualQuantity('3'), "Expected manualQuantity('3'")],
    ['y', required(manualQuantity('4'), "Expected manualQuantity('4'")],
  ]),
  blocked: new Map<string, string>(),
};

describe('responsive arithmetic layouts', () => {
  it.each([
    '2+2+2',
    '2-2-2',
    '2*2',
    '2*2*2',
    '2/2/2',
    '2+3*4',
    '2*(3+4)',
    '2x+y',
    '-3/2',
    '5/0',
    'x+1',
    '2^100',
    '8',
    '2-(-2)',
    '4x^2',
    '4x^2-2y^2',
    '2x^2+3x',
    '2*3^2',
    '3*(2+4)',
    '(x+y)^2',
    'x^3',
    'x^(-2)',
    'x^(1/2)',
  ])('fits %s as a value and as a structure at every supported aspect ratio', (source) => {
    for (const size of sizes) {
      for (const structural of [false, true]) {
        const diagram = scene(source, structural, size, source === '2x+y' ? scope : undefined);
        expect(diagram).toMatchObject(size);
        expect(new Set(diagram.elements.map((element) => element.id)).size).toBe(
          diagram.elements.length,
        );
        expect(diagram.elements.length).toBeLessThan(210);

        for (const element of diagram.elements) {
          if (element.kind !== 'rect') continue;
          expect(element.width).toBeGreaterThan(0);
          expect(element.x).toBeGreaterThanOrEqual(0);
          expect(element.y).toBeGreaterThanOrEqual(0);
          expect(element.x + element.width).toBeLessThanOrEqual(size.width);
          expect(element.y + element.height).toBeLessThanOrEqual(size.height);
        }
      }
    }
  });

  it('reflows eight resolved units from a row into a centred grid and enlarges them when space grows', () => {
    const wide = units(scene('8', false, sizes[0]));
    const tall = units(scene('8', false, sizes[1]));
    const square = units(scene('8', false, sizes[2]));
    const small = units(scene('8', false, sizes[3]));
    const large = units(scene('8', false, sizes[4]));
    expect(new Set(wide.map((unit) => unit.y)).size).toBeLessThan(
      new Set(tall.map((unit) => unit.y)).size,
    );
    expect(new Set(square.map((unit) => unit.x)).size).toBeGreaterThan(1);
    expect(new Set(square.map((unit) => unit.y)).size).toBeGreaterThan(1);
    expect(required(large[0], 'Expected large[0]').width).toBeGreaterThan(
      required(small[0], 'Expected small[0]').width * 4,
    );
    expect(
      Math.min(...square.map((unit) => unit.x)) + Math.max(...square.map((unit) => unit.x + unit.width)),
    ).toBeCloseTo(required(sizes[2], 'Expected sizes[2]').width);
  });

  it('draws additive operands, signed subtraction and nested multiplication without a duplicate product grid', () => {
    const sum = scene('2+2+2', true);
    expect(units(sum)).toHaveLength(6);
    expect(groups(sum, ':term')).toHaveLength(3);
    expect(captions(sum).filter((caption) => caption === '+')).toHaveLength(2);

    const subtraction = scene('2-2-2', true);
    expect(units(subtraction).filter((unit) => unit.tone === 'negative-region')).toHaveLength(4);
    expect(resultLabel(subtraction)).toBe('-2');
    expect(mathLabels(scene('2-(-2)', true), ':caption:notation:')).toEqual(
      expect.arrayContaining(['(', '−', '2', ')']),
    );
    const removal = planArithmeticTransition(subtraction, scene('-2', true));
    expect(
      removal.tracks.filter((track) => track.from?.kind === 'rect' && track.to?.kind === 'rect'),
    ).toHaveLength(2);

    const matrix = units(scene('2*2', true));
    expect(matrix).toHaveLength(4);
    expect(new Set(matrix.map((unit) => unit.x)).size).toBe(2);
    expect(new Set(matrix.map((unit) => unit.y)).size).toBe(2);
    const cube = scene('2*2*2', true);
    expect(units(cube)).toHaveLength(8);
    expect(groups(cube, ':layer-outline:')).toHaveLength(2);
    expect(units(scene('2+3*4', true))).toHaveLength(14);

    const nested = scene('2*(3+4)', true);
    expect(units(nested)).toHaveLength(14);
    expect(groups(nested, ':copy:').filter((group) => group.id.endsWith(':parentheses'))).toHaveLength(
      2,
    );
    expect(mathLabels(nested, ':operator:').filter((caption) => caption === '+')).toHaveLength(2);
  });

  it('partitions the dividend with equal shares and preserves fractional stages', () => {
    const split = scene('8/2', true);
    expect(units(split)).toHaveLength(8);
    expect(groups(split, ':share:')).toHaveLength(2);

    const successive = scene('2/2/2', true);
    expect(groups(successive, ':share:')).toHaveLength(4);
    const last = successive.elements.filter(
      (element): element is Rect => element.kind === 'rect' && element.id.endsWith(':outline'),
    );
    expect(last).toHaveLength(2);
    for (const outline of last) {
      const fill = successive.elements.find((element) => element.id + ':outline' === outline.id);
      expect(fill).toMatchObject({ width: outline.width / 2, height: outline.height });
    }
    expect(resultLabel(successive)).toBe('1/2');
    expect(
      successive.elements.some(
        (element) => element.kind === 'line' && element.id.includes(':total:value:notation:'),
      ),
    ).toBe(true);
    expect(captions(scene('5/0', true))).toContain('Division by zero');
  });

  it('keeps symbolic labels and animates five units moving into the combined term', () => {
    const before = scene('2x+3x', true, sizes[2], {
      ...scope,
      values: new Map([['x', required(manualQuantity('1'), "Expected manualQuantity('1'")]]),
    });
    const after = scene('5x', true, sizes[2], {
      ...scope,
      values: new Map([['x', required(manualQuantity('1'), "Expected manualQuantity('1'")]]),
    });
    const plan = planArithmeticTransition(before, after);
    expect(
      plan.tracks.filter((track) => track.from?.kind === 'rect' && track.to?.kind === 'rect'),
    ).toHaveLength(5);
    expect(mathLabels(before, ':caption:expression:notation:')).toEqual(['2', 'x', '3', 'x']);
    expect(resultLabel(before)).toBe('5');
    const algebra = scene('2x+y', true, sizes[2], scope);
    expect(units(algebra)).toHaveLength(10);
    expect(mathLabels(algebra, ':caption:expression:notation:')).toEqual(['2', 'x', 'y']);
    expect(resultLabel(algebra)).toBe('10');
  });

  it('keeps symbolic square identities as coefficient groups become evaluated arrays', () => {
    const unbound = scene('4x^2', true);
    expect(units(unbound).map((unit) => unit.label)).toEqual(Array<string>(4).fill('x^2'));
    expect(captions(unbound).filter((caption) => caption === 'Awaiting value for x')).toHaveLength(1);

    const two: EvaluationScope = {
      values: new Map([
        ['x', required(manualQuantity('2'), "Expected manualQuantity('2'")],
        ['y', required(manualQuantity('1'), "Expected manualQuantity('1'")],
      ]),
      blocked: new Map<string, string>(),
    };
    const evaluated = scene('4x^2', true, sizes[2], two);
    expect(units(evaluated)).toHaveLength(16);
    expect(resultLabel(evaluated)).toBe('16');
    expect(groups(evaluated, ':power-group')).toHaveLength(4);
    expect(groups(evaluated, ':power-group').map((group) => group.id)).toEqual(
      groups(unbound, ':power-group').map((group) => group.id),
    );

    const comparison = scene('4x^2-2y^2', true, sizes[0], two);
    const positive = units(comparison).filter((unit) => unit.strokeTone === 'accent');
    const subtractive = units(comparison).filter((unit) => unit.strokeTone === 'negative');
    expect(positive).toHaveLength(16);
    expect(subtractive).toHaveLength(2);
    expect(new Set([...positive, ...subtractive].map((unit) => unit.width)).size).toBe(1);
    expect(groups(comparison, ':power-group')).toHaveLength(6);
    expect(resultLabel(comparison)).toBe('14');
  });

  it('typesets powers and reserves compact mathematical geometry for suitable exponents', () => {
    const powers = scene('2x^2+3x', true);
    expect(units(powers).map((unit) => unit.label)).toEqual(['x^2', 'x^2', 'x', 'x', 'x']);
    const square = powers.elements.filter(
      (element) => element.kind === 'text' && element.id.includes(':symbol:label:'),
    );
    const base = required(
      square.find((element) => element.kind === 'text' && element.text === 'x'),
      "Expected square.find(element => element.kind === 'text' && element.text === 'x'",
    );
    const exponent = required(
      square.find((element) => element.kind === 'text' && element.text === '2'),
      "Expected square.find(element => element.kind === 'text' && element.text === '2'",
    );
    if (base.kind !== 'text' || exponent.kind !== 'text')
      throw new Error('Missing symbolic square typography');
    expect(exponent.size).toBeLessThan(base.size);
    expect(exponent.y).toBeLessThan(base.y);

    const numeric = scene('2*3^2', true);
    expect(groups(numeric, ':power-group')).toHaveLength(2);
    expect(units(numeric)).toHaveLength(18);
    const addition = scene('3*(2+4)', true);
    expect(units(addition)).toHaveLength(18);
    expect(mathLabels(addition, ':operator:').filter((caption) => caption === '+')).toHaveLength(3);
    const cube = scene('x^3', true);
    expect(units(cube)).toHaveLength(1);
    expect(groups(cube, ':depth')).toHaveLength(1);
    expect(units(scene('x^3', true, sizes[2], scope))).toHaveLength(27);

    const negative = scene('x^(-2)', true);
    expect(units(negative)).toHaveLength(0);
    expect(captions(negative)).toContain('−');
    const fractional = scene('x^(1/2)', true);
    expect(units(fractional)).toHaveLength(0);
    expect(fractional.elements.some((element) => element.kind === 'line')).toBe(true);
    expect(captions(fractional)).not.toContain('^');

    const grouped = scene('(x+y)^2', true);
    expect(captions(grouped)).toEqual(expect.arrayContaining(['+', '(', ')', '2']));
    expect(units(grouped).map((unit) => unit.label)).toEqual(['x', 'y']);
    const bound = scene('(x+y)^2', true, sizes[2], scope);
    expect(bound.elements.filter((element) => element.kind === 'line' && element.dashed)).toHaveLength(
      2,
    );
  });

  it('merges symbolic terms and keeps one fixed-size status across responsive sizes', () => {
    const first = scene('2x+3x', true);
    const second = scene('5x', true);
    expect(
      planArithmeticTransition(first, second).tracks.filter(
        (track) => track.from?.kind === 'rect' && track.to?.kind === 'rect',
      ),
    ).toHaveLength(5);

    for (const size of sizes) {
      const diagram = scene('2x+y', true, size);
      const notices = diagram.elements.filter((element) => element.id === 'arithmetic-status');
      expect(notices).toHaveLength(1);
      const notice = notices[0];
      if (notice?.kind !== 'text') throw new Error('Expected a text notice.');
      expect(notice.text).toMatch(/^Awaiting (value for )?x, y$/);
      expect(notice).toMatchObject({ family: 'ui', size: 11 });
      expect(resultLabel(diagram)).toBeUndefined();
    }
  });
});
