import { BookOpen, FunctionSquare, Square } from 'lucide-svelte';
import { parse } from '../engine/mathematics/expression';
import { manualQuantity } from '../engine/mathematics/evaluation';
import { connectWorkspace, removeWorkspaceObjects, setSpatialBinding } from '../workspace/connections';
import { type ExpressionItem, type SpatialItem, type WorkspaceItem } from '../workspace/project';
import type { Point } from '../engine/scene/model';
import type { Studio } from './studio.svelte';
import { spatialTools } from './studio-tools';

export class StudioObjects {
  constructor(private readonly studio: Studio) {}

  resizeMath = (id: string, width: number, height: number, position: Point): void => {
    const item = this.studio.document.project.items.find((candidate) => candidate.id === id);
    if (!item || !Number.isFinite(width) || !Number.isFinite(height)) return;
    const dimensions = {
      width: Math.max(170, Math.min(1600, Math.round(width))),
      height: Math.max(125, Math.min(1200, Math.round(height))),
    };
    if (
      item.dimensions?.width === dimensions.width &&
      item.dimensions.height === dimensions.height &&
      item.position.x === position.x &&
      item.position.y === position.y
    )
      return;
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((current) =>
          current.id === id ? { ...item, dimensions, position } : current,
        ),
      },
      { preservePlayback: true, movement: true },
    );
  };

  resizeGeometry = (id: string, scale: number): void => {
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((item) =>
          item.id === id && item.kind === 'expression' ? { ...item, geometryScale: scale } : item,
        ),
      },
      { preservePlayback: true, movement: true },
    );
  };

  toggleStructure = (id: string): void => {
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((item) =>
          item.id === id && item.kind === 'expression'
            ? { ...item, structureExpanded: !item.structureExpanded }
            : item,
        ),
      },
      { preservePlayback: true },
    );
  };

  assignVariable = (id: string, name: string, input: HTMLInputElement): void => {
    const item = this.studio.selection.expressionItems.find((candidate) => candidate.id === id);
    if (!item) return;
    const text = input.value.trim();
    const previous = item.manualBindings?.[name];
    if (text === (previous ?? '')) return;

    try {
      if (text && !manualQuantity(text)) throw new Error('Enter a finite numerical value.');
      const manualBindings = { ...item.manualBindings };
      if (text) manualBindings[name] = text;
      else delete manualBindings[name];
      this.studio.document.commit({
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((current) =>
          current.id === id ? { ...item, manualBindings } : current,
        ),
      });
      this.studio.document.notice = '';
    } catch (error) {
      input.value = previous ?? '';
      this.studio.document.notify(
        error instanceof Error ? error.message : 'Enter a finite numerical value.',
        'error',
      );
    }
  };

  placement = (): Point => {
    if (!this.studio.document.project.items.length) return { x: 0, y: 0 };
    const row = Math.max(...this.studio.document.project.items.map((item) => item.position.y));
    const right = Math.max(...this.studio.document.project.items.map((item) => item.position.x));
    return { x: right + 395, y: Math.min(row, 191) };
  };

  makeExpression = (source: string, position: Point, name = 'Expression'): ExpressionItem => {
    const id = this.studio.document.newId();
    return { id, name, kind: 'expression', position, expressions: [parse(source, id)] };
  };

  renameItem = (value: string): void => {
    if (
      !this.studio.selection.selected ||
      !value.trim() ||
      value.trim() === this.studio.selection.selected.name
    )
      return;
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((item) =>
        item.id === this.studio.selection.selected?.id ? { ...item, name: value.trim() } : item,
      ),
    });
  };

  setBinding = (item: SpatialItem, expressionId: string): void => {
    this.studio.document.commit(
      setSpatialBinding(this.studio.document.project, item, expressionId, this.studio.document.newId),
    );
  };

  moveNodes = (nodes: { id: string; position: Point }[]): void => {
    const positions = new Map(nodes.map((node) => [node.id, node.position]));
    const deltas = new Map<string, Point>();
    let changed = false;

    for (const item of this.studio.document.project.items) {
      const newPosition = positions.get(item.id);
      if (
        item.group &&
        newPosition &&
        !deltas.has(item.group) &&
        (item.position.x !== newPosition.x || item.position.y !== newPosition.y)
      ) {
        deltas.set(item.group, {
          x: newPosition.x - item.position.x,
          y: newPosition.y - item.position.y,
        });
      }
    }

    const items = this.studio.document.project.items.map((item) => {
      const group = item.group ? deltas.get(item.group) : undefined;
      const position = group
        ? { x: item.position.x + group.x, y: item.position.y + group.y }
        : positions.get(item.id);
      if (!position || (position.x === item.position.x && position.y === item.position.y)) return item;
      changed = true;
      return { ...item, position };
    });

    if (changed)
      this.studio.document.commit(
        { ...this.studio.document.project, items },
        { preservePlayback: true, movement: true },
      );
  };

  groupObjects = (): void => {
    if (!this.studio.canMove || this.studio.selection.selection.length < 2) return;
    const group = this.studio.document.newId();
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((item) =>
        this.studio.selection.selection.includes(item.id) ? { ...item, group } : item,
      ),
    });
    this.studio.document.notify('Selected objects will move together.');
  };

  ungroupObjects = (): void => {
    const groups = new Set(
      this.studio.document.project.items
        .filter((item) => this.studio.selection.selection.includes(item.id))
        .map((item) => item.group)
        .filter(Boolean),
    );
    if (groups.size)
      this.studio.document.commit({
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((item) =>
          groups.has(item.group) ? { ...item, group: undefined } : item,
        ),
      });
  };

  alignObjects = (): void => {
    if (!this.studio.canMove) return;
    const items = this.studio.document.project.items.filter((item) =>
      this.studio.selection.selection.includes(item.id),
    );
    if (items.length < 2) return;
    const x = Math.min(...items.map((item) => item.position.x));
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((item) =>
        this.studio.selection.selection.includes(item.id)
          ? { ...item, position: { ...item.position, x } }
          : item,
      ),
    });
  };

  removeObjects = (ids: string[], edges: string[] = []): void => {
    const next = removeWorkspaceObjects(this.studio.document.project, ids, edges);
    this.studio.selection.views = Object.fromEntries(
      Object.entries(this.studio.selection.views).filter(([id]) => !ids.includes(id)),
    );
    if (ids.length)
      this.studio.editing.invalidDrafts = new Map(
        [...this.studio.editing.invalidDrafts].filter(([id]) => !ids.includes(id)),
      );
    this.studio.document.commit(next);
  };

  connect = (connection: Parameters<typeof connectWorkspace>[1]): void => {
    this.studio.document.commit(
      connectWorkspace(this.studio.document.project, connection, this.studio.document.newId),
    );
  };

  itemIcon = (item: WorkspaceItem): typeof FunctionSquare => {
    if (item.kind === 'expression') return FunctionSquare;
    if (item.kind === 'reference') return BookOpen;
    return spatialTools.find((tool) => tool.kind === item.spec.kind)?.icon ?? Square;
  };
}
