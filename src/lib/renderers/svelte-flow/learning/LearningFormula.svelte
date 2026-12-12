<script lang="ts">
  import { format, walk, type Expr } from '../../../engine/mathematics/expression';
  import Popover from '../../../components/ui/Popover.svelte';
  import { notationFor, type NotationEntry } from '../../../workspace/learning/notation';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import NotationDetails from './NotationDetails.svelte';

  const {
    expression,
    onNavigate,
  }: {
    expression: Expr;
    onNavigate: (id: string) => void;
  } = $props();

  const entries = $derived(
    new Map(
      walk(expression).flatMap((node) => {
        const entry = notationFor(node);
        return entry ? [[node.id, entry] as const] : [];
      }),
    ),
  );
  const labels = $derived(new Map([...entries].map(([id, entry]) => [id, 'Explain ' + entry.name])));
  let active = $state<NotationEntry>();
  let open = $state(false);

  function select(
    id: string,
    event: MouseEvent | KeyboardEvent,
    toggle: (event: MouseEvent | KeyboardEvent) => void,
  ) {
    const entry = entries.get(id);
    if (!entry) return;
    if (active?.id !== entry.id) open = false;
    active = entry;
    toggle(event);
  }
</script>

<div class="learning-formula">
  <Popover label={active?.name ?? 'Mathematical notation'} class="learning-popover" bind:open>
    {#snippet trigger(_id: string, _open: boolean, toggle: (event: MouseEvent | KeyboardEvent) => void)}
      <div role="math" aria-label={format(expression)}>
        <ExpressionNotation
          {expression}
          symbolLabels={labels}
          onSymbol={(id: string, event: MouseEvent | KeyboardEvent) => select(id, event, toggle)}
        />
      </div>
    {/snippet}
    {#snippet children(close: (restoreFocus?: boolean) => void)}
      {#if active}
        <NotationDetails
          entry={active}
          onNavigate={(id: string) => {
            close();
            onNavigate(id);
          }}
        />
      {/if}
    {/snippet}
  </Popover>
</div>
