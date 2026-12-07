import type { Connection } from '@xyflow/svelte';
import type { Point } from '../../engine/scene/model';
import type { PlaybackFocus } from '../../workspace/timeline';
import type { Link, VisualItem } from '../../workspace/project';
import type { MathInteraction } from './mathInteraction';

import type { ReferenceInteraction } from './references/interaction';

export interface CanvasProps {
  references: ReferenceInteraction;
  visuals: VisualItem[];
  links: Link[];
  focused: string[];
  dimensionSelection?: { id: string; key: string } | undefined;
  symbol?: string | undefined;
  dark: boolean;
  fitRequest: number;
  centerRequest?: { x: number; y: number; request: number; preserveZoom?: boolean } | undefined;
  playbackFocus?: PlaybackFocus | undefined;
  presenting: string[];
  onGeometryEdit: MathInteraction['geometryEdit'];
  onOpenGeometryFormula: MathInteraction['openGeometryFormula'];
  onGeometryInspect: MathInteraction['geometryInspect'];
  onOpenTriangleRelationship: MathInteraction['openTriangleRelationship'];
  onSelectGeometryDimension: MathInteraction['selectGeometryDimension'];
  onEdit: (id: string) => void;
  onFocus: (ids: string[]) => void;
  onSymbol: (id: string, symbol: string) => void;
  onMove: (nodes: { id: string; position: Point }[]) => void;
  onConnect: (connection: Connection) => void;
  onDelete: (nodes: string[], edges: string[]) => void;
  onMathAction: MathInteraction['action'];
  onInspectSubstitution: MathInteraction['inspectSubstitution'];
  onApplySubstitution: MathInteraction['applySubstitution'];
  onBrowseStep: MathInteraction['browse'];
  onActivateBranch: MathInteraction['activate'];
  onRenameBranch: MathInteraction['rename'];
  onPinState: MathInteraction['pin'];
  explanations: boolean;
  onToggleStructure: MathInteraction['toggleStructure'];
  onResizeMath: MathInteraction['resize'];
  onResizeGeometry: MathInteraction['resizeGeometry'];
}
