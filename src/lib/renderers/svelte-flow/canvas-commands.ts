import type { CanvasProps } from './canvas-props';
import type { MathInteraction } from './mathInteraction';

export function canvasCommands(
  props: () => CanvasProps,
  canEdit: () => boolean,
  canMove: () => boolean,
): MathInteraction {
  return {
    action: (...args) => {
      return canEdit() ? props().onMathAction(...args) : undefined;
    },
    inspectSubstitution: (...args) => props().onInspectSubstitution(...args),
    applySubstitution: (...args) => {
      return canEdit() ? props().onApplySubstitution(...args) : undefined;
    },
    browse: (...args) => props().onBrowseStep(...args),
    activate: (...args) => props().onActivateBranch(...args),
    rename: (...args) => {
      if (canEdit()) props().onRenameBranch(...args);
    },
    pin: (...args) => {
      if (canEdit()) props().onPinState(...args);
    },
    toggleStructure: (...args) => {
      if (canEdit()) props().onToggleStructure(...args);
    },
    geometryEdit: (...args) => {
      return canEdit() ? props().onGeometryEdit(...args) : undefined;
    },
    openGeometryFormula: (...args) => {
      if (canEdit()) props().onOpenGeometryFormula(...args);
    },
    geometryInspect: (...args) => props().onGeometryInspect(...args),
    openTriangleRelationship: (...args) => {
      if (canEdit()) props().onOpenTriangleRelationship(...args);
    },
    selectGeometryDimension: (...args) => {
      if (canEdit()) props().onSelectGeometryDimension(...args);
    },
    resize: (...args) => {
      if (canMove()) props().onResizeMath(...args);
    },
    resizeGeometry: (...args) => {
      if (canMove()) props().onResizeGeometry(...args);
    },
  };
}
