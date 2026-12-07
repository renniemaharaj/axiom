import type { Point } from '../../../engine/scene/model';
import type { VisualItem } from '../../../workspace/project';
import type { HelpPreferences, ReferenceOptions } from '../../../workspace/references/model';

export const referenceInteraction = Symbol('reference interaction');

export interface ReferenceInteraction {
  find: (id: string) => VisualItem | undefined;
  updateHelp: (id: string, patch: Partial<HelpPreferences>) => void;
  setOptions: (id: string, reference: string, patch: ReferenceOptions) => void;
  pin: (reference: string, parentId?: string, linked?: boolean, position?: Point) => void;
  detach: (id: string) => void;
}
