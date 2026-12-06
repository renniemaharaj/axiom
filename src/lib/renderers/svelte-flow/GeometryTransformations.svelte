<script lang="ts">
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import { evaluateValue } from '../../engine/mathematics/evaluation';
  import { parse } from '../../engine/mathematics/expression';

  const {
    geometry,
    playing,
    onEdit,
    onError,
  }: {
    geometry: GeometryProjection;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => void;
    onError: (message: string) => void;
  } = $props();

  let scale = $state('');
  let angle = $state('90');
  let x = $state('0');
  let y = $state('0');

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

      onEdit({
        kind: 'pose',
        pose,
        label: { translate: 'Translate shape', rotate: 'Rotate shape', reflect: 'Reflect shape' }[kind],
      });
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : 'Enter numerical transformation values.');
    }
  }
</script>

<InspectorSection title="Transformations" expanded={false}>
  <div class="inspector-control-group">
    <input
      class="inspector-control"
      aria-label="Scale factor"
      placeholder="Scale factor"
      bind:value={scale}
    />
    <button
      class="inspector-action"
      type="button"
      disabled={playing || !scale.trim()}
      onclick={() => onEdit({ kind: 'scale', factor: scale })}>Scale</button
    >
  </div>
  <div class="inspector-control-group">
    <input class="inspector-control" aria-label="Rotation angle in degrees" bind:value={angle} />
    <button
      class="inspector-action"
      type="button"
      disabled={playing}
      onclick={() => transform('rotate')}
    >
      Rotate
    </button>
    <button
      class="inspector-action"
      type="button"
      disabled={playing}
      onclick={() => transform('reflect')}
    >
      Reflect
    </button>
  </div>
  <div class="inspector-control-group">
    <input class="inspector-control" aria-label="Translation x" bind:value={x} />
    <input class="inspector-control" aria-label="Translation y" bind:value={y} />
    <button
      class="inspector-action"
      type="button"
      disabled={playing}
      onclick={() => transform('translate')}
    >
      Translate
    </button>
  </div>
  {#each geometry.definition.derivations ?? [] as illustration (illustration)}
    <button
      class="inspector-action"
      type="button"
      disabled={playing}
      onclick={() => onEdit({ kind: 'derive', illustration })}
    >
      {illustration === 'faces'
        ? 'Show faces'
        : illustration === 'layers'
          ? 'Show volume layers'
          : illustration === 'decompose'
            ? 'Decompose regions'
            : 'Derive area'}
    </button>
  {/each}
</InspectorSection>
