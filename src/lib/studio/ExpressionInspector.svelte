<script lang="ts">
  import type { InputChange } from '../components/ui/callbacks';
  import ExpressionNotationHelp from '../renderers/svelte-flow/learning/ExpressionNotationHelp.svelte';
  import Input from '../components/ui/Input.svelte';
  import ExpressionAngleMode from './ExpressionAngleMode.svelte';
  import { walk } from '../engine/mathematics/expression';
  import { isTrig, type AngleUnit } from '../engine/mathematics/trigonometry';
  import { findUnit, units } from '../engine/measurement/units';
  import { X } from 'lucide-svelte';
  import InspectorExpressionSource from '../components/inspector/InspectorExpressionSource.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { type ExpressionItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  import { offsetAxes } from './studio-tools';
  import VariableBindings from './VariableBindings.svelte';
  import TransformControls from './TransformControls.svelte';
  const { selected }: { selected: ExpressionItem } = $props();
  const studio = getStudio();
  const symbol = $derived(studio.selection.symbol);
  const previewing = $derived(studio.playback.previewing);
  const time = $derived(studio.playback.time);
  const dirty = $derived(studio.editing.dirty);
  const duration = $derived(studio.playback.duration);
  const selectedStep = $derived(studio.selection.selectedStep);
  const selectedGlyph = $derived(studio.selection.selectedGlyph);
  const selectedNode = $derived(
    studio.selection.selectedExpressions?.flatMap(walk).find((node) => node.id === symbol),
  );
  const convertExpressionUnit = studio.formulas.convertExpressionUnit;
  const applyDraft = studio.editing.applyDraft;
  const offsetSymbol = studio.editing.offsetSymbol;
  const cancelExpressionEdit = studio.editing.cancelExpressionEdit;
  const result = studio.presentation.result;
</script>

{#if selectedStep?.unit && selectedStep.unit !== '1'}
  <InspectorSection>
    <InspectorRow label="Measurement unit">
      {#snippet children(id)}
        <SelectFrame>
          <select
            {id}
            value={selectedStep.unit}
            onchange={(event) => convertExpressionUnit(event.currentTarget.value)}
          >
            {#each units.filter((unit) => unit.dimension === findUnit(selectedStep?.unit ?? '1')?.dimension) as unit (unit.id)}
              <option value={unit.id}>{unit.label}</option>
            {/each}
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
  </InspectorSection>
{/if}
<InspectorSection>
  <InspectorExpressionSource
    id="expression-source"
    label={previewing && time < duration ? 'Final expression' : 'Expression'}
    hint="Enter applies edits. Shift+Enter adds a line."
    rows={2}
    bind:element={studio.editing.sourceInput}
    bind:value={studio.editing.draft}
    applyLabel={dirty ? 'Apply expression' : undefined}
    onInput={() => (studio.editing.dirty = true)}
    onCommit={applyDraft}
    onCancel={cancelExpressionEdit}
  />
  {#if selectedGlyph}
    <div class="symbol-detail">
      <span>Selected symbol</span>
      <strong
        >{selectedGlyph.kind === 'text'
          ? selectedGlyph.text
          : (selectedGlyph.label ?? 'Operator')}</strong
      >
      <IconButton
        icon={X}
        label="Clear symbol selection"
        onclick={() => (studio.selection.symbol = undefined)}
        size={13}
      />
    </div>
    <ExpressionNotationHelp node={selectedNode} openReference={studio.references.openFromContext} />
    <div class="fields-grid symbol-position">
      {#each offsetAxes as axis}
        {@const offset = symbol ? selected.offsets?.[symbol]?.[axis] : undefined}
        <InspectorRow label={axis.toUpperCase() + ' offset'} stacked>
          {#snippet children(id)}
            <Input
              {id}
              type="number"
              step="1"
              min="-200"
              max="200"
              value={offset ?? 0}
              onchange={(event: InputChange) => {
                if (selected?.kind === 'expression')
                  offsetSymbol(selected, axis, event.currentTarget.valueAsNumber);
              }}
            />
          {/snippet}
        </InspectorRow>
      {/each}
    </div>
  {/if}
  {#if result(selected)}
    <div class="computed-result">
      <span>Value</span><strong>{result(selected)}</strong>
    </div>
  {/if}
</InspectorSection>
{#if (selectedStep?.expressions ?? selected.expressions).some( (expression) => walk(expression).some((node) => node.kind === 'operation' && (isTrig(node.op) || node.op === 'angle')) )}
  <ExpressionAngleMode
    mode={selectedStep?.angleMode ?? 'rad'}
    disabled={previewing}
    onChange={(mode: AngleUnit) => studio.formulas.setAngleMode(selected, mode)}
  />
{/if}
<VariableBindings />
<TransformControls {selected} />
