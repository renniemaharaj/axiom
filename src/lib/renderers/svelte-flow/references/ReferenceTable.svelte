<script lang="ts">
  import type { ReferenceBlock } from '../../../workspace/references/model';
  const { block }: { block: Extract<ReferenceBlock, { kind: 'table' }> } = $props();
</script>

<div class="reference-table-scroll">
  <table aria-label={block.label}>
    <caption>{block.label}</caption>
    <thead>
      <tr>
        {#each block.headings as heading (heading)}
          <th scope="col">{heading}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each block.rows as row, rowIndex (rowIndex)}
        <tr>
          {#each row as cell, cellIndex (cellIndex)}
            {#if cellIndex === 0}
              <th scope="row">
                {#if block.rowTones?.[rowIndex]}
                  <span
                    class="reference-swatch"
                    style:background={`var(--scene-${block.rowTones[rowIndex]})`}
                  ></span>
                {/if}
                {cell}
              </th>
            {:else}
              <td>{cell}</td>
            {/if}
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
