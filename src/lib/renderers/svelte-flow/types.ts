import type { Node } from '@xyflow/svelte';
import type { VisualItem } from '../../workspace/project';

type MathNodeData = { [Field in keyof VisualItem]: VisualItem[Field] } & {
  focused: boolean;
  explanations: boolean;
  presenting: boolean;
  dimensionKey?: string | undefined;
  symbol?: string | undefined;
  bindingName?: string | undefined;
};

export type MathFlowNode = Node<MathNodeData, 'math'>;

export const symbolSelection = Symbol('symbolSelection');

export const minimumZoom = 0.035;
