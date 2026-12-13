import type { ReviewSession } from '../learning/review-session.svelte';
import type { LessonWorkpad } from '../learning/lesson-workpad.svelte';
import type { AssessmentPatch } from '../../../workspace/learning/assessment';
import type { Point } from '../../../engine/scene/model';
import type { VisualItem } from '../../../workspace/project';
import type { HelpPreferences, LineAction, ReferenceOptions } from '../../../workspace/references/model';

export const referenceInteraction = Symbol('reference interaction');

export type ReferenceSection = 'theory' | 'demonstration' | 'experiment';

export interface ReferenceSession {
  section: ReferenceSection;
  completed: number;
  scrollTop?: number;
  review?: ReviewSession;
  activePad?: LessonWorkpad | undefined;
  workpads?: Map<string, LessonWorkpad>;
}

export interface ReferenceInteraction {
  openLessonEditor?: (owner: string, pad: LessonWorkpad) => void;
  explore?: (id: string) => ReferenceSession;
  find: (id: string) => VisualItem | undefined;
  updateHelp: (id: string, patch: Partial<HelpPreferences>) => void;
  setAssessment?: (id: string, patch: AssessmentPatch) => void;
  setOptions: (id: string, reference: string, patch: ReferenceOptions) => void;
  pin: (reference: string, parentId?: string, linked?: boolean, position?: Point) => void;
  open?: (reference: string) => void;
  openFromContext?: (reference: string) => Promise<void>;
  close?: (id: string) => void;
  lineEvent?: { id: string; action: LineAction; position: number } | undefined;
  lineHint?: { id: string; control: string; owner: symbol } | undefined;
  highlightLine?: (owner: symbol, id?: string, control?: string) => void;
  moveLine?: (id: string, action: LineAction, value?: number) => void;
  setLineMode?: (id: string, discrete: boolean) => void;
  detach: (id: string) => void;
}
