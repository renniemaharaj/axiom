import { walk } from '../engine/mathematics/expression';
import { legacyChange } from '../workspace/derivations';
import { halveRectangleDimensions } from '../engine/spatial/spatial';
import { type SpatialItem, type WorkspaceItem } from '../workspace/project';
import { spatialTools } from './studio-tools';
import type { Studio } from './studio.svelte';

export class StudioSpatial {
  constructor(private readonly studio: Studio) {}

  addSpatial = (tool: (typeof spatialTools)[number]): void => {
    const position = this.studio.objects.placement();
    let expression =
      (tool.sample || tool.kind === 'plane') && !this.studio.presentation.selectedVisual?.geometry
        ? this.studio.selection.selectedMath
        : undefined;
    const id = this.studio.document.newId();
    const added: WorkspaceItem[] = [];
    const parameters: Record<string, number> = tool.kind === 'rectangle' ? { b: 8, h: 6 } : {};

    if (tool.sample && (!expression || tool.kind === 'algebra-area')) {
      expression = this.studio.objects.makeExpression(
        tool.sample,
        position,
        tool.kind === 'graph' ? 'Function' : 'Expression',
      );
      added.push(expression);
    }

    const item: SpatialItem = {
      id,
      name: tool.name,
      kind: 'spatial',
      position: expression && added.length ? { ...position, y: position.y + 182 } : position,
      spec: {
        kind: tool.kind,
        parameters,
        expressionId: expression?.id,
        followWrittenDenominator: ['fraction-bar', 'fraction-circle'].includes(tool.kind)
          ? false
          : undefined,
      },
    };
    const links = expression
      ? [
          ...this.studio.document.project.links,
          { id: this.studio.document.newId(), source: expression.id, target: id, binding: true },
        ]
      : this.studio.document.project.links;
    this.studio.document.commit({
      ...this.studio.document.project,
      items: [...this.studio.document.project.items, ...added, item],
      links,
    });
    this.studio.selection.setFocus([id]);
    this.studio.layout.centerRequest = {
      x: item.position.x + 155,
      y: position.y + 155,
      request: Date.now(),
    };
    this.studio.layout.showShapes = false;
    this.studio.layout.revealInspector();
  };

  halveRectangle = (item: SpatialItem): void => {
    const bound = this.studio.selection.expressionItems.find(
      (expression) => expression.id === item.spec.expressionId,
    );
    const expression = bound?.expressions[0];
    if (!bound || !expression) return;

    try {
      const change = halveRectangleDimensions(item.spec.parameters, expression);
      this.studio.derivations.commitStep(bound, bound.derivation?.head ?? 'original', [
        {
          line: 0,
          change: legacyChange(change, 'halve-dimensions', true),
        },
      ]);
    } catch (error) {
      this.studio.document.notify(
        error instanceof Error ? error.message : 'Unable to scale this rectangle.',
        'error',
      );
    }
  };

  updateParameter = (item: SpatialItem, key: string, value: number | undefined): void => {
    if (value !== undefined && (!Number.isFinite(value) || Math.abs(value) > 1e6)) {
      this.studio.document.notify('Enter a finite value between −1,000,000 and 1,000,000.', 'error');
      return;
    }
    if (key === 'parts' && value !== undefined && (!Number.isInteger(value) || value < 1)) {
      this.studio.document.notify(
        'Enter a positive whole number of parts, or clear the field to use the denominator.',
        'error',
      );
      return;
    }
    if (value !== undefined && ['b', 'h', 'a', 'radius'].includes(key) && value <= 0) {
      this.studio.document.notify('This parameter must be positive.', 'error');
      return;
    }

    const parameters = { ...item.spec.parameters };
    if (value === undefined) delete parameters[key];
    else parameters[key] = value;

    const updated = { ...item, spec: { ...item.spec, parameters } };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((current) =>
        current.id === item.id ? updated : current,
      ),
    });
    this.studio.document.notice = '';
  };

  followWrittenDenominator = (item: SpatialItem, follow: boolean): void => {
    const spec = { ...item.spec, followWrittenDenominator: follow };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((current) =>
        current.id === item.id ? { ...item, spec } : current,
      ),
    });
  };

  parameterFields = (item: SpatialItem): { key: string; name: string; fallback?: number }[] => {
    const { kind } = item.spec;
    if (kind === 'rectangle')
      return [
        { key: 'b', name: 'Base (b)', fallback: 8 },
        { key: 'h', name: 'Height (h)', fallback: 6 },
      ];
    if (kind === 'square') return [{ key: 'b', name: 'Side (b)', fallback: 8 }];
    if (kind === 'circle') return [{ key: 'radius', name: 'Radius', fallback: 4 }];
    if (kind.startsWith('fraction')) return [{ key: 'parts', name: 'Parts override' }];
    if (kind === 'algebra-area')
      return [
        { key: 'a', name: 'a', fallback: 3 },
        { key: 'b', name: 'b', fallback: 2 },
      ];

    if (kind === 'graph' || kind === 'plane') {
      const fields = [
        { key: 'xMin', name: 'x min', fallback: -2 },
        { key: 'xMax', name: 'x max', fallback: 6 },
        { key: 'yMin', name: 'y min' },
        { key: 'yMax', name: 'y max' },
      ];
      if (item.spec.expressionId) {
        fields.unshift({ key: 'marker', name: 'Sample x', fallback: 2 });
        const source = this.studio.selection.expressionItems.find(
          (value) => value.id === item.spec.expressionId,
        );
        const expression = source?.expressions[0];
        if (expression) {
          const variables = new Set(
            walk(expression).flatMap((part) =>
              part.kind === 'symbol' && !['x', 'y', 'π', 'e'].includes(part.value) ? [part.value] : [],
            ),
          );
          for (const variable of variables) fields.push({ key: variable, name: variable });
        }
      }
      return fields;
    }

    return [];
  };
}
