import type { Point } from '../engine/scene/model';
import type { ReferenceItem, VisualItem } from '../workspace/project';
import type { HelpPreferences, ReferenceOptions } from '../workspace/references/model';
import { referenceById } from '../workspace/references/registry';
import type { Studio } from './studio.svelte';

export class StudioReferences {
  constructor(private readonly studio: Studio) {}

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

  pin = (reference: string, parentId?: string, linked = false, at?: Point): void => {
    const definition = referenceById(reference);
    if (!definition) return;

    const { document, objects, selection, layout } = this.studio;
    const parent = parentId ? this.find(parentId) : undefined;
    const context = { parent, options: parent?.item.help?.options?.[reference] ?? {} };
    const position = at ?? objects.placement();
    const dimensions = { width: definition.standaloneWidth ?? 335, height: 425 };
    const item: ReferenceItem = {
      id: document.newId(),
      kind: 'reference',
      name: definition.title,
      reference,
      parentId: linked ? parent?.item.id : undefined,
      options: definition.independentOptions?.(context) ?? context.options,
      position,
      dimensions,
    };

    document.commit(
      { ...document.project, items: [...document.project.items, item] },
      { preservePlayback: true },
    );
    selection.selection = [item.id];
    selection.symbol = undefined;
    layout.centerRequest = {
      x: position.x + dimensions.width / 2,
      y: position.y + dimensions.height / 2,
      request: performance.now(),
      preserveZoom: true,
    };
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
