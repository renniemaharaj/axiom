import { SvelteMap } from 'svelte/reactivity';
import type { Project, ReferenceCanvas } from '../workspace/project';
import type { ReferencePresentation } from '../workspace/references/model';
import { standaloneDocument } from '../workspace/references/presentation';
import { referenceById } from '../workspace/references/registry';
import type { Studio } from './studio.svelte';

export const mainCanvas = '';

export class StudioCanvases {
  active = $state(mainCanvas);
  entries = $state.raw<ReferenceCanvas[]>([]);
  private parked = new SvelteMap<string, ReturnType<StudioCanvases['capture']>>();

  constructor(private readonly studio: Studio) {
    this.entries = studio.document.project.referenceCanvases ?? [];
  }

  private activeEntry = $derived(this.entries.find((entry) => entry.reference === this.active));
  eligibleDocument = $derived.by(
    () =>
      this.activeEntry &&
      standaloneDocument(this.studio.document.project, referenceById(this.activeEntry.reference)),
  );
  documentReference = $derived(
    this.activeEntry?.presentation !== 'canvas' ? this.eligibleDocument : undefined,
  );

  private rememberScroll(): void {
    const item = this.documentReference;
    const panel = this.studio.layout.presentationElement;
    if (item && panel) this.studio.references.explore(item.id).scrollTop = panel.scrollTop;
  }

  setPresentation = (presentation: ReferencePresentation): void => {
    if (!this.studio.canEdit || !this.eligibleDocument) return;
    const { document, layout, playback, selection } = this.studio;
    this.rememberScroll();
    playback.stop();
    selection.setFocus([this.eligibleDocument.id]);
    layout.viewportTarget = layout.viewport;
    layout.centerRequest = undefined;
    layout.fitRequest++;
    this.entries = this.entries.map((entry) =>
      entry.reference === this.active ? { ...entry, presentation } : entry,
    );
    if (presentation === 'document' && layout.compact) {
      layout.leftOpen = false;
      layout.rightOpen = false;
    }
    document.persist(document.workspaceSnapshot());
    void layout.focusActiveTab();
  };

  private capture() {
    const { document, layout, selection, playback, geometry, formulas, editing } = this.studio;
    return {
      project: document.canvasSnapshot(),
      undo: document.undoStack,
      redo: document.redoStack,
      selection: [...selection.selection],
      symbol: selection.symbol,
      time: playback.time,
      participants: playback.participants,
      playbackSettings: {
        mode: playback.mode,
        scope: playback.scope,
        speed: playback.speed,
        easing: playback.easing,
        stepDuration: playback.stepDuration,
        explanations: playback.explanations,
        restartOnSettingsChange: playback.restartOnSettingsChange,
      },
      dimension: geometry.dimensionTarget,
      formula: formulas.formulaTarget,
      drafts: editing.invalidDrafts,
      rightOpen: layout.rightOpen,
      timelineClosed: layout.timelineClosed,
    };
  }

  get name(): string {
    return this.active
      ? (this.parked.get(mainCanvas)?.project.name ?? 'Untitled workspace')
      : this.studio.document.project.name;
  }

  snapshot = (canvas: Project): Project => {
    const {
      referenceCanvases: _tabs,
      activeReferenceCanvas: _active,
      mainSelection: _selected,
      ...cleanCanvas
    } = canvas;
    const {
      referenceCanvases: _rootTabs,
      activeReferenceCanvas: _rootActive,
      mainSelection: _rootSelection,
      ...root
    } = this.active ? (this.parked.get(mainCanvas)?.project ?? canvas) : canvas;
    const referenceCanvases = this.entries.map((entry) => {
      if (entry.reference === this.active) {
        return { ...entry, project: cleanCanvas, selection: [...this.studio.selection.selection] };
      }
      const saved = this.parked.get(entry.reference);
      return saved ? { ...entry, project: saved.project, selection: saved.selection } : entry;
    });
    return referenceCanvases.length
      ? {
          ...root,
          referenceCanvases,
          activeReferenceCanvas: this.active || undefined,
          mainSelection: this.active
            ? this.parked.get(mainCanvas)?.selection
            : [...this.studio.selection.selection],
        }
      : root;
  };

