<script lang="ts">
  import { getContext, tick } from 'svelte';
  import { fade } from 'svelte/transition';
  import {
    Handle,
    NodeResizeControl,
    Position,
    useUpdateNodeInternals,
    type NodeProps,
  } from '@xyflow/svelte';
  import {
    FunctionSquare,
    ChartNoAxesCombined,
    RectangleHorizontal,
    GripHorizontal,
    Shapes,
    Link2,
    ListTree,
    Ellipsis,
  } from 'lucide-svelte';
  import { symbolSelection, type MathFlowNode } from './types';
  import {
    beginDerivation,
    branchColor,
    branchOrder,
    branchOutput,
    pinOutput,
  } from '../../workspace/derivations';
  import { layoutNotation } from '../../engine/layout/notation';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import { evaluationLabel } from '../../engine/mathematics/evaluation';
  import {
    geometryInput,
    structureOutput,
    vacantInput,
    type ConnectionState,
  } from '../../workspace/signals';
  import SignalRail from './SignalRail.svelte';
  import MathHint from './MathHint.svelte';
  import GeometryIcon from './GeometryIcon.svelte';
  import GeometryView from './GeometryView.svelte';
  import ExpressionWorkspace from './ExpressionWorkspace.svelte';
  import SvgScene from './SvgScene.svelte';
  import ArithmeticView from './ArithmeticView.svelte';
  import { arithmeticConnectionLabel } from '../../workspace/project';

  const { id, data, selected, width, height }: NodeProps<MathFlowNode> = $props();
  const selectSymbol = getContext<(id: string, owner: string) => void>(symbolSelection);
  const interaction = getContext<MathInteraction>(mathInteraction);
  const dimensions = $derived(data.item.dimensions);
  let resizePreview = $state<{ width: number; height: number }>();
  let cardElement = $state<HTMLElement>();
  const cardWidth = $derived(resizePreview?.width ?? dimensions?.width);
  const originalLines = $derived(
    data.item.kind === 'expression'
      ? (data.item.derivation?.steps[0]?.expressions ?? data.item.expressions)
      : undefined,
  );
  const defaultHeight = $derived.by(() => {
    if (data.geometry) return undefined;
    if (!originalLines)
      return data.item.kind === 'spatial' && data.item.spec.kind === 'blocks' ? 230 : undefined;
    const measured = layoutNotation(originalLines, id === 'quadratic' ? 35 : 39);
    return Math.max(140, Math.min(360, Math.ceil(measured.height) + 117));
  });
  const cardHeight = $derived(resizePreview?.height ?? dimensions?.height ?? defaultHeight);
  const Icon = $derived(
    data.item.kind === 'expression'
      ? FunctionSquare
      : ['graph', 'plane'].includes(data.item.spec.kind)
        ? ChartNoAxesCombined
        : data.item.spec.kind === 'rectangle'
          ? RectangleHorizontal
          : Shapes,
  );
  const expression = $derived(data.item.kind === 'expression');
  const graph = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'graph');
  const blocks = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'blocks');
  const expanded = $derived(data.item.kind === 'expression' && data.item.structureExpanded === true);
  const result = $derived(data.signal?.result);
  const resizeLabel = $derived(
    data.geometry
      ? 'Resize ' + data.item.name + ' Tile'
      : expression
        ? 'Resize Expression Tile'
        : 'Resize ' + data.item.name + ' Tile',
  );
  const arithmeticConnections = $derived(data.arithmetic?.connections ?? []);
  const summary = $derived(
    arithmeticConnections.map(
      (connection) => connection.source + ' · ' + arithmeticConnectionLabel(connection),
    ),
  );
  const statusDetails = $derived(
    arithmeticConnections.map(
      (connection, index) => summary[index] + (connection.detail ? ' · ' + connection.detail : ''),
    ),
  );
  const connectionStatus = $derived(
    arithmeticConnections.find((connection) => connection.state !== 'active')?.state,
  );

  const inputs = $derived([
    ...(data.inputs ?? [])
      .filter(
        (port) =>
          !data.geometry?.definition.fields.some((field) => geometryInput(field.key) === port.handle),
      )
      .map((port) => ({
        handle: port.handle,
        detail: port.detail,
        state: port.state,
        connectable: false,
        occupied: true,
      })),
    {
      handle: vacantInput(data.item),
      detail: data.geometry ? 'Connect a variable assignment' : 'Connect a new signal',
      state: 'available' as const,
      connectable: true,
    },
  ]);

  const components = $derived(
    (data.components ?? [])
      .filter((port) => expanded || port.occupied)
      .map((port) => {
        const state: ConnectionState = port.node
          ? port.node.result.state === 'resolved'
            ? 'active'
            : 'unresolved'
          : 'incompatible';
        return {
          handle: port.handle,
          label: expanded ? port.label : undefined,
          occupied: port.occupied,
          detail: port.node
            ? 'Connect component ' + port.label + ' · ' + evaluationLabel(port.node.result)
            : port.label,
          state,
          connectable: !!port.node,
        };
      }),
  );

  const updateInternals = useUpdateNodeInternals();
  let strip = $state<HTMLDivElement>();
  let handlePositions = $state.raw<Record<string, { x: number; offscreen: boolean }>>({});
  const outputs = $derived.by(() => {
    if (data.item.kind !== 'expression') return [];
    const derivation = data.item.derivation ?? beginDerivation(data.item.expressions);
    const branches = branchOrder(derivation);
    return [
      ...branches.map((branch) => ({
        ...branch,
        handle: branchOutput(branch.id),
        branch: branch.id,
        pinned: false,
      })),
      ...(derivation.pins ?? []).map((pin) => ({
        ...pin,
        handle: pinOutput(pin.id),
        pinned: true,
        color: branches.find((branch) => branch.id === pin.branch)?.color ?? 0,
      })),
    ];
  });

  function positionHandles() {
    if (!strip) return;
    const left = strip.scrollLeft;
    const width = strip.clientWidth;
    const positions: typeof handlePositions = {};
    for (const port of strip.querySelectorAll<HTMLElement>('[data-output]')) {
      const x = port.offsetLeft + port.offsetWidth / 2 - left;
      const output = port.dataset.output;
      if (!output) continue;
      positions[output] = {
        x: Math.max(10, Math.min(width - 10, x)),
        offscreen: x < 10 || x > width - 10,
      };
    }
    handlePositions = positions;
    void tick().then(() => updateInternals(id));
  }

  $effect(() => {
    outputs.length;
    cardWidth;
    if (!strip) return;
    const observer = new ResizeObserver(positionHandles);
    observer.observe(strip);
    void tick().then(positionHandles);
    return () => observer.disconnect();
  });
