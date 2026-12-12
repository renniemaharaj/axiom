import { parse, walk, type Expr } from '../../engine/mathematics/expression';
import { previewRule } from '../../engine/transformations/registry';
import { normalizationCandidates } from '../../engine/transformations/normalization';
import { pendingShift } from '../../engine/mathematics/pending-shift';
import { required } from '../../invariant';

export function normalizeExample(expression: Expr, scale?: string): Expr {
  const working = pendingShift(expression)?.working ?? expression;
  const source = required(
    walk(working).find((node) => node.kind === 'number'),
    'Select a numeric factor.',
  );
  const candidate = required(
    normalizationCandidates(expression, source.id)[0],
    'Choose a numeric pair.',
  );
  const recommended = candidate.scales.find((option) => option.recommended);
  const argument = required(scale ?? recommended?.scale.toString(), 'Enter a nonzero scale.');
  return previewRule(expression, {
    rule: 'normalize',
    source: source.id,
    target: candidate.node.id,
    argument,
  }).after;
}

export function percentageExample(): Expr[] {
  const original = parse('25%*240');
  const percent = required(
    walk(original).find((node) => node.kind === 'operation' && node.op === '%'),
    'Missing percent sign.',
  );
  const prepared = previewRule(original, { rule: 'translate-percent', source: percent.id }).after;
  const normalized = normalizeExample(prepared, '4');
  const pending = required(pendingShift(normalized), 'Missing pending shift.');
  const multiplied = previewRule(normalized, { rule: 'execute', source: pending.working.id }).after;
  const result = previewRule(multiplied, { rule: 'execute', source: multiplied.id }).after;
  return [original, prepared, normalized, multiplied, result];
}
