import type { LessonWorkpad } from '../renderers/svelte-flow/learning/lesson-workpad.svelte';
import { tick } from 'svelte';
import { updateAssessment, type AssessmentPatch } from '../workspace/learning/assessment';
import type { Point } from '../engine/scene/model';
import { geometryItem, recordGeometry } from '../workspace/geometry';
import type { ReferenceSession } from '../renderers/svelte-flow/references/interaction';
import { placeHelp, type Rect } from '../renderers/svelte-flow/references/help-layout';
import type { ReferenceItem, VisualItem, WorkspaceItem } from '../workspace/project';
import type {
  HelpPreferences,
  LineAction,
  ReferenceDefinition,
  ReferenceOptions,
} from '../workspace/references/model';
import { referenceById } from '../workspace/references/registry';
import type { Studio } from './studio.svelte';

export class StudioReferences {
  constructor(private readonly studio: Studio) {}

  get selectedId(): string {
    const item = this.studio.selection.selected;
    return item?.kind === 'reference' ? item.reference : this.studio.canvases.active;
  }

  private tabSessions = new Map<string, Map<string, ReferenceSession>>();

  private get sessions(): Map<string, ReferenceSession> {
    const tab = this.studio.canvases.active;
    const sessions = this.tabSessions.get(tab) ?? new Map<string, ReferenceSession>();
    this.tabSessions.set(tab, sessions);
    return sessions;
  }

  explore = (id: string): ReferenceSession => {
    const existing = this.sessions.get(id);
    if (existing) return existing;
    const session = $state<ReferenceSession>({ section: 'theory', completed: 0 });
    this.sessions.set(id, session);
    return session;
  };

  openLessonEditor = (owner: string, pad: LessonWorkpad): void => {
    if (!this.studio.canEdit) return;
    this.explore(owner).activePad = pad;
    this.studio.selection.setFocus([owner]);
    this.studio.layout.revealInspector();
  };

  clearSessions = (tab?: string): void => {
    if (tab === undefined) this.tabSessions.clear();
    else this.tabSessions.delete(tab);
  };

  target = $state.raw<{ definition: ReferenceDefinition; ids: string[] }>();

  get lineEvent(): Studio['spatial']['lineEvent'] {
    return this.studio.spatial.lineEvent;
  }
  get lineHint(): Studio['spatial']['lineHint'] {
    return this.studio.spatial.lineHint;
  }

  moveLine = (id: string, action: LineAction, value?: number): void =>
    this.studio.spatial.moveLine(id, action, value);

  setLineMode = (id: string, discrete: boolean): void => {
    const item = this.studio.document.project.items.find((entry) => entry.id === id);
    if (item?.kind === 'spatial') this.studio.spatial.setLineMode(item, discrete);
  };

  highlightLine = (owner: symbol, id?: string, control?: string): void => {
    if (id && control) this.studio.spatial.lineHint = { id, control, owner };
    else if (this.lineHint?.owner === owner) this.studio.spatial.lineHint = undefined;
  };

  open = (reference: string): void => {
    const definition = referenceById(reference);
    if (!definition || !this.studio.canEdit) return;
    const { selection, document, canvases } = this.studio;
    const existing = document.project.items.find(
      (item): item is ReferenceItem => item.kind === 'reference' && item.reference === reference,
    );
    if (existing) {
      this.focus(existing);
      return;
    }
    const parked = canvases.locate(reference);
    if (parked !== undefined) {
      canvases.switchTo(parked);
      const item = document.project.items.find(
        (entry): entry is ReferenceItem => entry.kind === 'reference' && entry.reference === reference,
      );
      if (item) {
        this.focus(item, parked !== reference);
        document.persist();
      } else this.pin(reference);
      return;
    }
    const matches = this.studio.presentation.visuals
      .filter((visual) => definition.applicability?.(visual)?.state === 'applies')
      .map(({ item }) => item.id);
    const selected = matches.filter((id) => selection.selection.includes(id));
    const parent = selected.length === 1 ? selected[0] : matches.length === 1 ? matches[0] : undefined;
    if (parent) {
      this.pin(reference, parent, true, undefined, true);
    } else if (matches.length > 1) {
      this.target = { definition, ids: selected.length ? selected : matches };
    } else {
      this.openStandalone(definition);
    }
  };

