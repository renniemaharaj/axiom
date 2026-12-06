<script lang="ts">
  import { evaluateValue } from '../../engine/mathematics/evaluation';
  import { parse } from '../../engine/mathematics/expression';
  import { findUnit, units, unitFor } from '../../engine/measurement/units';
  import {
    defaultGeometryOutputs,
    geometryVisible,
    geometryVisibility,
    type GeometryPresentation,
    type GeometryVisibilityKey,
  } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryEdit, CompositePart } from '../../engine/geometry/state';

  const {
    geometry,
    settings,
    playing,
    onEdit,
    onSettings,
  }: {
    geometry: GeometryProjection;
    settings?: GeometryPresentation | undefined;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => string | undefined;
    onSettings: (settings: GeometryPresentation) => void;
  } = $props();

  let scale = $state('');
  let angle = $state('90');
  let x = $state('0');
  let y = $state('0');
  let error = $state('');
  const shown = $derived(settings?.outputs ?? defaultGeometryOutputs(geometry));
  const visibility = Object.entries(geometryVisibility).filter(
    (entry): entry is [GeometryVisibilityKey, string] => Object.hasOwn(geometryVisibility, entry[0]),
  );
  const fields = $derived(geometry.definition.fields);
  const measurements = $derived([
    ...geometry.outputs.map(({ definition }) => definition),
    ...fields.map((field) => ({
      ...field,
      symbol: geometry.state.symbols?.[field.key] ?? field.key,
    })),
  ]);

  function edit(change: GeometryEdit) {
    error = onEdit(change) ?? '';
  }

  function showOutput(key: string, visible: boolean) {
    const outputs = visible ? [...shown, key] : shown.filter((entry) => entry !== key);
    onSettings({ ...settings, outputs });
  }

  function show(key: GeometryVisibilityKey, visible: boolean) {
    onSettings({ ...settings, visibility: { ...settings?.visibility, [key]: visible } });
  }

  function baseUnit(written: string) {
    const unit = findUnit(written);
    if (unit?.dimension === 1 && unit.base) edit({ kind: 'base-unit', unit: unit.base });
  }

  function measurementUnit(key: string, written: string, dimension: boolean) {
    const unit = findUnit(written);
    if (!unit) return;
    if (dimension) edit({ kind: 'unit', key, unit: unit.id });
    else edit({ kind: 'output-unit', key, unit: unit.id });
  }

  function precision(written: string) {
    const precision = written ? Number(written) : undefined;
    onSettings({ ...settings, precision });
  }

  function format(written: string) {
    if (written === 'exact' || written === 'decimal' || written === 'scientific') {
      onSettings({ ...settings, format: written });
    }
  }

  function value(written: string): number {
    const result = evaluateValue(parse(written));
    if (result.state !== 'resolved') throw new Error('Enter a numerical magnitude.');
    return result.value;
  }

  function transform(kind: 'translate' | 'rotate' | 'reflect') {
    const pose = { ...geometry.state.pose };
    try {
      if (kind === 'translate') {
        pose.x += value(x);
        pose.y += value(y);
      } else if (kind === 'rotate') {
        pose.angle += value(angle);
      } else {
        pose.reflected = !pose.reflected;
      }
      edit({
        kind: 'pose',
        pose,
        label: { translate: 'Translate shape', rotate: 'Rotate shape', reflect: 'Reflect shape' }[kind],
      });
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Enter numerical transformation values.';
    }
  }

  function partAt(index: number, part: CompositePart) {
    edit({
      kind: 'parts',
      parts: geometry.state.parts.map((entry, position) => (position === index ? part : entry)),
    });
  }
</script>

