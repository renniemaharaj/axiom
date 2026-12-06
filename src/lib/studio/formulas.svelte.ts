import { tick } from 'svelte';
import { findUnit, type UnitId } from '../engine/measurement/units';
import { recordMeasurementConversion } from '../workspace/measurement';
import { geometryCalculation } from '../workspace/geometry';
import {
  recordGeometryFormula,
  type FormulaSide,
  type GeometryFormulaAction,
} from '../workspace/geometry-formula';
import type { Studio } from './studio.svelte';

export class StudioFormulas {
  constructor(private readonly studio: Studio) {}

  connect(): void {
    $effect(() => {
      if (
        this.formulaTarget &&
        (!this.studio.layout.leftOpen ||
          this.studio.selection.selection.length !== 1 ||
          this.studio.selection.selection[0] !== this.formulaTarget.id ||
          !this.formulaPanel)
      ) {
        this.formulaTarget = undefined;
      }
    });
  }

  formulaTarget = $state.raw<{
    id: string;
    output: string;
    side: FormulaSide;
    trigger: HTMLButtonElement;
  }>();

  formulaSidebar = $state<HTMLDivElement>();

  formulaPanel = $derived.by(() => {
    const target = this.formulaTarget;
    const geometry = this.studio.presentation.selectedVisual?.geometry;
    if (
      !target ||
      !geometry ||
      this.studio.selection.selected?.id !== target.id ||
      this.studio.presentation.selectedVisual?.timeline
    )
      return;
    const output = geometry.outputs.find((entry) => entry.definition.key === target.output);
    return output ? { target, geometry, output } : undefined;
  });

  openGeometryFormula = (
    id: string,
    output: string,
    side: FormulaSide,
    trigger: HTMLButtonElement,
  ): void => {
    if (
      this.formulaTarget?.id === id &&
      this.formulaTarget.output === output &&
      this.formulaTarget.side === side
    ) {
      this.closeGeometryFormula();
      return;
    }

    if (this.studio.selection.selection.length !== 1 || this.studio.selection.selection[0] !== id)
      this.studio.selection.setFocus([id]);
    this.studio.layout.leftOpen = true;
    this.studio.geometry.dimensionTarget = undefined;
    this.formulaTarget = { id, output, side, trigger };
    void tick().then(() => {
      if (this.formulaTarget?.trigger === trigger)
        this.formulaSidebar?.querySelector<HTMLButtonElement>('button')?.focus();
    });
  };

  closeGeometryFormula = (): void => {
    const trigger = this.formulaTarget?.trigger;
    this.formulaTarget = undefined;
    trigger?.focus();
  };

  applyGeometryFormula = (
    id: string,
    output: string,
    side: FormulaSide,
    action: GeometryFormulaAction,
  ): string | undefined => {
    const item = this.studio.selection.expressionItems.find((entry) => entry.id === id);
    const geometry = this.studio.presentation.visuals.find((entry) => entry.item.id === id)?.geometry;
    if (!item?.derivation || !geometry) return 'Geometry is unavailable.';
    const view = this.studio.selection.selections[id];
    try {
      this.studio.derivations.commitDomainStep(
        item,
        recordGeometryFormula(
          item,
          geometry,
          view?.step ?? item.derivation.head,
          output,
          side,
          action,
          this.studio.document.newId(),
          view?.branch,
        ),
      );
    } catch (error) {
      return error instanceof Error ? error.message : 'The transformation could not be verified.';
    }
    return undefined;
  };

  convertExpressionUnit = (written: string): void => {
    const item = this.studio.selection.selectedMath;
    const unit = findUnit(written);
    if (!item?.derivation || !unit) return;
    const view = this.studio.selection.selections[item.id];
    try {
      this.studio.derivations.commitDomainStep(
        item,
        recordMeasurementConversion(
          item,
          view?.step ?? item.derivation.head,
          this.studio.document.newId(),
          unit.id,
          view?.branch,
        ),
      );
    } catch (error) {
      this.studio.document.notify(
        error instanceof Error ? error.message : 'Cannot convert the measurement.',
        'error',
      );
    }
  };

  openGeometryCalculation = (id: string, key: string, target?: { text: string; unit: UnitId }): void => {
    const geometry = this.studio.presentation.visuals.find((visual) => visual.item.id === id)?.geometry;
    const output = geometry?.outputs.find((entry) => entry.definition.key === key);
    if (!geometry || !output) return;
    try {
      const item = geometryCalculation(
        geometry,
        output,
        this.studio.document.newId(),
        this.studio.objects.placement(),
        target,
      );
      this.studio.document.commit({
        ...this.studio.document.project,
        items: [...this.studio.document.project.items, item],
      });
      this.studio.selection.setFocus([item.id]);
      this.studio.layout.rightOpen = true;
      this.studio.layout.centerRequest = {
        x: item.position.x + 152,
        y: item.position.y + 75,
        request: Date.now(),
      };
    } catch (error) {
      this.studio.document.notify(
        error instanceof Error ? error.message : 'Cannot construct this calculation.',
        'error',
      );
    }
  };
}
