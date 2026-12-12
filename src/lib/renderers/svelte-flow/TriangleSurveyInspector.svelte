<script lang="ts">
  import StatusMessage from '../../components/ui/StatusMessage.svelte';
  import InspectorChoice from '../../components/inspector/InspectorChoice.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import Input from '../../components/ui/Input.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import {
    surveyModes,
    triangleAngles,
    type TriangleSurveySettings,
  } from '../../engine/geometry/triangle-model';
  import TriangleConstraintNotes from './TriangleConstraintNotes.svelte';
  import type { InputChange } from '../../components/ui/callbacks';
  import { triangleVertex } from '../../engine/geometry/triangle-rules';
  import type { TriangleProjection } from '../../engine/geometry/triangle-projection';

  const {
    triangle,
    playing,
    onEdit,
  }: {
    triangle: TriangleProjection;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => string | undefined;
  } = $props();

  const survey = $derived(triangle.settings.survey);
  const view = $derived(triangle.survey);
  const observers = $derived(
    survey?.mode === 'bearing'
      ? triangleAngles
      : triangleVertex(triangle.settings.base).peers.map(({ angle }) => angle),
  );
  let error = $state('');

  function save(next?: TriangleSurveySettings) {
    error =
      onEdit({ kind: 'triangle', settings: { survey: next }, label: 'Change triangle direction' }) ?? '';
  }

  function change(changes: Partial<TriangleSurveySettings>) {
    if (survey) save({ ...survey, ...changes });
  }
</script>

<TriangleConstraintNotes {triangle} />
<InspectorSection title="Direction and distances" expanded={!!survey}>
  <InspectorRow label="Direction mode">
    {#snippet children(id)}
      <SelectFrame>
        <select
          {id}
          value={survey?.mode ?? ''}
          disabled={playing}
          onchange={(event) => {
            const mode = surveyModes.find((mode) => mode === event.currentTarget.value);
            save(
              mode && survey && mode !== 'bearing' && survey.mode !== 'bearing'
                ? { ...survey, mode }
                : mode
                  ? { mode }
                  : undefined,
            );
          }}
        >
          <option value="">Off</option>
          <option value="bearing">Bearings</option>
          <option value="elevation">Elevation</option>
          <option value="depression">Depression</option>
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
  {#if survey && view}
    <InspectorRow label="Observer">
      {#snippet children(id)}
        <SelectFrame>
          <select
            {id}
            value={view.observer}
            disabled={playing}
            onchange={(event) => {
              const observer = observers.find((angle) => angle === event.currentTarget.value);
              if (observer) change({ observer });
            }}
          >
            {#each observers as angle (angle)}<option value={angle}>Vertex {angle}</option>{/each}
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
    {#if survey.mode === 'bearing'}
      <InspectorRow label="Reference ray">
        {#snippet children(id)}
          <SelectFrame>
            <select
              {id}
              value={view.against}
              disabled={playing}
              onchange={(event) => {
                const against = triangleAngles.find((angle) => angle === event.currentTarget.value);
                if (against) change({ against });
              }}
            >
              {#each triangleVertex(view.observer).peers as { angle } (angle)}
                <option value={angle}>{view.observer} to {angle}</option>
              {/each}
            </select>
          </SelectFrame>
        {/snippet}
      </InspectorRow>
      {@render angleInput('Reference bearing', 'bearing', survey.bearing)}
      {@render angleInput('Target bearing', 'observed', survey.observed)}
      <InspectorChoice
        label="Clockwise from the reference ray"
        checked={view.clockwise}
        disabled={playing}
        onChange={(clockwise: boolean) => !playing && change({ clockwise })}
      />
    {:else}
      <p class="input-hint">
        Target {view.target}. Horizontal reference {view.observer} to {view.against}.
      </p>
      {@render angleInput('Measured incline', 'observed', survey.observed)}
      <InspectorChoice
        label={'Vertical foot at ' + view.against}
        checked={!!survey.verticalFoot}
        disabled={playing}
        onChange={(verticalFoot: boolean) => !playing && change({ verticalFoot })}
      />
    {/if}
  {/if}
  <StatusMessage message={error} kind="error" inline assertive />
</InspectorSection>

{#snippet angleInput(label: string, key: 'bearing' | 'observed', value?: string)}
  <InspectorRow {label}>
    {#snippet children(id)}
      <Input
        {id}
        value={value ?? ''}
        disabled={playing}
        placeholder="Optional angle"
        onchange={(event: InputChange) => change({ [key]: event.currentTarget.value })}
      />
    {/snippet}
  </InspectorRow>
{/snippet}
