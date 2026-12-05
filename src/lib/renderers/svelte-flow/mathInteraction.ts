import type { MathematicalChange, RuleRequest } from '../../engine/transformations/registry';

export interface CrossTileDrop {
  tile: string;
  step: string;
  element: string;
  targetTile: string;
  targetStep: string;
  targetElement: string;
}

export interface CrossTilePreview {
  drop: CrossTileDrop;
  change: MathematicalChange;
}

export interface MathInteraction {
  action: (id: string, base: string, line: number, request: RuleRequest) => string | undefined;
  inspectSubstitution: (drop: CrossTileDrop) => CrossTilePreview | undefined;
  applySubstitution: (preview: CrossTilePreview) => string | undefined;
  browse: (id: string, step?: string) => void;
  activate: (id: string, step: string) => void;
  author: (id: string, step: string) => void;
  resize: (id: string, width: number, height: number) => void;
}

export const mathInteraction = Symbol('mathInteraction');
