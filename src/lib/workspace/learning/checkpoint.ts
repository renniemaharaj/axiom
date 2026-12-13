import type { Illustration } from '../references/model';
import type { ConceptId } from './concepts';
import type { Question } from './assessment';

export type CheckCase = Extract<Question, { kind: 'choice' }> & { feedback: Record<string, string> };
export interface Checkpoint {
  kind: 'checkpoint';
  id: string;
  title: string;
  cases: readonly [CheckCase, CheckCase, ...CheckCase[]];
}
export type Reading = {
  prompt: string;
  illustration: Illustration;
  answer: string;
  reason: string;
  distractors: readonly [string, string][];
};
/** Each distractor names a specific misreading. Rotate the answer's position across retries. */
export function wall(
  id: string,
  title: string,
  concept: ConceptId,
  first: Reading,
  second: Reading,
): Checkpoint {
  function make(v: Reading, index: number): CheckCase {
    const options = v.distractors.map(([choice]) => choice);
    options.splice((id.length + index) % (options.length + 1), 0, v.answer);
    return {
      kind: 'choice',
      id: `${id}-${index}`,
      concept,
      prompt: v.prompt,
      illustration: v.illustration,
      options,
      correct: v.answer,
      explanation: v.reason,
      feedback: Object.fromEntries(v.distractors),
    };
  }
  return { kind: 'checkpoint', id, title, cases: [make(first, 0), make(second, 1)] };
}
