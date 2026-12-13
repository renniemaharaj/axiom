import type { Illustration } from '../references/model';
import { parse, tryExact, ungroup, walk, type Expr } from '../../engine/mathematics/expression';
import {
  emptyScope,
  evaluateValue,
  parameterQuantity,
  withParameters,
} from '../../engine/mathematics/evaluation';
import { compareSymbolic, symbolic } from '../../engine/mathematics/polynomial';
import { rectangleDimensions } from '../../engine/spatial/spatial';
import { previewRule, type RuleRequest } from '../../engine/transformations/registry';
import type { ConceptId } from './concepts';

interface QuestionBase {
  illustration?: Illustration;
  id: string;
  prompt: string;
  concept: ConceptId;
  explanation: string;
  hint?: string;
  furtherHint?: string;
}

export type Question = QuestionBase &
  (
    | { kind: 'choice'; options: readonly string[]; correct: string }
    | { kind: 'classification'; options: readonly string[]; correct: readonly string[] }
    | { kind: 'matching'; pairs: readonly { symbol: string; meaning: string }[] }
    | { kind: 'expression'; expected: string }
    | { kind: 'manipulation'; initial: string; expected: string; actions: readonly TransformAction[] }
    | { kind: 'graph'; expression: string; expectedX: number }
    | { kind: 'construction'; area: number; perimeter: number }
  );

export interface TransformAction {
  label: string;
  rule: RuleRequest['rule'];
  operator?: string;
}

export interface Response {
  text: string;
  picks: string[];
  matches: Record<string, string>;
  x: number;
  y: number;
  base: number;
  height: number;
  expression?: Expr | undefined;
}

export interface Submission {
  correct: boolean;
  response: Response;
}

export type AssessmentProgress = Record<string, Submission>;
export type AssessmentPatch = Record<string, Submission | null>;

export function updateAssessment(
  progress: AssessmentProgress,
  patch: AssessmentPatch,
): AssessmentProgress {
  const next = { ...progress };
  for (const [id, submission] of Object.entries(patch)) {
    if (submission) next[id] = submission;
    else delete next[id];
  }
  return next;
}

export const blankResponse = (): Response => ({
  text: '',
  picks: [],
  matches: {},
  x: 0,
  y: 0,
  base: 1,
  height: 1,
});

function equivalent(first: Expr, second: Expr): boolean {
  const left = tryExact(first);
  const right = tryExact(second);
  if (left && right) return left.compare(right) === 0;

  const comparison = compareSymbolic(symbolic(first), symbolic(second));
  return comparison.sameValue && !comparison.addedGuards && !comparison.missingGuards;
}

export function applyAssessmentAction(expression: Expr, action: TransformAction): Expr {
  const root = ungroup(expression);
  if (root.kind !== 'operation' || (action.operator && root.op !== action.operator)) {
    throw new Error('That operation does not apply to the current expression.');
  }
  return previewRule(expression, { rule: action.rule, source: root.id }).after;
}

export function gradeQuestion(question: Question, response: Response): boolean | undefined {
  try {
    switch (question.kind) {
      case 'choice':
        return response.picks.length ? response.picks[0] === question.correct : undefined;
      case 'classification':
        if (!response.picks.length) return;
        return (
          response.picks.length === question.correct.length &&
          question.correct.every((choice) => response.picks.includes(choice))
        );
      case 'matching':
        if (question.pairs.some(({ symbol }) => !response.matches[symbol])) return;
        return question.pairs.every(({ symbol, meaning }) => response.matches[symbol] === meaning);
      case 'expression':
        return equivalent(parse(response.text), parse(question.expected));
      case 'manipulation': {
        if (!response.expression) return;
        const expected = parse(question.expected);
        const expanded = walk(response.expression).every(
          (node) =>
            node.kind !== 'operation' ||
            !['*', '·'].includes(node.op) ||
            node.args.every((factor) => {
              const term = ungroup(factor);
              return term.kind !== 'operation' || !['+', '-'].includes(term.op);
            }),
        );
        return expanded && equivalent(response.expression, expected);
      }
      case 'graph': {
        const x = response.x;
        const evaluation = evaluateValue(parse(question.expression), withParameters(emptyScope, { x }));
        if (evaluation.state !== 'resolved' || !evaluation.exact) return false;
        const plotted = parameterQuantity(response.y).exact;
        return x === question.expectedX && plotted?.compare(evaluation.exact) === 0;
      }
      case 'construction': {
        if (response.base <= 0 || response.height <= 0) return;
        const { base, height, area } = rectangleDimensions({ b: response.base, h: response.height });
        return area === question.area && 2 * (base + height) === question.perimeter;
      }
    }
  } catch {
    return undefined;
  }
}
