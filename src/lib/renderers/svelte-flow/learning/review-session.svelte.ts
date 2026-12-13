import type { ReferenceOptions } from '../../../workspace/references/model';
import type { Expr } from '../../../engine/mathematics/expression';
import { blankResponse, type Question, type Response } from '../../../workspace/learning/assessment';
import { LessonWorkpad } from './lesson-workpad.svelte';

type GradedMode = 'practice' | 'test';

/** Unsubmitted work belongs to the open review, not the saved assessment record. */
export class ReviewAttempt {
  index: number;
  review: boolean;
  responses = $state<Record<string, Response>>({});
  private pads = new Map<string, LessonWorkpad>();

  constructor(questions: readonly Question[], index: number) {
    this.index = $state(Math.max(0, index));
    this.review = $state(index < 0);
    for (const { id } of questions) this.responses[id] = blankResponse();
  }

  workpad(id: string, initial: Expr): LessonWorkpad {
    const pad = this.pads.get(id) ?? new LessonWorkpad(initial);
    this.pads.set(id, pad);
    return pad;
  }

  retry(id?: string): void {
    if (id) {
      this.responses[id] = blankResponse();
      this.pads.delete(id);
    } else {
      for (const key of Object.keys(this.responses)) this.responses[key] = blankResponse();
      this.pads.clear();
    }
  }
}

export class ReviewSession {
  preparation = $state<Record<string, ReferenceOptions>>({});
  mode = $state<'recap' | 'prepare' | GradedMode>('recap');
  private attempts = new Map<GradedMode, ReviewAttempt>();

  attempt(mode: GradedMode, questions: readonly Question[], firstUnanswered: number): ReviewAttempt {
    const attempt = this.attempts.get(mode) ?? new ReviewAttempt(questions, firstUnanswered);
    this.attempts.set(mode, attempt);
    return attempt;
  }
}