  openFromContext = async (reference: string): Promise<void> => {
    const { canvases, selection, layout } = this.studio;
    const before = canvases.active;
    this.open(reference);
    await tick();

    if (canvases.documentReference?.reference === reference) {
      if (layout.compact) layout.leftOpen = false;
      await layout.focusActiveTab();
      return;
    }
    if (canvases.active !== before) {
      await layout.focusActiveTab();
      return;
    }

    const selected = selection.selected;
    if (selected?.kind !== 'reference' || selected.reference !== reference) return;
    layout.canvasElement
      ?.querySelector<HTMLElement>(
        `[data-testid="object-${CSS.escape(selected.id)}"] .reference-content`,
      )
      ?.focus({ preventScroll: true });
  };

  chooseTarget = (reference: string, parentId: string): void => {
    this.target = undefined;
    this.pin(reference, parentId, true, undefined, true);
  };

  close = (id: string): void => {
    const { canvases, document, objects } = this.studio;
    this.sessions.delete(id);
    const item = document.project.items.find((item) => item.id === id);
    if (item?.kind === 'reference' && canvases.active === item.reference) canvases.close(item.reference);
    else objects.removeObjects([id]);
  };

  private openStandalone(definition: ReferenceDefinition): void {
    const { document, canvases } = this.studio;
    const position = { x: 0, y: 32 };
    let example: WorkspaceItem | undefined;
    if (definition.example === 'number-line') {
      example = {
        id: document.newId(),
        kind: 'spatial',
        name: 'Number line',
        position,
        spec: { kind: 'number-line', parameters: { position: 0, discrete: 1 } },
      };
    } else if (definition.example === 'triangle') {
      let triangle = geometryItem('triangle', document.newId(), position);
      const sides = definition.exampleSides ?? [3, 4, 5];
      for (const [index, key] of ['a', 'b', 'c'].entries()) {
        const head = triangle.derivation?.head;
        if (head)
          triangle = recordGeometry(
            triangle,
            head,
            { kind: 'dimension-source', key, text: String(sides[index]) },
            document.newId(),
          );
      }
      example = triangle;
    }

    const item: ReferenceItem = {
      id: document.newId(),
      kind: 'reference',
      name: definition.title,
      reference: definition.id,
      parentId: example?.id,
      options: {},
      position: { x: example ? (definition.example === 'triangle' ? 760 : 435) : 0, y: 0 },
    };
    canvases.open({
      reference: definition.id,
      presentation: definition.standalonePresentation,
      selection: [item.id],
      project: {
        version: 1,
        name: definition.title,
        items: example ? [example, item] : [item],
        links: [],
        clips: [],
      },
    });
    if (!canvases.documentReference || !this.studio.layout.compact) {
      this.studio.layout.revealInspector();
    }
  }

  private dimensions(definition: ReferenceDefinition) {
    return {
      width: definition.standaloneWidth ?? 350,
      height: definition.id === 'number-systems' ? 552 : 455,
    };
  }

  private focus(item: ReferenceItem, center = true) {
    const { selection, layout, canvases } = this.studio;
    selection.selection = [item.id];
    selection.symbol = undefined;
    if (!canvases.documentReference || !layout.compact) layout.revealInspector();
    if (!center || canvases.documentReference) return;
    const parent = item.parentId && this.find(item.parentId);
    const reference = parent && this.find(item.id);
    layout.centerRequest = {
      ...(parent && reference && { objects: [parent, reference] }),
      x: item.position.x + (item.dimensions?.width ?? 350) / 2,
      y: item.position.y + (item.dimensions?.height ?? 455) / 2,
      request: performance.now(),
      preserveZoom: true,
    };
  }

  private placeLinked(parent: VisualItem, dimensions: { width: number; height: number }): Point {
    const { document, layout } = this.studio;
    const boxes = document.project.items.map((item) => {
      const element = layout.canvasElement?.querySelector<HTMLElement>(
        `[data-testid="object-${CSS.escape(item.id)}"]`,
      );
      return {
        ...item.position,
        width: element?.offsetWidth || item.dimensions?.width || 320,
        height: element?.offsetHeight || item.dimensions?.height || 160,
      };
    });
    const owner = boxes[document.project.items.indexOf(parent.item)] ?? {
      ...parent.item.position,
      width: 320,
      height: 160,
    };
    const view = layout.viewport;
    const element = layout.canvasElement;
    const width = (element?.clientWidth ?? 900) / (view?.zoom ?? 1);
    const height = (element?.clientHeight ?? 600) / (view?.zoom ?? 1);
    if (element && view) {
      const canvas = element.getBoundingClientRect();
      for (const card of element.querySelectorAll('.help-card')) {
        const bounds = card.getBoundingClientRect();
        boxes.push({
          x: view.x + (bounds.left - canvas.left - canvas.width / 2) / view.zoom,
          y: view.y + (bounds.top - canvas.top - canvas.height / 2) / view.zoom,
          width: bounds.width / view.zoom,
          height: bounds.height / view.zoom,
        });
      }
    }
    const result = placeHelp(
      [{ key: parent.item.id, owner, ...dimensions, columns: true }],
      boxes,
      new Map<string, Rect>(),
      { x: (view?.x ?? 0) - width / 2, y: (view?.y ?? 0) - height / 2, width, height },
    ).get(parent.item.id);
    return result ? { x: owner.x + result.x, y: owner.y + result.y } : this.studio.objects.placement();
  }

