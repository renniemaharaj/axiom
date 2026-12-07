<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import type { InteractiveTable, TableSelection } from '../../../workspace/references/model';

  const {
    model,
    onSelect,
  }: {
    model: InteractiveTable;
    onSelect: (value: TableSelection) => void;
  } = $props();
  let table: HTMLTableElement;
  let focused = $state<TableSelection>();
  const highlight = $derived(focused ?? model.selection);
  const first = $derived({ row: model.rows[0]?.key, column: model.columns[0]?.key });
  const tabbable = $derived(
    highlight &&
      model.rows.some(({ key }) => key === highlight.row) &&
      model.columns.some(({ key }) => key === highlight.column)
      ? highlight
      : first,
  );

  function navigate(event: KeyboardEvent, row: number, column: number) {
    const directions: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const offset = directions[event.key];
    if (!offset) return;

    event.preventDefault();
    event.stopPropagation();
    const nextRow = model.rows[Math.min(model.rows.length - 1, Math.max(0, row + offset[0]))]?.key;
    const nextColumn =
      model.columns[Math.min(model.columns.length - 1, Math.max(0, column + offset[1]))]?.key;
    table.querySelector<HTMLButtonElement>(`[data-cell="${nextRow}:${nextColumn}"]`)?.focus();
  }
</script>

<div
  class="reference-table-scroll product-table nowheel"
  style:--product-columns={model.columns.length + 1}
>
  <table aria-label={model.label} bind:this={table}>
    <thead>
      <tr>
        <th scope="col">{model.corner}</th>
        {#each model.columns as column (column.key)}
          <th scope="col" class:reference-highlight={highlight?.column === column.key}>{column.label}</th
          >
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each model.rows as row, rowIndex (row.key)}
        <tr>
          <th scope="row" class:reference-highlight={highlight?.row === row.key}>{row.label}</th>
          {#each model.columns as column, columnIndex (column.key)}
            {@const selected = model.selection?.row === row.key && model.selection.column === column.key}
            {@const cell = model.cell(row.key, column.key)}
            <td
              class:reference-highlight={highlight?.row === row.key || highlight?.column === column.key}
            >
              <Button
                data-cell={row.key + ':' + column.key}
                aria-label={cell.label}
                aria-pressed={selected}
                tabindex={tabbable.row === row.key && tabbable.column === column.key ? 0 : -1}
                onfocus={() => (focused = { row: row.key, column: column.key })}
                onblur={() => (focused = undefined)}
                onkeydown={(event: KeyboardEvent) => navigate(event, rowIndex, columnIndex)}
                onclick={() => onSelect({ row: row.key, column: column.key })}>{cell.text}</Button
              >
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
