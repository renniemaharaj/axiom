import { required } from '../src/lib/invariant';
import { describe, expect, it } from 'vitest';
import { classifyInteger, sieve } from '../src/lib/engine/education/number-classification';
import { exact, format, parse } from '../src/lib/engine/mathematics/expression';
import { pendingShift } from '../src/lib/engine/mathematics/pending-shift';
import { percentageExample } from '../src/lib/workspace/learning/axiom-examples';
import { conceptById, concepts } from '../src/lib/workspace/learning/concepts';
import { allNotation, notationFor } from '../src/lib/workspace/learning/notation';
import {
  applyAssessmentAction,
  blankResponse,
  gradeQuestion,
} from '../src/lib/workspace/learning/assessment';
import { assessments } from '../src/lib/workspace/learning/questions';
import { progression, recapId } from '../src/lib/workspace/references/progression';
import { referenceById } from '../src/lib/workspace/references/registry';

describe('learning catalogs', () => {
  it('resolves all lesson, notation and question references, with acyclic prerequisites', () => {
    function visit(id: string, path: string[] = []) {
      expect(path).not.toContain(id);
      const entry = required(conceptById(id), 'Missing concept ' + id);
      expect(referenceById(id)).toBeDefined();
      for (const related of entry.related ?? []) expect(referenceById(related)).toBeDefined();
      for (const dependency of [...(entry.requires ?? []), ...(entry.proofRequires ?? [])]) {
        visit(dependency, [...path, id]);
      }
    }

    for (const id of Object.keys(concepts)) visit(id);
    for (const entry of allNotation()) {
      expect(referenceById(entry.reference)).toBeDefined();
      for (const id of [...entry.prerequisites, ...entry.related])
        expect(referenceById(id)).toBeDefined();
    }

    for (const group of progression) {
      expect(referenceById(recapId(group.id))).toBeDefined();
      for (const question of [
        ...(assessments[group.id]?.practice ?? []),
        ...(assessments[group.id]?.test ?? []),
      ]) {
        expect(referenceById(question.concept)).toBeDefined();
      }
    }
  });

  it('distinguishes marks with context using the parsed tree', () => {
    expect(notationFor(parse('-3'))?.id).toBe('negate');
    expect(notationFor(parse('7-3'))?.id).toBe('subtract');
    expect(notationFor(parse('2×3'))?.id).toBe('multiply');
    expect(notationFor(parse('x'))?.id).toBe('variable');
    expect(notationFor(parse('e'))?.id).toBe('e');
  });

  it('keeps both pending decimal places until the final calculation', () => {
    const sequence = percentageExample();
    expect(sequence.map((expression) => format(expression))).toEqual([
      '25%*240',
      '25*240<<2',
      '100*60<<2',
      '6000<<2',
      '60',
    ]);
    expect(sequence.map((expression) => exact(expression)?.toString())).toEqual(Array(5).fill('60'));
    expect(sequence.slice(1, 4).map((expression) => pendingShift(expression)?.direction)).toEqual(
      Array(3).fill('left'),
    );

    for (const [source, value] of [
      ['240<<1', '24'],
      ['240<<2', '2.4'],
      ['1>>2.4', '24'],
      ['2>>2.4', '240'],
    ] as const) {
      expect(
        exact(parse(source))?.compare(required(exact(parse(value)), 'Expected exact shift result')),
      ).toBe(0);
    }
  });
});

describe('number classifications', () => {
  it('handles zero, one, signed powers and the only even prime', () => {
    expect(classifyInteger(0)).toMatchObject({
      even: true,
      prime: false,
      composite: false,
      square: 0,
      cube: 0,
      triangular: 0,
      perfect: false,
      pairs: [],
    });
    expect(classifyInteger(1)).toMatchObject({
      prime: false,
      composite: false,
      square: 1,
      cube: 1,
      triangular: 1,
    });
    expect(classifyInteger(-8)).toMatchObject({
      even: true,
      square: undefined,
      cube: -2,
      prime: false,
      composite: false,
    });
    expect(classifyInteger(2)).toMatchObject({ even: true, prime: true });
    expect(classifyInteger(28)).toMatchObject({
      triangular: 7,
      perfect: true,
      properDivisors: [1, 2, 4, 7, 14],
    });
    const crossed = sieve(50, 7);
    for (let number = 2; number <= 50; number++)
      expect(crossed.has(number)).toBe(classifyInteger(number).composite);
  });
});

describe('engine-backed assessments', () => {
  it('accepts equivalent expressions and validates graph points, geometry, and transformations', () => {
    const order = required(
      assessments.arithmetic?.test.find(({ id }) => id === 'order'),
      'Missing order-of-operations question',
    );
    expect(gradeQuestion(order, { ...blankResponse(), text: '28/2' })).toBe(true);
    expect(gradeQuestion(order, { ...blankResponse(), text: '(2+3)*4' })).toBe(false);
    expect(gradeQuestion(order, { ...blankResponse(), text: '1/0' })).toBeUndefined();

    const graph = required(assessments.functions?.test[0], 'Missing graph question');
    expect(gradeQuestion(graph, { ...blankResponse(), x: 2, y: 5 })).toBe(true);
    expect(gradeQuestion(graph, { ...blankResponse(), x: 1, y: 3 })).toBe(false);

    const rectangle = required(assessments.geometry?.test[0], 'Missing geometry question');
    expect(gradeQuestion(rectangle, { ...blankResponse(), base: 4, height: 3 })).toBe(true);
    expect(gradeQuestion(rectangle, { ...blankResponse(), base: 6, height: 2 })).toBe(false);

    const expand = required(assessments.algebra?.test[0], 'Missing algebra question');
    if (expand.kind !== 'manipulation') throw new Error('Missing expansion');
    const source = parse(expand.initial);
    expect(gradeQuestion(expand, { ...blankResponse(), expression: source })).toBe(false);
    expect(
      gradeQuestion(expand, {
        ...blankResponse(),
        expression: applyAssessmentAction(source, required(expand.actions[0], 'Missing algebra action')),
      }),
    ).toBe(true);
  });
});
