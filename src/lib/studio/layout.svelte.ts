import { tick } from 'svelte';
import type { CanvasCenterRequest } from '../renderers/svelte-flow/canvas-props';
import { loadPaneSizes, savePaneSizes, type Pane, type PaneSizes } from '../resize/panes';
import { expressionCharacter } from '../workspace/keyboard';
import type { WorkspaceViewport } from '../workspace/project';
import type { Studio } from './studio.svelte';

export class StudioLayout {
  dark: boolean;
  get compact(): boolean {
    return matchMedia('(max-width: 590px)').matches;
  }
  leftOpen: boolean;
  rightOpen: boolean;
  timelineClosed = $state(false);
  paneSizes: PaneSizes;
  viewport: WorkspaceViewport | undefined;
  viewportTarget: WorkspaceViewport | undefined;
  panePreview = $state<PaneSizes>({});
  canvasElement = $state<HTMLDivElement>();
  presentationElement = $state<HTMLDivElement>();
  workspacePane = $state<HTMLElement>();
  inspectorPane = $state<HTMLElement>();
  timelinePane = $state<HTMLDivElement>();
  referencesOpen = $state(true);
  referenceSearchRequest = $state(0);

  referenceSearchTopic = $state<string>();

  focusReferenceSearch = (topic?: string): void => {
    this.referenceSearchTopic = topic;
    this.leftOpen = true;
    this.referencesOpen = true;
    this.referenceSearchRequest++;
  };
  editPanel = $state<'inspector' | 'formula'>();
  fitRequest = $state(0);
  centerRequest = $state<CanvasCenterRequest>();

  constructor(private readonly studio: Studio) {
    const settings = studio.embed?.settings;
    const theme = settings?.presentation.theme;
    this.dark = $state(
      settings
        ? theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
        : localStorage.getItem('axiom.theme') === 'dark',
    );
    this.paneSizes = $state(settings ? {} : loadPaneSizes());
    this.leftOpen = $state(settings ? settings.interface.left : !this.compact);
    this.rightOpen = $state(settings ? settings.interface.right : !this.compact);
    this.viewportTarget = $state(
      settings?.presentation.viewport === 'fit' ? undefined : studio.document.project.viewport,
    );
  }

  focusActiveTab = async (): Promise<void> => {
    await tick();
    const tab = document.getElementById('canvas-tab-' + (this.studio.canvases.active || 'main'));
    if (tab) {
      tab.focus();
      tab.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    } else {
      this.presentationElement?.focus({ preventScroll: true });
    }
  };

  revealInspector = (): void => {
    if (this.studio.embed && !this.studio.embed.settings.interface.right) this.editPanel = 'inspector';
    else this.rightOpen = true;
  };

  revealFormula = (): void => {
    if (this.studio.embed && !this.studio.embed.settings.interface.left) this.editPanel = 'formula';
    else this.leftOpen = true;
  };

  paneSize = (pane: Pane): string | undefined => {
    const size = this.panePreview[pane] ?? this.paneSizes[pane];
    return size === undefined ? undefined : size + 'px';
  };

  finishPaneResize = (pane: Pane, size?: number): void => {
    delete this.panePreview[pane];
    if (size === undefined) return;
    this.paneSizes[pane] = size;
    if (!this.studio.embed) savePaneSizes(this.paneSizes);
  };

  toggleTheme = (): void => {
    this.dark = !this.dark;
    if (!this.studio.embed) localStorage.setItem('axiom.theme', this.dark ? 'dark' : 'light');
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
      if (!this.studio.embed) this.studio.document.saveWorkspace();
      return;
    }

    if (!this.studio.embed && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.focusReferenceSearch();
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
      this.studio.canEdit &&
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

    if (
      event.code === 'Space' &&
      !this.studio.canvases.documentReference &&
      (!this.studio.embed || this.studio.embed.settings.interface.transport) &&
      !modified &&
      !target?.closest('button, [role="button"]')
    ) {
      event.preventDefault();
      this.studio.playback.play(1);
    }
  };
}
