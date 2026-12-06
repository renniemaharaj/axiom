import { loadPaneSizes, savePaneSizes, type Pane, type PaneSizes } from '../resize/panes';
import { expressionCharacter } from '../workspace/keyboard';
import type { Studio } from './studio.svelte';

export class StudioLayout {
  dark = $state(localStorage.getItem('axiom.theme') === 'dark');
  compact = window.matchMedia('(max-width: 590px)').matches;
  leftOpen: boolean;
  rightOpen: boolean;
  timelineClosed = $state(false);
  paneSizes = $state(loadPaneSizes());
  panePreview = $state<PaneSizes>({});
  workspacePane = $state<HTMLElement>();
  inspectorPane = $state<HTMLElement>();
  timelinePane = $state<HTMLDivElement>();
  showShapes = $state(false);
  showGeometry = $state(false);
  fitRequest = $state(0);
  centerRequest = $state<{ x: number; y: number; request: number; preserveZoom?: boolean }>();

  constructor(private readonly studio: Studio) {
    this.leftOpen = $state(!this.compact);
    this.rightOpen = $state(!this.compact);
  }

  paneSize = (pane: Pane): string | undefined => {
    const size = this.panePreview[pane] ?? this.paneSizes[pane];
    return size === undefined ? undefined : size + 'px';
  };

  finishPaneResize = (pane: Pane, size?: number): void => {
    delete this.panePreview[pane];
    if (size === undefined) return;
    this.paneSizes[pane] = size;
    savePaneSizes(this.paneSizes);
  };

  toggleTheme = (): void => {
    this.dark = !this.dark;
    localStorage.setItem('axiom.theme', this.dark ? 'dark' : 'light');
  };

  shortcut = (event: KeyboardEvent): void => {
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      event.target instanceof Node &&
      this.studio.formulas.formulaSidebar?.contains(event.target)
    ) {
      event.preventDefault();
      this.studio.formulas.closeGeometryFormula();
      return;
    }
    const modified = event.metaKey || event.ctrlKey;
    if (modified && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.studio.document.persist();
      return;
    }

    const target = event.target instanceof Element ? event.target : undefined;
    if (
      target?.closest('input, textarea, select, [contenteditable]') ||
      event.defaultPrevented ||
      event.isComposing
    )
      return;
    if (modified && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.studio.document.redo();
      else this.studio.document.undo();
      return;
    }

    if (
      !modified &&
      !event.altKey &&
      this.studio.selection.selection.length === 1 &&
      this.studio.selection.selectedMath
    ) {
      const character = expressionCharacter(event.key, event.code);
      if (event.key === 'F2' || character !== undefined) {
        if (this.studio.presentation.selectedVisual?.geometry) {
          const owner = target?.closest('.svelte-flow__node')?.getAttribute('data-id');
          if (
            this.studio.geometry.dimensionPanel &&
            owner === this.studio.geometry.dimensionTarget?.id
          ) {
            event.preventDefault();
            void this.studio.geometry.focusDimensionEditor(character);
            return;
          }
        } else {
          event.preventDefault();
          void this.studio.editing.editExpression(this.studio.selection.selectedMath.id, character);
          return;
        }
      }
    }

    if (event.code === 'Space' && !modified && !target?.closest('button, [role="button"]')) {
      event.preventDefault();
      this.studio.playback.play(1);
    }
    if (event.key === 'Escape') {
      this.showShapes = false;
    }
  };
}
