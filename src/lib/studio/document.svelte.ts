import { randomUuid } from '../browser-uuid';
import { deserialize, openLocal, saveLocal } from '../stores/storage';
import { demoProject, type Project, type WorkspaceItem } from '../workspace/project';
import type { Studio } from './studio.svelte';

export class StudioDocument {
  initial = (): { project: Project; loaded: boolean; error: string } => {
    try {
      const saved = openLocal();
      if (saved) return { project: saved, loaded: true, error: '' };
    } catch {
      return {
        project: demoProject(),
        loaded: false,
        error: 'The saved workspace could not be opened.',
      };
    }
    return { project: demoProject(), loaded: false, error: '' };
  };
  startup: { project: Project; loaded: boolean; error: string };
  firstItem: WorkspaceItem | undefined;
  project: Project;
  undoStack = $state.raw<Project[]>([]);
  redoStack = $state.raw<Project[]>([]);
  notice: string;
  savedStatus: string;
  saveFailed = $state(false);
  statusKind = $state<'neutral' | 'error' | 'valid' | 'invalid' | 'unverified'>('neutral');

  constructor(private readonly studio: Studio) {
    this.startup = studio.embed
      ? { project: studio.embed.workspace, loaded: true, error: '' }
      : this.initial();
    this.firstItem = this.startup.project.items[0];
    this.project = $state.raw(this.startup.project);
    this.notice = $state(this.startup.error);
    this.savedStatus = $state(
      studio.embed ? 'Embedded workspace' : this.startup.loaded ? 'Saved locally' : 'Local workspace',
    );
  }

  newId = (): string => {
    return randomUuid();
  };

  canvasSnapshot = (): Project => {
    const {
      referenceCanvases: _tabs,
      activeReferenceCanvas: _active,
      mainSelection: _selection,
      ...project
    } = this.project;
    return {
      ...project,
      viewport: this.studio.layout.viewport ?? this.project.viewport,
      views: { ...this.studio.selection.selections },
      previewTime: this.studio.playback.previewing ? this.studio.playback.time : undefined,
    };
  };

  workspaceSnapshot = (): Project => this.studio.canvases.snapshot(this.canvasSnapshot());

  persist = (snapshot = this.studio.canvases.snapshot(this.project)): boolean => {
    if (this.studio.embed) return false;
    try {
      saveLocal(snapshot);
      this.saveFailed = false;
      this.savedStatus = 'Saved locally';
      return true;
    } catch {
      this.saveFailed = true;
      this.savedStatus = 'Local save failed';
      this.notify('Browser storage is unavailable. Export this workspace to keep a copy.', 'error');
      return false;
    }
  };

  saveWorkspace = (): void => {
    if (!this.persist(this.workspaceSnapshot())) return;

    const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' }).format(new Date());
    this.savedStatus = 'Saved locally at ' + time;
  };

  notify = (message: string, kind: typeof this.statusKind = 'neutral'): void => {
    this.notice = message;
    this.statusKind = kind;
  };

  commit = (
    next: Project,
    { goToEnd = false, preservePlayback = false, movement = false } = {},
  ): void => {
    if (next === this.project || !(movement ? this.studio.canMove : this.studio.canEdit)) return;
    if (!preservePlayback) {
      this.studio.playback.stop();
      this.studio.playback.commitAnimation = undefined;
    }
    this.undoStack = [...this.undoStack.slice(-79), this.project];
    this.redoStack = [];
    const remembered = Object.fromEntries(
      Object.entries(this.studio.selection.views).filter(([id]) =>
        next.items.some((item) => item.id === id),
      ),
    );
    this.project = {
      ...next,
      views: Object.keys(remembered).length ? remembered : undefined,
      previewTime: undefined,
    };
    const end = this.studio.playback.duration;
    if (goToEnd || this.studio.playback.time > end) this.studio.playback.time = end;
    this.studio.selection.selection = this.studio.selection.selection.filter((id) =>
      next.items.some((item) => item.id === id),
    );
    this.persist();
  };

  undo = (): void => {
    const previous = this.undoStack.at(-1);
    if (!previous) return;
    this.redoStack = [...this.redoStack, this.project];
    this.undoStack = this.undoStack.slice(0, -1);
    this.project = previous;
    this.studio.selection.selection = this.studio.selection.selection.filter((id) =>
      this.project.items.some((item) => item.id === id),
    );
    this.studio.selection.symbol = undefined;
    this.studio.playback.stop();
    this.studio.playback.commitAnimation = undefined;
    this.studio.selection.views = this.project.views ?? {};
    this.studio.editing.invalidDrafts = new Map<string, string>();
    this.studio.playback.time = this.studio.playback.duration;
    this.persist();
    this.notify('Change undone.');
  };

  redo = (): void => {
    const next = this.redoStack.at(-1);
    if (!next) return;
    this.undoStack = [...this.undoStack, this.project];
    this.redoStack = this.redoStack.slice(0, -1);
    this.project = next;
    this.studio.selection.selection = this.studio.selection.selection.filter((id) =>
      this.project.items.some((item) => item.id === id),
    );
    this.studio.selection.symbol = undefined;
    this.studio.playback.stop();
    this.studio.playback.commitAnimation = undefined;
    this.studio.selection.views = this.project.views ?? {};
    this.studio.editing.invalidDrafts = new Map<string, string>();
    this.studio.playback.time = this.studio.playback.duration;
    this.persist();
    this.notify('Change restored.');
  };

  exportFile = (): void => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(this.workspaceSnapshot(), null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.studio.canvases.name.replace(/[^\w -]/g, '_') || 'workspace'}.axiom.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  openProject = (next: Project): void => {
    this.studio.canvases.replace(next);
    this.studio.references.clearSessions();
    this.studio.geometry.dimensionTarget = undefined;
    this.studio.formulas.formulaTarget = undefined;
    this.studio.selection.views = next.views ?? {};
    this.studio.editing.invalidDrafts = new Map<string, string>();
    this.studio.layout.viewport = next.viewport;
    this.studio.layout.viewportTarget = next.viewport;
    this.commit(next, { goToEnd: true });
    const first = next.items[0];
    this.studio.selection.setFocus(
      next.mainSelection?.filter((id) => next.items.some((item) => item.id === id)) ??
        (first ? [first.id] : []),
    );
    if (next.previewTime !== undefined) {
      this.studio.playback.seek(next.previewTime);
      this.persist(this.workspaceSnapshot());
    }
    this.studio.layout.fitRequest++;
    this.studio.canvases.restore(next);
  };

  importFile = async (event: Event): Promise<void> => {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) return;

    try {
      if (file.size > 5_000_000) throw new Error('This workspace exceeds 5 MB.');
      this.openProject(deserialize(await file.text()));
      this.notify('Workspace opened.');
    } catch (error) {
      this.notify(
        error instanceof Error ? error.message : 'The workspace could not be opened.',
        'error',
      );
    } finally {
      input.value = '';
    }
  };
}
