import type { Node } from '@xyflow/svelte';
import type { VisualItem } from '../../workspace/project';

export type MathFlowNode = Node<VisualItem & Record<string, unknown> & {
  focused: boolean;
  explanations: boolean;
  presenting: boolean;
  symbol?: string;
  bindingName?: string;
}, 'math'>;

export const symbolSelection = Symbol('symbolSelection');

export const minimumZoom = 0.035;
