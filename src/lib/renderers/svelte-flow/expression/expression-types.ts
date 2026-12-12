import type { MathInteraction } from '../mathInteraction';
import { ArrowLeftRight, Brackets, Divide, Equal, Merge, Pencil, Play, Sigma } from 'lucide-svelte';
import { type ShiftDirection } from '../../../engine/mathematics/pending-shift';
import { actionsFor } from '../../../engine/transformations/registry';
import type { Scene } from '../../../engine/scene/model';
import type { MathSelection } from '../../../workspace/timeline';
import type { ExpressionItem, VisualItem } from '../../../workspace/project';

export const icons = {
  play: Play,
  group: Brackets,
  combine: Merge,
  factor: Sigma,
  balance: Equal,
  fraction: Divide,
  edit: Pencil,
  substitute: ArrowLeftRight,
};

export const placements = ['onto', 'before', 'after'] as const;

export const transformations = ['Individual', 'Balanced'] as const;

export const shiftDirections = ['left', 'right'] as const;

export const modes = [
  'actions',
  'explain',
  'inverse',
  'parameter',
  'confirm',
  'notation',
  'history',
  'choose',
] as const;

export type Mode = (typeof modes)[number];

export type Notation = ShiftDirection | 'normalize' | 'pending';

export type TransformationMode = 'Individual' | 'Balanced';

export type Offer = ReturnType<typeof actionsFor>[number];

export type PointerGesture = { id: number; source: string; x: number; y: number; active: boolean };

export type ExpressionCommands = Pick<MathInteraction, 'action' | 'browse' | 'rename'> &
  Partial<Pick<MathInteraction, 'pin' | 'inspectSubstitution' | 'applySubstitution'>>;

export type ExpressionProps = {
  item: ExpressionItem;
  initialScene: Scene;
  selected: boolean;
  view?: MathSelection | undefined;
  explanations: boolean;
  committedTrace?: VisualItem['committedTrace'];
  commands?: ExpressionCommands;
  onSelect?: (owner: string) => void;
};
