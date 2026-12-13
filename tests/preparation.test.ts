import { expect, it } from 'vitest';
import { evaluateStructure, emptyScope, withParameters } from '../src/lib/engine/mathematics/evaluation';
import { format } from '../src/lib/engine/mathematics/expression';
import { required } from '../src/lib/invariant';
import { blankResponse, gradeQuestion } from '../src/lib/workspace/learning/assessment';
import { hundredGrid, unitRows } from '../src/lib/workspace/learning/illustrations';
import { assessments } from '../src/lib/workspace/learning/questions';
import { preparations } from '../src/lib/workspace/learning/preparation/activities';
import { allReferences, referenceById } from '../src/lib/workspace/references/registry';
import { progression } from '../src/lib/workspace/references/progression';
import type { ReferenceBlock, ReferenceContext } from '../src/lib/workspace/references/model';

it('keeps the stated whole and counts intact at empty, full and crossed whole boundaries', () => {
  for (const n of [0, 1, 4, 5, 7, 8, 11]) {
    const cells = unitRows(n, 4).scene.elements.filter((e) => e.kind === 'rect');
    expect(cells.filter((c) => c.tone === 'reference-b')).toHaveLength(n);
    expect(cells.length % 4).toBe(0);
    expect(new Set(cells.map((c) => c.width)).size).toBe(1);
  }
  for (const n of [0, 23, 100]) {
    const cells = hundredGrid(n).scene.elements;
    expect(cells).toHaveLength(100);
    expect(cells.filter((c) => c.tone === 'reference-b')).toHaveLength(n);
  }
});

it('grades each alternate reading and supplies remediation for every misreading', () => {
  for (const group of progression)
    for (const activity of required(preparations[group.id], group.title))
      expect(
        assessments[group.id]?.practice.some((q) => q.id === activity.practice),
        activity.title,
      ).toBe(true);
  const lessons = allReferences().flatMap((r) => r.content({ options: {} }));
  const recap = progression.flatMap((group) =>
    required(preparations[group.id], group.title).flatMap((a) => a.checks),
  );
  for (const block of [...lessons, ...recap]) {
    if (block.kind !== 'checkpoint') continue;
    expect(new Set(block.cases.map((c) => JSON.stringify(c.illustration))).size).toBe(
      block.cases.length,
    );
    for (const c of block.cases) {
      expect(referenceById(c.concept)).toBeDefined();
      expect(new Set(c.options).size).toBe(c.options.length);
      expect(c.options).toContain(c.correct);
      for (const choice of c.options) {
        expect(gradeQuestion(c, { ...blankResponse(), picks: [choice] })).toBe(choice === c.correct);
        if (choice !== c.correct) expect(c.feedback[choice]).toBeTruthy();
      }
    }
  }
});

it('reveals valid comparisons at every selectable prediction setting, including zero and signed inputs', () => {
  const investigate = (run: (context: ReferenceContext) => ReferenceBlock[]) => {
    const hidden = run({ options: {} }).find((b) => b.kind === 'prediction');
    if (!hidden) return;
    expect(hidden.result).toEqual([]);
    for (let n = hidden.field.min; n <= hidden.field.max; n++) {
      const result = required(
        run({ options: { [hidden.field.key]: n, [hidden.revealKey]: true } }).find(
          (b) => b.kind === 'prediction',
        ),
        'Missing prediction',
      ).result;
      expect(result.length).toBeGreaterThan(0);
      for (const block of result) {
        if (block.kind === 'formula') {
          // In the equal-strip preparation x is the original hidden length: seven minus two.
          const value = evaluateStructure(block.expression, withParameters(emptyScope, { x: 5 })).result;
          if (value.state === 'truth') expect(value.value, format(block.expression)).toBe(true);
          else expect(value.state, format(block.expression)).toBe('resolved');
        }
        if (block.kind === 'diagram') {
          expect(block.scene.width).toBeGreaterThan(0);
          expect(block.scene.height).toBeGreaterThan(0);
          expect(new Set(block.scene.elements.map((e) => e.id)).size).toBe(block.scene.elements.length);
        }
      }
    }
  };
  for (const ref of allReferences()) if (ref.exploration) investigate(ref.exploration);
  for (const activity of Object.values(preparations).flat()) investigate(activity.explore);
});