  find = (id: string): VisualItem | undefined =>
    this.studio.presentation.visuals.find((visual) => visual.item.id === id);

  updateHelp = (id: string, patch: Partial<HelpPreferences>): void => {
    const project = this.studio.document.project;
    this.studio.document.commit(
      {
        ...project,
        items: project.items.map((item) =>
          item.id === id ? { ...item, help: { enabled: false, ...item.help, ...patch } } : item,
        ),
      },
      { preservePlayback: true },
    );
  };

  setAssessment = (id: string, patch: AssessmentPatch): void => {
    const { document, canEdit } = this.studio;
    if (!canEdit) return;
    const project = document.project;
    document.commit(
      {
        ...project,
        items: project.items.map((item) =>
          item.kind === 'reference' && item.id === id
            ? { ...item, assessment: updateAssessment(item.assessment ?? {}, patch) }
            : item,
        ),
      },
      { preservePlayback: true },
    );
  };

  setOptions = (id: string, reference: string, patch: ReferenceOptions): void => {
    const project = this.studio.document.project;
    const item = project.items.find((candidate) => candidate.id === id);
    if (!item) return;

    if (item.kind !== 'reference') {
      this.updateHelp(id, {
        options: {
          ...item.help?.options,
          [reference]: { ...item.help?.options?.[reference], ...patch },
        },
      });
      return;
    }

    this.studio.document.commit(
      {
        ...project,
        items: project.items.map((current) =>
          current.id === id ? { ...item, options: { ...item.options, ...patch } } : current,
        ),
      },
      { preservePlayback: true },
    );
  };

  pin = (
    reference: string,
    parentId?: string,
    linked = false,
    at?: Point,
    replaceHelp = false,
  ): void => {
    const definition = referenceById(reference);
    if (!definition) return;

    const { document, objects } = this.studio;
    const parent = parentId ? this.find(parentId) : undefined;
    const context = { parent, options: parent?.item.help?.options?.[reference] ?? {} };
    const dimensions = this.dimensions(definition);
    const position =
      at ?? (linked && parent ? this.placeLinked(parent, dimensions) : objects.placement());
    const preview =
      replaceHelp &&
      parent &&
      layoutHelpCard(this.studio.layout.canvasElement, parent.item.id, reference);
    const item: ReferenceItem = {
      id: document.newId(),
      kind: 'reference',
      name: definition.title,
      reference,
      parentId: linked ? parent?.item.id : undefined,
      options: definition.independentOptions?.(context) ?? context.options,
      position,
    };

    document.commit(
      {
        ...document.project,
        items: [
          ...document.project.items.map((current) =>
            preview && current.id === parentId && current.help
              ? {
                  ...current,
                  help: { ...current.help, selected: { ...current.help.selected, [reference]: false } },
                }
              : current,
          ),
          item,
        ],
      },
      { preservePlayback: true },
    );
    this.focus(item);
  };

  detach = (id: string): void => {
    const { document } = this.studio;
    const item = document.project.items.find((candidate) => candidate.id === id);
    if (item?.kind !== 'reference' || !item.parentId) return;

    const definition = referenceById(item.reference);
    const parent = this.find(item.parentId);
    const context = { parent, options: item.options ?? {} };
    document.commit(
      {
        ...document.project,
        items: document.project.items.map((current) =>
          current.id === id
            ? {
                ...item,
                parentId: undefined,
                options: definition?.independentOptions?.(context) ?? context.options,
              }
            : current,
        ),
      },
      { preservePlayback: true },
    );
  };
}

function layoutHelpCard(
  canvas: HTMLElement | undefined,
  parent: string,
  reference: string,
): Element | null | undefined {
  return canvas?.querySelector(
    `[data-help-owner="${CSS.escape(parent)}"][data-reference="${CSS.escape(reference)}"]`,
  );
}
