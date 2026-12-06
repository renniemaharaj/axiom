<script lang="ts">
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import { isAngleUnit, type AngleUnit } from '../engine/mathematics/trigonometry';

  const {
    mode,
    disabled,
    onChange,
  }: { mode: AngleUnit; disabled: boolean; onChange: (mode: AngleUnit) => void } = $props();
</script>

<InspectorSection>
  <InspectorRow label="Angle mode">
    {#snippet children(id)}
      <SelectFrame>
        <select
          {id}
          value={mode}
          {disabled}
          onchange={(event) => {
            const value = event.currentTarget.value;
            if (isAngleUnit(value)) onChange(value);
          }}
        >
          <option value="rad">Radians</option>
          <option value="deg">Degrees</option>
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
</InspectorSection>
