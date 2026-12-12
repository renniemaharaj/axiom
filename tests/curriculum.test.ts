import { describe, expect, it } from 'vitest';
import { binaryOperands, exact, format } from '../src/lib/engine/mathematics/expression';
import { symbolic, compareSymbolic } from '../src/lib/engine/mathematics/polynomial';
import { required } from '../src/lib/invariant';
import { blankResponse, gradeQuestion } from '../src/lib/workspace/learning/assessment';
import { notationById } from '../src/lib/workspace/learning/notation';
import { assessments } from '../src/lib/workspace/learning/questions';
import type { ReferenceBlock, ReferenceOptions } from '../src/lib/workspace/references/model';
import { referenceById } from '../src/lib/workspace/references/registry';
import { progression } from '../src/lib/workspace/references/progression';

const groups = ['language', 'fraction-methods', 'proportion', 'statistics'];
const explore = (id: string, options: ReferenceOptions) =>
  required(referenceById(id)?.exploration, `Missing ${id} experiment`)({ options });
function checkIdentities(blocks: ReferenceBlock[]) {
  for (const block of blocks) {
    if (block.kind !== 'formula' || block.expression.kind !== 'operation' || block.expression.op !== '=')
      continue;
    const [left, right] = binaryOperands(block.expression);
    const lhs = exact(left),
      rhs = exact(right);
    if (lhs && rhs) expect(lhs.compare(rhs), format(block.expression)).toBe(0);
    else
      expect(compareSymbolic(symbolic(left), symbolic(right)), format(block.expression)).toMatchObject({
        sameValue: true,
        addedGuards: false,
        missingGuards: false,
      });
  }
}
describe('expanded learning path', () => {
  it('pairs each strand with real practice, resolvable notation and gradable answers', () => {
    for (const id of groups) {
      const bank = required(assessments[id], 'Missing assessment');
      for (const notation of bank.notation) expect(notationById(notation)).toBeDefined();
      for (const mode of [bank.practice, bank.test]) {
        expect(mode.length).toBeGreaterThan(0);
        expect(new Set(mode.map((q) => q.id)).size).toBe(mode.length);
        for (const q of mode) {
          const response = blankResponse();
          if (q.kind === 'expression') response.text = q.expected;
          else if (q.kind === 'choice') {
            expect(q.options).toContain(q.correct);
            response.picks = [q.correct];
          } else if (q.kind === 'matching')
            response.matches = Object.fromEntries(q.pairs.map((p) => [p.symbol, p.meaning]));
          expect(gradeQuestion(q, response), q.prompt).toBe(true);
        }
      }
    }
  });
  it('preserves exact identities at every selectable fraction and integer setting', () => {
    for (const group of progression.filter((g) => groups.includes(g.id))) {
      for (const topic of group.topics) {
        const ref = required(referenceById(topic.reference), 'Missing lesson');
        checkIdentities(ref.demonstration?.({ options: {} }) ?? []);
        const blocks = explore(ref.id, {});
        for (const block of blocks) {
          if (block.kind === 'numbers')
            for (const f of block.fields) {
              for (let v = f.min; v <= f.max; v += f.step ?? 1)
                checkIdentities(explore(ref.id, { [f.key]: v }));
            }
          if (block.kind === 'interactive-table')
            for (const row of block.model.rows)
              for (const col of block.model.columns)
                checkIdentities(explore(ref.id, { row: row.key, column: col.key }));
        }
      }
    }
  });
  it('recovers class counts by differencing totals and encodes equal counts as equal histogram areas', () => {
    const options = { under10: 0, under20: 8, under40: 8 };
    const blocks = explore('cumulative-frequency', options);
    expect(blocks.find((b) => b.kind === 'table')?.rows).toEqual([
      ['0 to <10', '0', '0'],
      ['10 to <20', '8', '8'],
      ['20 to <40', '8', '16'],
    ]);
    const curve = blocks
      .find((b) => b.kind === 'diagram')
      ?.scene.elements.find((e) => e.kind === 'path');
    expect(curve?.points[1]?.y).toBe(curve?.points[0]?.y);
    const bars = required(
      explore('grouped-data', options).find((b) => b.kind === 'diagram'),
      'Missing histogram',
    ).scene.elements.filter((e) => e.kind === 'rect');
    const widths = bars.map((b) => b.width),
      areas = bars.map((b) => b.height * b.width);
    expect(widths[2]).toBe(2 * required(widths[1], 'Missing interval'));
    expect(areas[0]).toBe(0);
    expect(areas[2]).toBeCloseTo(required(areas[1], 'Missing bar'));
  });
  it('interpolates grouped percentiles without inventing an observation in an empty class', () => {
    const estimate = (options: ReferenceOptions) =>
      explore('cumulative-frequency', options)
        .filter((b) => b.kind === 'text')
        .map((b) => b.text)
        .join(' ');
    expect(estimate({ percentile: 50 })).toContain('16.7 minutes');
    expect(estimate({ under10: 4, under20: 0, under40: 4, percentile: 50 })).toContain('10.0 minutes');
    expect(estimate({ under10: 0, under20: 0, under40: 0 })).toContain('no percentile');
  });
  it('accepts equivalent representations without accepting an unrelated value', () => {
    const question = required(
      assessments['fraction-methods']?.test.find((q) => q.id === 'operator'),
      'Missing conversion',
    );
    for (const text of ['0.375', '6/16', '37.5%'])
      expect(gradeQuestion(question, { ...blankResponse(), text })).toBe(true);
    expect(gradeQuestion(question, { ...blankResponse(), text: '37.5' })).toBe(false);
  });
});
