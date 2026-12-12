import { manualRewrite } from '../../../workspace/manual-rewrite';
import type { DerivationStep } from '../../../workspace/derivations';
import { getContext, setContext } from 'svelte';
import { randomUuid } from '../../../browser-uuid';
import type { Expr } from '../../../engine/mathematics/expression';
import { beginDerivation, branchOf, solutionBranches, stepAt } from '../../../workspace/derivations';
import { planExpressionAction, recordExpressionSteps } from '../../../workspace/expression-commands';
import type { ExpressionItem, VisualItem } from '../../../workspace/project';
import type { MathSelection } from '../../../workspace/timeline';
import type { ExpressionCommands } from '../expression/expression-types';

/** Owns a reference's scratch history. Canvas-only commands (ports and wiring) aren't offered. */
export class LessonWorkpad implements ExpressionCommands {
  readonly id = randomUuid();
  derivation: ReturnType<typeof beginDerivation>;
  get step(): DerivationStep {
    return stepAt(this.derivation, this.view?.step);
  }
  get editorId(): string {
    return 'lesson-source-' + this.id;
  }
  view = $state.raw<MathSelection>();
  trace = $state.raw<VisualItem['committedTrace']>();
  get item(): ExpressionItem {
    return {
      id: this.id,
      name: 'Worked expression',
      kind: 'expression',
      position: { x: 0, y: 0 },
      expressions: stepAt(this.derivation).expressions,
      derivation: this.derivation,
    };
  }

  constructor(readonly initial: Expr) {
    this.derivation = $state.raw(beginDerivation([initial]));
  }

  reset = (): void => {
    this.derivation = beginDerivation([this.initial]);
    this.view = undefined;
    this.trace = undefined;
  };

  action: ExpressionCommands['action'] = (_id, base, line, request) => {
    try {
      const { step, changes, label } = planExpressionAction(this.derivation, base, line, request);
      this.commit(step, changes, label);
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : 'This transformation is unavailable.';
    }
  };

  private commit(step: DerivationStep, changes: DerivationStep['changes'], label?: string): void {
    const next = recordExpressionSteps(
      this.derivation,
      step.id,
      changes,
      this.view?.branch,
      randomUuid,
      label,
    );
    if (next === this.derivation) return;
    this.derivation = next;
    this.browse(this.id, next.head, branchOf(next, next.head).id);
    this.trace = { before: step.expressions, changes };
  }

  rewrite(source: string): void {
    const step = this.step;
    const before = step.expressions[0];
    if (!before) throw new Error('The expression is unavailable.');
    this.commit(step, [{ line: 0, change: manualRewrite(before, source, randomUuid()) }]);
  }

  browse: ExpressionCommands['browse'] = (_id, step, branch) => {
    this.trace = undefined;
    this.view = {
      tile: this.id,
      step: step ?? this.derivation.head,
      branch: branch ?? branchOf(this.derivation, step ?? this.derivation.head).id,
    };
  };

  rename: ExpressionCommands['rename'] = (_id, branch, name) => {
    if (name.trim())
      this.derivation = {
        ...this.derivation,
        branches: solutionBranches(this.derivation).map((entry) =>
          entry.id === branch ? { ...entry, name: name.trim() } : entry,
        ),
      };
  };
}

type Workpads = (initial: Expr) => LessonWorkpad;
const key = Symbol('lesson expression sessions');
export const provideWorkpads = (acquire: Workpads): void => {
  setContext(key, acquire);
};
export const useWorkpad = (initial: Expr): LessonWorkpad => getContext<Workpads>(key)(initial);
