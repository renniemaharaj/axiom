import type { GeometryPresentation } from '../engine/geometry/presentation';
import { type ShapeId } from '../engine/geometry/definitions';
import type { GeometryEdit } from '../engine/geometry/state';
import { geometryItem, recordGeometry } from '../workspace/geometry';
import { tick } from 'svelte';
import type { Studio } from './studio.svelte';

export class StudioGeometry {
  dimensionTarget = $state.raw<{ id: string; key: string; trigger: HTMLButtonElement }>();
  dimensionInput = $state<HTMLTextAreaElement>();
  dimensionDraft = $state('');
  dimensionError = $state('');
  dimensionPanel = $derived.by(() => {
    const target = this.dimensionTarget;
    const geometry = this.studio.presentation.selectedVisual?.geometry;
    if (
      !target ||
      !geometry ||
      this.studio.selection.selection.length !== 1 ||
      this.studio.selection.selected?.id !== target.id ||
      this.studio.presentation.selectedVisual?.timeline ||
      geometry.linked.has(target.key)
    )
      return;
    const field = geometry.definition.fields.find((entry) => entry.key === target.key);
    const entry = geometry.state.dimensions[target.key];
    if (!field || !entry) return;
    const suffix =
      entry.text &&
      entry.unit !== '1' &&
      (geometry.state.automaticUnits || entry.unit !== geometry.state.baseUnit)
        ? ' ' + entry.unit
        : '';
    const reading = geometry.dimensions.get(target.key);
    return { field, source: entry.text + suffix, reading };
  });
  dimensionSource = $derived.by(() => this.dimensionPanel?.source ?? '');
  dimensionIdentity = $derived.by(
    () => this.dimensionTarget && this.dimensionTarget.id + ':' + this.dimensionTarget.key,
  );

  constructor(private readonly studio: Studio) {}

  connect(): void {
    $effect(() => {
      if (this.dimensionTarget && !this.dimensionPanel) this.dimensionTarget = undefined;
    });

    $effect(() => {
      this.dimensionIdentity;
      this.studio.selection.selectedStep?.id;
      this.dimensionDraft = this.dimensionSource;
      this.dimensionError = '';
    });
  }

  addGeometry = (shape: ShapeId): void => {
    const item = geometryItem(shape, this.studio.document.newId(), this.studio.objects.placement());
    this.studio.document.commit({
      ...this.studio.document.project,
      items: [...this.studio.document.project.items, item],
    });
    this.studio.selection.setFocus([item.id]);
    this.studio.layout.centerRequest = {
      x: item.position.x + (shape === 'triangle' ? 370 : 175),
      y: item.position.y + (shape === 'triangle' ? 220 : 150),
      request: Date.now(),
    };
    this.studio.layout.showGeometry = false;
  };

  applyGeometry = (id: string, edit: GeometryEdit, output?: string): string | undefined => {
    const item = this.studio.selection.expressionItems.find((entry) => entry.id === id);
    if (!item?.derivation) return;
    const view = this.studio.selection.selections[id];
    try {
      this.studio.derivations.commitDomainStep(
        item,
        recordGeometry(
          item,
          view?.step ?? item.derivation.head,
          edit,
          this.studio.document.newId(),
          view?.branch,
          output,
          this.studio.presentation.visuals.find((entry) => entry.item.id === id)?.geometry,
        ),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Cannot change geometry.';
      this.studio.document.notify(message, 'error');
      return message;
    }
    return undefined;
  };

  selectGeometryDimension = (
    id: string,
    key: string,
    trigger: HTMLButtonElement,
    edit: boolean,
  ): void => {
    if (this.studio.selection.selection.length !== 1 || this.studio.selection.selection[0] !== id)
      this.studio.selection.setFocus([id]);
    this.studio.formulas.formulaTarget = undefined;
    this.studio.layout.revealInspector();
    const target = { id, key, trigger };
    this.dimensionTarget = target;
    if (edit) {
      void this.focusDimensionEditor();
    } else {
      void tick().then(() => {
        if (this.dimensionTarget === target) this.dimensionInput?.scrollIntoView({ block: 'nearest' });
      });
    }
  };

  focusDimensionEditor = async (firstKey?: string): Promise<void> => {
    const target = this.dimensionTarget;
    this.studio.layout.revealInspector();
    await tick();
    if (!this.dimensionInput || !this.dimensionPanel || this.dimensionTarget !== target) return;

    this.dimensionInput.focus();
    if (firstKey === undefined) {
      const end = this.dimensionInput.value.length;
      this.dimensionInput.setSelectionRange(end, end);
      return;
    }

    this.dimensionDraft = firstKey;
    this.dimensionError = '';
    await tick();
    this.dimensionInput?.setSelectionRange(firstKey.length, firstKey.length);
  };

  commitDimensionEdit = (): void => {
    if (!this.dimensionTarget || !this.dimensionPanel || this.dimensionDraft === this.dimensionSource)
      return;
    this.dimensionError =
      this.applyGeometry(this.dimensionTarget.id, {
        kind: 'dimension-source',
        key: this.dimensionTarget.key,
        text: this.dimensionDraft,
      }) ?? '';
    if (!this.dimensionError) this.dimensionDraft = this.dimensionSource;
  };

  resetDimension = (): void => {
    const target = this.dimensionTarget;
    if (!target) return;
    this.dimensionError =
      this.applyGeometry(target.id, { kind: 'dimension-source', key: target.key, text: '' }) ?? '';
    if (!this.dimensionError) this.dimensionInput?.focus();
  };

  cancelDimensionEdit = (): void => {
    this.dimensionDraft = this.dimensionSource;
    this.dimensionError = '';
    this.dimensionTarget?.trigger.focus();
  };

  inspectGeometry = (id: string): void => {
    this.studio.selection.setFocus([id]);
    this.studio.layout.revealInspector();
  };

  updateGeometryView = (id: string, settings: GeometryPresentation): void => {
    this.studio.document.commit(
      {
        ...this.studio.document.project,
        items: this.studio.document.project.items.map((item) =>
          item.id === id && item.kind === 'expression' ? { ...item, geometryView: settings } : item,
        ),
      },
      { preservePlayback: true },
    );
  };
}
