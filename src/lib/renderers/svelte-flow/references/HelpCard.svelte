<script lang="ts">
  import { BookOpen, Maximize2, Minimize2, Pin, PinOff } from 'lucide-svelte';
  import { getContext } from 'svelte';
  import type { ReferenceOptions } from '../../../workspace/references/model';
  import { cubicOut } from 'svelte/easing';
  import { MediaQuery } from 'svelte/reactivity';
  import { fade, fly } from 'svelte/transition';
  import IconButton from '../../../components/IconButton.svelte';
  import { motion } from '../../../components/ui/motion';
  import type { VisualItem } from '../../../workspace/project';
  import type { AssessedReference } from '../../../workspace/references/registry';
  import TileSurface from '../TileSurface.svelte';
  import TileHeader from '../TileHeader.svelte';
  import ReferenceContent from './ReferenceContent.svelte';
  import { referenceInteraction, type ReferenceInteraction } from './interaction';
  import { attachment, center, type Rect } from './help-layout';

  const {
    parent,
    reference,
    owner,
    box,
    temporary,
    onMeasure,
  }: {
    parent: VisualItem;
    reference: AssessedReference;
    owner: Rect;
    box: Rect;
    temporary: boolean;
    onMeasure: (width: number, height: number) => void;
  } = $props();
  import { useCanvasAccess } from '../canvas-access';
  const access = useCanvasAccess();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const id = $derived(parent.item.id);
  const help = $derived(parent.item.help);
  const definition = $derived(reference.definition);
  const expanded = $derived(help?.expanded?.includes(definition.id) ?? false);
  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  const animate = $derived(help?.animate !== false && !reducedMotion.current && access.visible());
  const duration = $derived(animate ? motion.normal : 0);
  const bounds = $derived({ x: 0, y: 0, width: owner.width, height: owner.height });
  const from = $derived(attachment(bounds, center(box)));
  const to = $derived(attachment(box, center(bounds)));
  const vector = $derived({ x: from.x - to.x, y: from.y - to.y });
  const travel = $derived(Math.max(1, Math.hypot(vector.x, vector.y) / 18));
  let element: HTMLDivElement;
  let previousContext: string | undefined;
  let width = $state(0);
  let height = $state(0);
  $effect(() => {
    if (width && height) onMeasure(width, height);
  });
  const context = $derived.by(() => {
    const triangle = parent.geometry?.triangle;
    return JSON.stringify([
      reference.assessment.state,
      triangle?.status,
      triangle?.settings,
      triangle?.inferred,
      triangle && [...triangle.facts].map(([key, fact]) => [key, fact.value]),
    ]);
  });

  $effect(() => {
    const changed = previousContext !== undefined && context !== previousContext;
    previousContext = context;
    if (!changed || !animate) return;

    const animation = element
      .querySelector('.reference-content')
      ?.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: motion.fast, easing: 'ease-out' });
    return () => animation?.cancel();
  });

  const setOptions = (patch: ReferenceOptions) => commands.setOptions(id, definition.id, patch);
  const closeHelp = () =>
    commands.updateHelp(id, { selected: { ...help?.selected, [definition.id]: false } });

  function pin(linked: boolean) {
    commands.pin(definition.id, id, linked, {
      x: owner.x + box.x + box.width + 24,
      y: owner.y + box.y,
    });
  }

  function toggleExpanded() {
    const current = help?.expanded ?? [];
    commands.updateHelp(id, {
      expanded: expanded ? current.filter((key) => key !== definition.id) : [...current, definition.id],
    });
  }
</script>

<svg class="help-attachments" aria-hidden="true" transition:fade|global={{ duration }}>
  <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
  <circle cx={from.x} cy={from.y} r="3" />
</svg>

<div
  class="help-card-slot"
  class:static-help={!animate}
  style:left={box.x + 'px'}
  style:top={box.y + 'px'}
>
  <div
    class="help-card nodrag nopan nowheel"
    class:expanded
    bind:this={element}
    bind:offsetWidth={width}
    bind:offsetHeight={height}
    transition:fly|global={{
      x: vector.x / travel,
      y: vector.y / travel,
      duration,
      easing: cubicOut,
    }}
    data-help-owner={id}
    data-reference={definition.id}
    data-help-temporary={temporary}
  >
    <TileSurface id={`help-${id}-${definition.id}`} kind="help" selected={false} experimental={false}>
      <TileHeader title={definition.title} onClose={access.edit && !temporary ? closeHelp : undefined}>
        {#snippet icon()}<BookOpen size={15} aria-hidden="true" />{/snippet}
        {#if access.edit}
          <IconButton
            icon={expanded ? Minimize2 : Maximize2}
            label={expanded ? 'Collapse reference' : 'Expand reference'}
            size={14}
            pressed={expanded}
            onclick={toggleExpanded}
          />
          <IconButton icon={Pin} label="Pin linked reference" size={14} onclick={() => pin(true)} />
          <IconButton
            icon={PinOff}
            label="Pin independent reference"
            size={14}
            onclick={() => pin(false)}
          />
        {/if}
      </TileHeader>
      <ReferenceContent
        {definition}
        context={{ parent, options: help?.options?.[definition.id] ?? {} }}
        onOptions={access.edit ? setOptions : undefined}
      />
    </TileSurface>
  </div>
</div>