</script>

<article
  bind:this={cardElement}
  transition:fade|global={{ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140 }}
  class="math-card"
  class:expression={expression && !data.geometry}
  class:geometry={!!data.geometry}
  class:graph
  class:chosen={selected || data.focused}
  class:presenting={data.presenting}
  class:blocks
  class:sized={cardWidth !== undefined}
  style:width={cardWidth !== undefined ? cardWidth + 'px' : undefined}
  style:height={cardHeight !== undefined ? cardHeight + 'px' : undefined}
  class:experimental={data.verdict?.status === 'invalid'}
  data-testid={`object-${id}`}
>
  <div class="node-drag card-heading">
    <span class="node-icon">
      {#if data.geometry}<GeometryIcon shape={data.geometry.state.shape} size={19} />
      {:else}<Icon size={16} strokeWidth={1.8} />{/if}
    </span>
    <span class="node-title">{data.item.name}</span>
    {#if data.item.group}<span class="node-group" title={data.item.group}>Grouped</span>{/if}
    {#if expression && !data.geometry}
      <button
        type="button"
        class="structure-toggle nodrag nopan"
        aria-pressed={expanded}
        aria-label={expanded ? 'Collapse structural outputs' : 'Expand structural outputs'}
        title={expanded ? 'Collapse structural outputs' : 'Expand structural outputs'}
        onclick={() => interaction.toggleStructure(id)}><ListTree size={15} /></button
      >
    {/if}
    {#if data.geometry}
      <button
        type="button"
        class="structure-toggle nodrag nopan"
        aria-label="Geometry inspector"
        title="Geometry inspector"
        onclick={() => interaction.geometryInspect(id)}><Ellipsis size={17} /></button
      >
    {:else}
      <GripHorizontal class="node-grip" size={17} />
    {/if}
  </div>
  <div class="node-body" class:playback-notation={expression && data.timeline}>
    {#if data.error}
      <p class="node-error">{data.error}</p>
    {:else if data.geometry}
      <GeometryView
        {id}
        geometry={data.geometry}
        dimensionKey={data.dimensionKey}
        inputs={data.inputs ?? []}
        outputs={data.geometryLinks ?? []}
        settings={data.item.kind === 'expression' ? data.item.geometryView : undefined}
        playing={!!data.timeline}
      />
    {:else if data.item.kind === 'expression' && !data.timeline}
      <ExpressionWorkspace
        item={data.item}
        initialScene={data.scene}
        selected={!!(selected || data.focused)}
        view={data.mathSelection}
        explanations={data.explanations}
        committedTrace={data.committedTrace}
        onSelect={(owner: string) => selectSymbol(id, owner)}
      />
    {:else if data.comparisons}
      <div class="comparison-views nodrag nopan nowheel" aria-label="Parallel branch comparison">
        {#each data.comparisons as comparison (comparison.id)}
          <div class="branch-comparison" style:--branch-color={comparison.color}>
            <strong>{comparison.name}</strong>
            <SvgScene scene={comparison.scene} decorative />
            <MathHint tile={id} scene={comparison.scene} />
          </div>
        {/each}
      </div>
    {:else if data.arithmetic}
      <ArithmeticView frame={data.arithmetic} />
    {:else}
      <SvgScene
        scene={data.scene}
        fit={!expression && cardWidth !== undefined}
        selected={data.symbol}
        onSymbol={(expression && !data.timeline) || data.legacyInteractive
          ? (symbol: string) => selectSymbol(id, symbol)
          : undefined}
      />
      <MathHint tile={id} scene={data.scene} />
    {/if}
  </div>
  {#if blocks && arithmeticConnections.length}
    <footer
      class="node-footer arithmetic-footer"
      title={statusDetails.join(' | ')}
      class:unresolved={!!connectionStatus}
    >
      <Link2 size={13} />
      <span>
        {arithmeticConnections.length === 1 ? summary[0] : summary.length + ' signals · ' + summary[0]}
        {#if connectionStatus}
          · {connectionStatus === 'partial' ? 'Symbolic' : connectionStatus}{/if}
      </span>
    </footer>
  {:else if data.item.kind === 'spatial' && data.item.spec.expressionId}
    <footer class="node-footer"><Link2 size={13} /> Bound to {data.bindingName ?? 'expression'}</footer>
  {:else if data.verdict?.status === 'invalid' || data.verdict?.status === 'unverified'}
    <footer class="node-footer verdict-{data.verdict.status}">
      {data.verdict.status === 'invalid' ? 'Invalid transformation' : 'Unverified transformation'}
    </footer>
  {/if}
  {#if expression}
    {#if result && (data.signal?.inputs.length || data.signal?.binding || expanded || result.state === 'undefined' || (result.state === 'unresolved' && result.reason === 'Invalid source expression'))}
      <div class="signal-result" title={evaluationLabel(result)}>
        {result.state === 'resolved' ? 'Value  ' + evaluationLabel(result) : evaluationLabel(result)}
      </div>
    {/if}
    <div
      class="branch-outputs nodrag nopan nowheel"
      aria-label="Branch outputs"
      bind:this={strip}
      onscroll={positionHandles}
    >
      {#each outputs as output (output.handle)}
        <button
          type="button"
          data-output={output.handle}
          class:active={data.mathSelection?.branch === output.branch && !output.pinned}
          class:playing={data.playingBranches?.includes(output.branch) && !output.pinned}
          style:--branch-color={branchColor(output.color)}
          title={output.name}
          onclick={() =>
            'step' in output
              ? interaction.browse(id, output.step, output.branch)
              : interaction.activate(id, output.branch)}>{output.pinned ? '◆ ' : ''}{output.name}</button
        >
      {/each}
    </div>
  {/if}
</article>

{#if selected || data.focused}
  <NodeResizeControl
    position="bottom-right"
    minWidth={170}
    minHeight={125}
    maxWidth={1600}
    maxHeight={1200}
    class="expression-resize nodrag nopan"
    aria-label={resizeLabel}
    role="button"
    tabindex={0}
    title={resizeLabel}
    onResize={(_event, size) => (resizePreview = { width: size.width, height: size.height })}
    onResizeEnd={(_event, size) => {
      resizePreview = undefined;
      interaction.resize(id, size.width, size.height);
    }}
    onkeydown={(event) => {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      event.stopPropagation();
      const dx = event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0;
      const dy = event.key === 'ArrowDown' ? 16 : event.key === 'ArrowUp' ? -16 : 0;
      const currentWidth = cardElement?.offsetWidth ?? width ?? cardWidth ?? 318;
      const currentHeight = cardElement?.offsetHeight ?? height ?? cardHeight ?? 140;
      interaction.resize(id, currentWidth + dx, currentHeight + dy);
    }}
  />
{/if}

{#if expression || blocks}
  <SignalRail {id} side="left" ports={inputs} />
{/if}
{#if data.item.kind === 'spatial'}
  <Handle
    type="target"
    position={Position.Top}
    isConnectable={!blocks || !data.item.spec.expressionId}
  />
{/if}
{#if expression}
  {#if !data.geometry}<Handle
      type="source"
      id={structureOutput}
      position={Position.Right}
      class="signal-port active collective-output"
      style="top: 47px"
      aria-label="Connect whole structure"
      title="Connect whole structure"
    />{/if}
  {#if components.length}
    <SignalRail {id} side="right" ports={components} />
  {/if}
  {#each outputs as output, index (output.handle)}
    {@const position = handlePositions[output.handle]}
    <Handle
      type="source"
      id={output.handle}
      position={Position.Bottom}
      class={position?.offscreen ? 'offscreen-output' : ''}
      isConnectable={!position?.offscreen}
      aria-label={'Connect ' + output.name}
      title={output.name}
      style={`left: ${position?.x ?? 28 + index * 50}px; background: ${branchColor(output.color)}`}
    />
  {/each}
{:else}
  <Handle type="source" position={Position.Bottom} />
{/if}