  switchTo = (reference: string): void => {
    if (this.active === reference) return;
    const entry = this.entries.find((entry) => entry.reference === reference);
    const saved = this.parked.get(reference);
    const project = saved?.project ?? entry?.project;
    if (!project) return;

    this.rememberScroll();
    this.parked.set(this.active, this.capture());
    const { document, selection, layout, playback, geometry, formulas, editing } = this.studio;
    playback.stop();
    playback.commitAnimation = undefined;
    this.active = reference;
    document.project = project;
    document.undoStack = saved?.undo ?? [];
    document.redoStack = saved?.redo ?? [];
    selection.views = project.views ?? {};
    selection.selection = (saved?.selection ?? entry?.selection ?? []).filter((id) =>
      project.items.some((item) => item.id === id),
    );
    if (this.documentReference) selection.selection = [this.documentReference.id];
    selection.symbol = saved?.symbol;
    geometry.dimensionTarget = saved?.dimension;
    formulas.formulaTarget = saved?.formula;
    editing.invalidDrafts = saved?.drafts ?? new Map<string, string>();
    playback.participants = saved?.participants ?? {};
    if (saved) Object.assign(playback, saved.playbackSettings);
    playback.time = Math.min(saved?.time ?? playback.duration, playback.duration);
    if (project.previewTime !== undefined) playback.seek(project.previewTime);
    layout.viewport = project.viewport;
    layout.viewportTarget = project.viewport;
    layout.centerRequest = undefined;
    layout.fitRequest++;
    if (saved) {
      layout.rightOpen = saved.rightOpen;
      layout.timelineClosed = saved.timelineClosed;
    } else if (this.documentReference && layout.compact) {
      layout.rightOpen = false;
    }
    document.notify('');
  };

  restore = (project: Project): void => {
    if (!this.studio.embed && project.activeReferenceCanvas)
      this.switchTo(project.activeReferenceCanvas);
  };

  locate = (reference: string): string | undefined => {
    const contains = (project: Project | undefined) =>
      project?.items.some((item) => item.kind === 'reference' && item.reference === reference);
    if (this.active && contains(this.parked.get(mainCanvas)?.project)) return mainCanvas;
    return this.entries.find(
      (entry) =>
        entry.reference !== this.active &&
        (entry.reference === reference ||
          contains(this.parked.get(entry.reference)?.project ?? entry.project)),
    )?.reference;
  };

  rename = (name: string): void => {
    const { document } = this.studio;
    if (!name || name === this.name) return;
    if (!this.active) {
      document.commit({ ...document.project, name });
      return;
    }
    const saved = this.parked.get(mainCanvas);
    if (!saved) return;
    this.parked.set(mainCanvas, {
      ...saved,
      project: { ...saved.project, name },
      undo: [...saved.undo.slice(-79), saved.project],
      redo: [],
    });
    document.persist();
  };

  open = (entry: ReferenceCanvas): void => {
    this.entries = [...this.entries, entry];
    this.switchTo(entry.reference);
    this.studio.document.persist();
  };

  close = (reference: string): void => {
    if (this.active === reference) this.switchTo(mainCanvas);
    this.entries = this.entries.filter((entry) => entry.reference !== reference);
    this.parked.delete(reference);
    this.studio.references.clearSessions(reference);
    this.studio.document.persist();
  };

  closeAll = (): void => {
    if (!this.entries.length) return;
    if (this.active) this.switchTo(mainCanvas);
    for (const entry of this.entries) this.studio.references.clearSessions(entry.reference);
    this.entries = [];
    this.parked.clear();
    this.studio.document.persist();
  };

  replace = (project: Project): void => {
    if (this.active) this.switchTo(mainCanvas);
    this.entries = project.referenceCanvases ?? [];
    this.parked.clear();
  };
}
