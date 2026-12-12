<script lang="ts">
  import StatusMessage from '../../components/ui/StatusMessage.svelte';
  import TriangleRelationshipChoice from './TriangleRelationshipChoice.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import {
    relationshipNames,
    triangleAngles,
    triangleClasses,
    triangleClassLabels,
    triangleSides,
    type TriangleSettings,
  } from '../../engine/geometry/triangle-model';
  import {
    triangleSolutionLabel,
    triangleStatusLabels,
    type TriangleProjection,
  } from '../../engine/geometry/triangle-projection';
  import type { GeometryEdit } from '../../engine/geometry/state';

  const {
    triangle,
    playing,
    onEdit,
    onOpen,
  }: {
    triangle: TriangleProjection;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => void;
    onOpen: () => void;
  } = $props();

  const settings = $derived(triangle.settings);
  function change(settings: Partial<TriangleSettings>, label: string) {
    onEdit({ kind: 'triangle', settings, label });
  }
  function selectAngle(key: 'rightAngle' | 'apex' | 'reference', value: string, label: string) {
    const angle = triangleAngles.find((entry) => entry === value);
    if (angle) change({ [key]: angle }, label);
  }
</script>

{#snippet choice(
  label: string,
  value: string,
  options: [string, string][],
  update: (value: string) => void,
)}
  <InspectorRow {label}>
    {#snippet children(id)}
      <SelectFrame>
        <select {id} {value} disabled={playing} onchange={(event) => update(event.currentTarget.value)}>
          {#each options as [key, name] (key)}
            <option value={key}>{name}</option>
          {/each}
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
{/snippet}

<InspectorSection title="Triangle constraints" expanded>
  <StatusMessage class="input-hint" inline message={triangleStatusLabels[triangle.status]} />
  {@render choice(
    'Classification',
    settings.classification,
    triangleClasses.map((key) => [key, triangleClassLabels[key]]),
    (value) =>
      change(
        { classification: triangleClasses.find((key) => key === value) ?? 'general' },
        'Change triangle classification',
      ),
  )}
  {#if triangle.inferred.length}
    <p class="input-hint">
      Inferred {triangle.inferred.map((key) => triangleClassLabels[key]).join(', ')}
    </p>
  {/if}
  {@render choice(
    'Selected base',
    settings.base,
    triangleSides.map((side) => [side, 'Side ' + side]),
    (value) =>
      change(
        { base: triangleSides.find((key) => key === value) ?? settings.base },
        'Select triangle base',
      ),
  )}
  {#if settings.classification === 'right'}
    {@render choice(
      'Right angle',
      settings.rightAngle,
      triangleAngles.map((angle) => [angle, 'Angle ' + angle]),
      (value) => selectAngle('rightAngle', value, 'Set right angle'),
    )}
  {:else if settings.classification === 'isosceles'}
    {@render choice(
      'Apex angle',
      settings.apex,
      triangleAngles.map((angle) => [angle, 'Angle ' + angle]),
      (value) => selectAngle('apex', value, 'Set isosceles apex'),
    )}
  {/if}
  {@render choice(
    'Reference angle',
    settings.reference,
    triangleAngles.map((angle) => [angle, 'Angle ' + angle]),
    (value) => selectAngle('reference', value, 'Select reference angle'),
  )}
  {#if triangle.alternatives.length}
    {@render choice(
      'Triangle solution',
      String(triangle.selectedSolution ?? ''),
      [
        ['', 'Choose a solution'],
        ...triangle.alternatives.map((solution, index): [string, string] => [
          String(index),
          triangleSolutionLabel(solution),
        ]),
      ],
      (value) =>
        change({ solution: value === '' ? undefined : Number(value) }, 'Select triangle solution'),
    )}
  {/if}
  {@render choice(
    'Area formula',
    settings.areaFormula ?? '',
    [
      ['', 'Automatic'],
      ...triangle.areaFormulas.map(({ key, status }): [string, string] => [
        key,
        relationshipNames[key] + (status === 'valid' ? '' : ' (' + status + ')'),
      ]),
    ],
    (value) =>
      change(
        { areaFormula: triangle.areaFormulas.find(({ key }) => key === value)?.key },
        'Select area formula',
      ),
  )}
  <TriangleRelationshipChoice
    {settings}
    {playing}
    {onOpen}
    onClear={() => onEdit({ kind: 'triangle-clear' })}
    onChange={change}
  />
</InspectorSection>
