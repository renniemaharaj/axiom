<script lang="ts">
  import Input from '../../components/ui/Input.svelte';
  import type { InputChange } from '../../components/ui/callbacks';
  import Button from '../../components/ui/Button.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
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
          <SelectFrame>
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
          </SelectFrame>
        {/snippet}
      </InspectorRow>
      <InspectorRow label="Operation">
        {#snippet children(id)}
          <SelectFrame>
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
          </SelectFrame>
        {/snippet}
      </InspectorRow>
      {#each part.shape === 'square' ? squareCoordinates : rectangleCoordinates as coordinate (coordinate)}
        <InspectorRow label={coordinate}>
          {#snippet children(id)}
            <Input
              {id}
              value={part[coordinate]}
              onchange={(event: InputChange) =>
                partAt(index, { ...part, [coordinate]: event.currentTarget.value })}
            />
          {/snippet}
        </InspectorRow>
      {/each}
      <Button
        tone="field"
        onclick={() =>
          onEdit({
            kind: 'parts',
            parts: state.parts.filter((_, position) => position !== index),
          })}>Remove region</Button
      >
    </fieldset>
  {/each}
  <Button
    tone="field"
    disabled={playing || state.parts.length >= 24}
    onclick={() =>
      onEdit({
        kind: 'parts',
        parts: [
          ...state.parts,
          { shape: 'rectangle', mode: 'add', x: '0', y: '0', width: '2', height: '2' },
        ],
      })}>Add region</Button
  >
</InspectorSection>
