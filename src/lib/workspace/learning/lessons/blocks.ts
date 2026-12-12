import { required } from '../../../invariant';
import { formula } from '../../references/content';
import { exact, parse } from '../../../engine/mathematics/expression';
import type { ReferenceBlock, ReferenceContext } from '../../references/model';
export const notation = (...ids: string[]): ReferenceBlock => ({ kind: 'notation', ids });
export const workpad = (source: string): ReferenceBlock => ({
  kind: 'workpad',
  expression: parse(source),
});
export const formulaExample = (source: string, label?: string): ReferenceBlock => ({
  kind: 'formula',
  expression: parse(source),
  ...(label && { label }),
  contextual: true,
});

// These controls have bounded, rational inputs. Show the exact result, not a rounded decimal.
export function evaluatedFormula(source: string, label: string): ReferenceBlock {
  const result = required(exact(parse(source)), 'Expected an exact lesson result');
  return formula(`${source}=${result.toString()}`, label);
}

export interface LessonContent {
  theory: ReferenceBlock[];
  demonstration: ReferenceBlock[];
  experiment: ReferenceBlock[] | ((context: ReferenceContext) => ReferenceBlock[]);
}