<div class="geometry-inspector">
  <details open>
    <summary>Outputs</summary>
    {#each measurements as measurement (measurement.key)}
      <label class="check">
        <input
          type="checkbox"
          checked={shown.includes(measurement.key)}
          aria-label={'Show ' + measurement.label + ' output'}
          onchange={(event) => showOutput(measurement.key, event.currentTarget.checked)}
        />
        {measurement.label} ({measurement.symbol})
      </label>
    {/each}
  </details>

  <details open>
    <summary>Measurements</summary>
    <label
      >Default unit
      <select
        aria-label="Default measurement unit"
        value={geometry.state.baseUnit}
        disabled={playing}
        onchange={(event) => baseUnit(event.currentTarget.value)}
      >
        {#each units.filter((unit) => unit.dimension === 1) as unit (unit.id)}
          <option value={unit.id}>{unit.label}</option>
        {/each}
      </select>
    </label>
    <label
      >Precision
      <select
        aria-label="Measurement precision"
        value={settings?.precision ?? ''}
        onchange={(event) => precision(event.currentTarget.value)}
      >
        <option value="">Automatic</option>
        {#each [2, 3, 4, 6, 8, 10, 12, 15] as digits (digits)}
          <option value={digits}>{digits} significant digits</option>
        {/each}
      </select>
    </label>
    <label
      >Format
      <select
        aria-label="Measurement formatting"
        value={settings?.format ?? 'exact'}
        onchange={(event) => format(event.currentTarget.value)}
      >
        <option value="exact">Exact when available</option>
        <option value="decimal">Decimal</option>
        <option value="scientific">Scientific</option>
      </select>
    </label>
    <details class="subsection">
      <summary>Unit overrides</summary>
      {#each measurements.filter((entry) => entry.dimension > 0) as measurement (measurement.key)}
        {@const dimension = fields.some((field) => field.key === measurement.key)}
        <label
          >{measurement.label}
          <select
            aria-label={measurement.label + ' unit'}
            value={dimension
              ? geometry.state.dimensions[measurement.key]?.unit
              : (geometry.state.outputUnits[measurement.key] ??
                unitFor(geometry.state.baseUnit, measurement.dimension))}
            disabled={playing}
            onchange={(event) => measurementUnit(measurement.key, event.currentTarget.value, dimension)}
          >
            {#each units.filter((unit) => unit.dimension === measurement.dimension) as unit (unit.id)}
              <option value={unit.id}>{unit.label}</option>
            {/each}
          </select>
        </label>
      {/each}
    </details>
    {#if fields.length}
      <details class="subsection">
        <summary>Dimension symbols</summary>
        {#each fields as field (field.key)}
          <label
            >{field.label}
            <input
              aria-label={field.label + ' symbol'}
              value={geometry.state.symbols?.[field.key] ?? field.key}
              disabled={playing}
              onchange={(event) =>
                edit({ kind: 'rename-dimension', key: field.key, name: event.currentTarget.value })}
            />
          </label>
        {/each}
      </details>
    {/if}
  </details>

  {#if geometry.variables.length}
    <details open>
      <summary>Variables</summary>
      {#each geometry.variables as name (name)}
        <label
          >{name}
          <input
            aria-label={'Assign ' + name}
            value={geometry.state.assignments[name] ?? ''}
            disabled={playing}
            placeholder="Unassigned"
            onchange={(event) => edit({ kind: 'assignment', name, text: event.currentTarget.value })}
          />
        </label>
      {/each}
    </details>
  {/if}

  <details open>
    <summary>Visualization</summary>
    {#each visibility as [key, label] (key)}
      <label class="check">
        <input
          type="checkbox"
          role="switch"
          checked={geometryVisible(settings, key)}
          onchange={(event) => show(key, event.currentTarget.checked)}
        />
        {label}
      </label>
    {/each}
  </details>

  <details>
    <summary>Transformations</summary>
    <div class="controls">
      <input aria-label="Scale factor" placeholder="Scale factor" bind:value={scale} />
      <button
        type="button"
        disabled={playing || !scale.trim()}
        onclick={() => edit({ kind: 'scale', factor: scale })}>Scale</button
      >
    </div>
    <div class="controls">
      <input aria-label="Rotation angle in degrees" bind:value={angle} />
      <button type="button" disabled={playing} onclick={() => transform('rotate')}>Rotate</button>
      <button type="button" disabled={playing} onclick={() => transform('reflect')}>Reflect</button>
    </div>
    <div class="controls">
      <input aria-label="Translation x" bind:value={x} />
      <input aria-label="Translation y" bind:value={y} />
      <button type="button" disabled={playing} onclick={() => transform('translate')}>Translate</button>
    </div>
    {#each geometry.definition.derivations ?? [] as illustration (illustration)}
      <button type="button" disabled={playing} onclick={() => edit({ kind: 'derive', illustration })}>
        {illustration === 'faces'
          ? 'Show faces'
          : illustration === 'layers'
            ? 'Show volume layers'
            : illustration === 'decompose'
              ? 'Decompose regions'
              : 'Derive area'}
      </button>
    {/each}
  </details>

  {#if geometry.state.shape === 'composite'}
    <details>
      <summary>Regions</summary>
      {#each geometry.state.parts as part, index (index)}
        <fieldset disabled={playing}>
          <legend>Region {index + 1} · {geometry.state.baseUnit}</legend>
          <label
            >Shape
            <select
              value={part.shape}
              onchange={(event) => {
                const shape = event.currentTarget.value;
                if (shape === 'square' || shape === 'rectangle') partAt(index, { ...part, shape });
              }}
            >
              <option value="square">Square</option>
              <option value="rectangle">Rectangle</option>
            </select>
          </label>
          <label
            >Operation
            <select
              value={part.mode}
              onchange={(event) => {
                const mode = event.currentTarget.value;
                if (mode === 'add' || mode === 'subtract') partAt(index, { ...part, mode });
              }}
            >
              <option value="add">Add</option>
              <option value="subtract">Cutout</option>
            </select>
          </label>
          {#each part.shape === 'square' ? ['x', 'y', 'width'] : ['x', 'y', 'width', 'height'] as coordinate}
            {#if coordinate === 'x' || coordinate === 'y' || coordinate === 'width' || coordinate === 'height'}
              <label
                >{coordinate}
                <input
                  value={part[coordinate]}
                  onchange={(event) =>
                    partAt(index, { ...part, [coordinate]: event.currentTarget.value })}
                />
              </label>
            {/if}
          {/each}
          <button
            type="button"
            onclick={() =>
              edit({
                kind: 'parts',
                parts: geometry.state.parts.filter((_, position) => position !== index),
              })}>Remove region</button
          >
        </fieldset>
      {/each}
      <button
        type="button"
        disabled={playing || geometry.state.parts.length >= 24}
        onclick={() =>
          edit({
            kind: 'parts',
            parts: [
              ...geometry.state.parts,
              { shape: 'rectangle', mode: 'add', x: '0', y: '0', width: '2', height: '2' },
            ],
          })}>Add region</button
      >
    </details>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</div>

<style>
  details {
    border-top: 1px solid var(--border);
    padding: 9px 12px;
  }

  details.subsection {
    border: 0;
    padding: 4px 0 0;
  }

  summary {
    cursor: pointer;
    font-size: var(--pane-text-size);
    font-weight: var(--pane-heading-weight);
    margin-bottom: 5px;
  }

  label,
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 3px 0;
  }

  label.check {
    justify-content: flex-start;
    cursor: pointer;
  }

  input[type='checkbox'] {
    accent-color: var(--accent);
  }

  input[role='switch'] {
    appearance: none;
    order: 1;
    margin-left: auto;
    width: 26px;
    height: 15px;
    border-radius: 999px;
    background: var(--border-strong);
    position: relative;
    cursor: pointer;
  }

  input[role='switch']::after {
    content: '';
    position: absolute;
    left: 2px;
    top: 2px;
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: var(--panel);
  }

  input[role='switch']:checked {
    background: var(--accent);
  }

  input[role='switch']:checked::after {
    left: 13px;
  }

  input:not([type='checkbox']),
  select,
  button {
    min-width: 0;
    padding: 3px 6px;
    border: 1px solid var(--border-strong);
    border-radius: 6px;
    color: var(--ink);
    background: var(--panel);
  }

  input:not([type='checkbox']) {
    width: 90px;
  }

  button {
    cursor: pointer;
  }

  fieldset {
    margin-bottom: 7px;
    border: 1px solid var(--border);
    padding: 4px 6px;
  }

  p {
    font-size: var(--pane-detail-size);
    padding: 0 12px;
    color: var(--scene-negative);
  }
</style>
