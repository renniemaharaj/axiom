<script lang="ts">
  import { untrack } from 'svelte';
  import { ViewportPortal, useStore, useViewport } from '@xyflow/svelte';
  import type { VisualItem } from '../../../workspace/project';
  import { referencesFor, referenceSelected } from '../../../workspace/references/registry';
  import HelpCard from './HelpCard.svelte';
  import { placeHelp, type Rect } from './help-layout';
  import './references.css';

  const { visuals }: { visuals: VisualItem[] } = $props();
  const store = useStore();
  const viewport = useViewport();
  let sizes = $state.raw<Record<string, { width: number; height: number }>>({});
  let placements = $state.raw(new Map<string, Rect>());
  let lastLayout = '';
  const owners = $derived.by(() => {
    return new Map(
      store.nodes.flatMap((node) => {
        const width = node.measured?.width ?? node.width;
        const height = node.measured?.height ?? node.height;
        return width && height ? [[node.id, { ...node.position, width, height }] as const] : [];
      }),
    );
  });

  const spaces = $derived.by(() =>
    visuals.flatMap((parent) => {
      const help = parent.item.help;
      if (!help?.enabled && !parent.referencePlayback) return [];

      const owner = owners.get(parent.item.id);
      if (!owner) return [];

      const cards = referencesFor(parent).flatMap((reference) => {
        const { definition, assessment } = reference;
        const persistent = help?.enabled && referenceSelected(parent, reference);
        const temporary =
          !!parent.referencePlayback &&
          assessment.state === 'applies' &&
          definition.duringPlayback?.(parent);
        if (!persistent && !temporary) return [];

        return [{ key: parent.item.id + ':' + definition.id, reference, temporary: !persistent }];
      });

      return cards.length ? [{ parent, owner, cards }] : [];
    }),
  );

  $effect.pre(() => {
    const inputs = spaces.flatMap(({ owner, cards, parent }) =>
      cards.map(({ key, reference }) => {
        const expanded = parent.item.help?.expanded?.includes(reference.definition.id);
        const width = expanded ? 390 : 290;
        return {
          key,
          owner,
          width,
          height: sizes[key]?.width === width ? sizes[key].height : expanded ? 380 : 295,
          columns: parent.item.help?.layout === 'columns',
        };
      }),
    );
    if (!inputs.length) {
      if (lastLayout) placements = new Map<string, Rect>();
      lastLayout = '';
      return;
    }

    const width = store.width;
    const height = store.height;
    const obstacles = [...owners.values()];
    const layout = JSON.stringify([inputs, obstacles, width, height]);
    if (layout === lastLayout) return;
    lastLayout = layout;

    const current = untrack(() => viewport.current);

    placements = placeHelp(
      inputs,
      obstacles,
      untrack(() => placements),
      {
        x: -current.x / current.zoom,
        y: -current.y / current.zoom,
        width: width / current.zoom,
        height: height / current.zoom,
      },
    );
  });

  function measure(key: string, width: number, height: number) {
    const known = sizes[key];
    if (known?.width === width && known.height === height) return;
    sizes = { ...sizes, [key]: { width, height } };
  }
</script>

<ViewportPortal target="front" class="help-layer">
  {#each spaces as { parent, owner, cards } (parent.item.id)}
    <div
      class="help-owner"
      class:static-help={parent.item.help?.animate === false}
      style:left={owner.x + 'px'}
      style:top={owner.y + 'px'}
    >
      {#each cards as { key, reference, temporary } (key)}
        {@const box = placements.get(key)}
        {#if box}
          <HelpCard
            {parent}
            {reference}
            {owner}
            {box}
            {temporary}
            onMeasure={(width: number, height: number) => measure(key, width, height)}
          />
        {/if}
      {/each}
    </div>
  {/each}
</ViewportPortal>
