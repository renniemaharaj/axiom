<script lang="ts">
  import InspectorChoice from '../../components/inspector/InspectorChoice.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import { annotationLevels, type GeometryPresentation } from '../../engine/geometry/presentation';

  const {
    settings,
    onSettings,
  }: {
    settings?: GeometryPresentation | undefined;
    onSettings: (settings: GeometryPresentation) => void;
  } = $props();
</script>

<InspectorRow label="Annotation detail">
  {#snippet children(id)}
    <SelectFrame>
      <select
        {id}
        value={settings?.annotationLevel ?? 'relationships'}
        onchange={(event) => {
          const level = event.currentTarget.value;
          if (level === 'symbols' || level === 'values' || level === 'relationships') {
            onSettings({ ...settings, annotationLevel: level });
          }
        }}
      >
        {#each Object.entries(annotationLevels) as [value, label] (value)}<option {value}>{label}</option
          >{/each}
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<InspectorRow label="Angle display">
  {#snippet children(id)}
    <SelectFrame>
      <select
        {id}
        value={settings?.angleUnit ?? 'deg'}
        onchange={(event) =>
          onSettings({ ...settings, angleUnit: event.currentTarget.value === 'rad' ? 'rad' : 'deg' })}
      >
        <option value="deg">Degrees</option>
        <option value="rad">Radians</option>
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<InspectorChoice
  label="Show all parameter connectors"
  switchControl
  checked={!!settings?.showAllInputs}
  onChange={(checked: boolean) => onSettings({ ...settings, showAllInputs: checked })}
/>
