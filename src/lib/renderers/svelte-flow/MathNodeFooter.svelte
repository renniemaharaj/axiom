<script lang="ts">
  import { Link2 } from 'lucide-svelte';
  import { arithmeticConnectionLabel } from '../../workspace/project';
  import type { MathFlowNode } from './types';
  const { data, blocks }: { data: MathFlowNode['data']; blocks: boolean } = $props();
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
</script>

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
