<script lang="ts">
  import { getContext } from 'svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryVisible, type GeometryPresentation } from '../../engine/geometry/presentation';
  import GeometrySurveyFeature from './GeometrySurveyFeature.svelte';
  import GeometryDimension from './GeometryDimension.svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';

  const {
    id,
    key,
    aliases,
    geometry,
    presentation,
    active,
    disabled,
  }: {
    id: string;
    key: string;
    aliases: string[];
    geometry: GeometryProjection;
    presentation: GeometryPresentation;
    active: boolean;
    disabled: boolean;
  } = $props();

  const interaction = getContext<MathInteraction>(mathInteraction);
  const survey = $derived(geometry.triangle?.surveyMeasurements.find((reading) => reading.key === key));
  const field = $derived(geometry.definition.fields.find((field) => field.key === key));
  const showValue = $derived(
    (geometry.triangle
      ? presentation.annotationLevel !== 'symbols'
      : geometryVisible(presentation, 'values')) &&
      (!geometry.triangle ||
        !['K', 'P'].includes(key) ||
        geometry.dimensions.get(key)?.measurementState !== 'derived'),
  );
</script>

{#if survey}
  <GeometrySurveyFeature reading={survey} {presentation} lengthUnit={geometry.measurementBase} />
{:else if field}
  <GeometryDimension
    {field}
    {geometry}
    {aliases}
    {presentation}
    {disabled}
    {showValue}
    {active}
    connected={geometry.linked.has(key)}
    onSelect={(trigger: HTMLButtonElement, edit: boolean) =>
      interaction.selectGeometryDimension(id, key, trigger, edit)}
  />
{/if}
