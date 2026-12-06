<script lang="ts">
  import NodeConnector from './NodeConnector.svelte';
  import { tick } from 'svelte';
  import { Position, useUpdateNodeInternals } from '@xyflow/svelte';
  import type { ConnectionState } from '../../workspace/signals';

  const {
    id,
    side,
    ports,
  }: {
    id: string;
    side: 'left' | 'right';
    ports: {
      handle: string;
      label?: string | undefined;
      detail: string;
      state: ConnectionState;
      connectable: boolean;
      occupied?: boolean;
    }[];
  } = $props();

  let scroll = $state(0);
  let height = $state(0);
  const rowHeight = 21;
  const update = useUpdateNodeInternals();
  const rows = $derived(
    ports.map((port, index) => {
      const top = index * rowHeight;
      return { port, top, center: top + rowHeight / 2 - scroll };
    }),
  );
  const visible = $derived(
    rows.filter((row) => row.center > -rowHeight && row.center < height + rowHeight),
  );
  const handles = $derived(
    rows.filter(
      (row) =>
        row.port.occupied ||
        row.port.state === 'available' ||
        (row.center >= 5 && row.center <= height - 5),
    ),
  );

  $effect(() => {
    handles.map((row) => row.port.handle).join('|');
    scroll;
    height;
    void tick().then(() => update(id));
  });
</script>

<div class="signal-rail {side}">
  <div
    class="signal-scroll nodrag nopan nowheel"
    bind:clientHeight={height}
    onscroll={(event) => (scroll = event.currentTarget.scrollTop)}
    aria-label={side === 'left' ? 'Incoming signal connectors' : 'Component output connectors'}
  >
    <div class="signal-track" style:height={rows.length * rowHeight + 'px'}>
      {#each visible as { port, top } (port.handle)}
        <div class="signal-row" style:top={top + 'px'} title={port.detail}>{port.label ?? ''}</div>
      {/each}
    </div>
  </div>
  {#each handles as { port, center } (port.handle)}
    {@const offscreen = port.state !== 'available' && (center < 5 || center > height - 5)}
    <NodeConnector
      id={port.handle}
      type={side === 'left' ? 'target' : 'source'}
      position={side === 'left' ? Position.Left : Position.Right}
      isConnectable={port.connectable && !offscreen}
      class={'signal-port ' + port.state + (offscreen ? ' offscreen-output' : '')}
      style={'top: ' + Math.max(5, Math.min(height - 5, center)) + 'px'}
      aria-label={port.detail}
      title={port.detail}
      data-state={port.state}
    />
  {/each}
</div>

<style>
  .signal-rail {
    position: absolute;
    z-index: var(--layer-connector);
    top: 46px;
    bottom: 29px;
    pointer-events: none;
  }

  .signal-rail.left {
    right: 100%;
    width: 30px;
  }

  .signal-rail.right {
    top: 62px;
    left: 100%;
    width: 98px;
  }

  .signal-scroll {
    overflow: auto;
    scrollbar-width: thin;
    max-height: 100%;
    pointer-events: auto;
  }

  .signal-track {
    position: relative;
  }

  .signal-row {
    position: absolute;
    inset-inline: 0;
    box-sizing: border-box;
    height: 21px;
    margin-left: var(--space-7);
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-metadata);
    line-height: 21px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .left .signal-scroll {
    direction: rtl;
  }

  .left :global(.signal-port) {
    left: 100%;
  }

  .right :global(.signal-port) {
    right: 100%;
    transform: translate(50%, -50%);
  }

  .left :global(.signal-port) {
    transform: translate(-50%, -50%);
  }
</style>
