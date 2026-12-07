import type { Connection } from '@xyflow/svelte';
import type { Point } from '../../engine/scene/model';
import type { PlaybackFocus } from '../../workspace/timeline';
import type { Link, VisualItem, WorkspaceViewport } from '../../workspace/project';
import type { MathInteraction } from './mathInteraction';

import type { ReferenceInteraction } from './references/interaction';

export interface CanvasCenterRequest {
  x: number;
  y: number;
  request: number;
  preserveZoom?: boolean;
  objects?: VisualItem[];
}

export interface CanvasProps {
  edit?: boolean;
  movable?: boolean;
  navigate?: boolean;
  showTools?: boolean;
  showHelp?: boolean;
  transparent?: boolean;
  responsiveFit?: boolean;
  padding?: number | undefined;
  authoredViewport?: WorkspaceViewport | undefined;
  onViewport?: (viewport: WorkspaceViewport) => void;
  visible?: () => boolean;
  references: ReferenceInteraction;
  visuals: VisualItem[];
  links: Link[];
  focused: string[];
  dimensionSelection?: { id: string; key: string } | undefined;
  symbol?: string | undefined;
  dark: boolean;
  fitRequest: number;
  centerRequest?: CanvasCenterRequest | undefined;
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
