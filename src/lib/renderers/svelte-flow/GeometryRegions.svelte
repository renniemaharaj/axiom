<script lang="ts">
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import InspectorSelect from '../../components/inspector/InspectorSelect.svelte';
  import type { CompositePart, GeometryEdit, GeometryState } from '../../engine/geometry/state';

  const {
    state,
    playing,
    onEdit,
  }: {
    state: GeometryState;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => void;
  } = $props();

  const squareCoordinates = ['x', 'y', 'width'] as const;
  const rectangleCoordinates = [...squareCoordinates, 'height'] as const;

  function partAt(index: number, part: CompositePart) {
    onEdit({
      kind: 'parts',
      parts: state.parts.map((entry, position) => (position === index ? part : entry)),
    });
  }
</script>

<InspectorSection title="Regions" expanded={false}>
  {#each state.parts as part, index (index)}
    <fieldset class="inspector-fieldset" disabled={playing}>
      <legend>Region {index + 1} · {state.baseUnit}</legend>
      <InspectorRow label="Shape">
        {#snippet children(id)}
          <InspectorSelect>
            <select
              {id}
              value={part.shape}
              onchange={(event) => {
                const shape = event.currentTarget.value;
                if (shape === 'square' || shape === 'rectangle') partAt(index, { ...part, shape });
              }}
            >
              <option value="square">Square</option>
              <option value="rectangle">Rectangle</option>
            </select>
          </InspectorSelect>
        {/snippet}
      </InspectorRow>
      <InspectorRow label="Operation">
        {#snippet children(id)}
          <InspectorSelect>
            <select
              {id}
              value={part.mode}
              onchange={(event) => {
                const mode = event.currentTarget.value;
                if (mode === 'add' || mode === 'subtract') partAt(index, { ...part, mode });
              }}
            >
              <option value="add">Add</option>
              <option value="subtract">Cutout</option>
            </select>
          </InspectorSelect>
        {/snippet}
      </InspectorRow>
      {#each part.shape === 'square' ? squareCoordinates : rectangleCoordinates as coordinate (coordinate)}
        <InspectorRow label={coordinate}>
          {#snippet children(id)}
            <input
              {id}
              class="inspector-control"
              value={part[coordinate]}
              onchange={(event) => partAt(index, { ...part, [coordinate]: event.currentTarget.value })}
            />
          {/snippet}
        </InspectorRow>
      {/each}
      <button
        class="inspector-action"
        type="button"
        onclick={() =>
          onEdit({
            kind: 'parts',
            parts: state.parts.filter((_, position) => position !== index),
          })}>Remove region</button
      >
    </fieldset>
  {/each}
  <button
    class="inspector-action"
    type="button"
    disabled={playing || state.parts.length >= 24}
    onclick={() =>
      onEdit({
        kind: 'parts',
        parts: [
          ...state.parts,
          { shape: 'rectangle', mode: 'add', x: '0', y: '0', width: '2', height: '2' },
        ],
      })}>Add region</button
  >
</InspectorSection>
