import { parse, type Expr } from '../engine/mathematics/expression';
import { rewrite } from '../engine/transformations/transform';
import type { MathematicalChange } from '../engine/transformations/registry';
import { legacyChange } from './derivations';

/** An authored rewrite can change the problem. Keep the verifier's actual verdict. */
export function manualRewrite(before: Expr, source: string, id: string): MathematicalChange {
  const change = rewrite(before, parse(source, id), 'Proposed rewrite');
  return legacyChange(change, 'propose-rewrite', change.verdict.status !== 'valid');
}
