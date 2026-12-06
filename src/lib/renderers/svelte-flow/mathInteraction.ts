import type { Point } from '../../engine/scene/model';
import type { FormulaSide } from '../../workspace/geometry-formula';
import type { GeometryEdit } from '../../engine/geometry/state';
import type { RuleRequest } from '../../engine/transformations/registry';

import type { CrossTileDrop, CrossTilePreview } from '../../workspace/substitution';
export type { CrossTileDrop, CrossTilePreview } from '../../workspace/substitution';

export interface MathInteraction {
  action: (id: string, base: string, line: number, request: RuleRequest) => string | undefined;
  inspectSubstitution: (drop: CrossTileDrop) => CrossTilePreview | undefined;
  applySubstitution: (preview: CrossTilePreview) => string | undefined;
  browse: (id: string, step?: string, branch?: string) => void;
  activate: (id: string, branch: string) => void;
  rename: (id: string, branch: string, name: string) => void;
  pin: (id: string, branch: string, step: string) => void;
  toggleStructure: (id: string) => void;
  geometryEdit: (id: string, edit: GeometryEdit, output?: string) => string | undefined;
  openGeometryFormula: (
    id: string,
    output: string,
    side: FormulaSide,
    trigger: HTMLButtonElement,
  ) => void;
  selectGeometryDimension: (id: string, key: string, trigger: HTMLButtonElement, edit: boolean) => void;
  geometryInspect: (id: string) => void;
  openTriangleRelationship: (id: string) => void;
  resize: (id: string, width: number, height: number, position: Point) => void;
  resizeGeometry: (id: string, scale: number) => void;
}

export const mathInteraction = Symbol('mathInteraction');
