<script lang="ts">
  import IconButton from '../../components/IconButton.svelte';
  import { ArrowLeftRight, Equal, ExternalLink, Repeat2, Variable, X } from 'lucide-svelte';
  import MathActionButton from '../../components/MathActionButton.svelte';
  import StatusMessage from '../../components/ui/StatusMessage.svelte';
  import MathActionToolbar from '../../components/MathActionToolbar.svelte';
  import ExpressionNotation from './ExpressionNotation.svelte';
  import GeometryFormulaFields from './GeometryFormulaFields.svelte';
  import { createFormulaEditor, type GeometryFormulaProps } from './geometry-formula-editor.svelte';
  import './formula.css';

  const props: GeometryFormulaProps = $props();
  const editor = createFormulaEditor(() => props);
  const expression = $derived(editor.expression);
  const { escapeTool, dismissTool, perform, selectSymbol, toggleTool } = editor;
</script>

<div
  class="formula-panel"
  role="group"
  aria-label={props.output.definition.label + ' operations'}
  use:escapeTool
>
  <div class="formula-heading">
    <h3>{props.geometry.definition.name} · {props.output.definition.label}</h3>
    <IconButton compact icon={X} size={13} label="Close formula operations" onclick={props.onClose} />
  </div>
  {#if expression}
    <div class="selection">
      <ExpressionNotation {expression} selected={editor.selection} onSymbol={selectSymbol} />
    </div>
  {/if}
  <MathActionToolbar label="Formula actions">
    <MathActionButton
      icon={Repeat2}
      label={editor.ruleLabel}
      unavailable={editor.chosen
        ? undefined
        : expression
          ? 'Select an operator in the expression.'
          : 'This expression is unavailable.'}
      expanded={editor.activeTool === 'rule'}
      onclick={(button: HTMLButtonElement) => void toggleTool('rule', button)}
    />
    <MathActionButton
      icon={Equal}
      label="Propose equivalent expression"
      unavailable={expression ? undefined : 'This expression is unavailable.'}
      expanded={editor.activeTool === 'rewrite'}
      onclick={(button: HTMLButtonElement) => void toggleTool('rewrite', button)}
    />
    <MathActionButton
      icon={ArrowLeftRight}
      label="Substitute dimensions"
      unavailable={editor.measurementUnavailable}
      onclick={() => {
        dismissTool();
        perform({ kind: 'substitute' });
      }}
    />
    <MathActionButton
      icon={Variable}
      label="Solve for a dimension"
      unavailable={editor.measurementUnavailable}
      expanded={editor.activeTool === 'solve'}
      onclick={(button: HTMLButtonElement) => void toggleTool('solve', button)}
    />
    <MathActionButton
      icon={ExternalLink}
      label="Open formula in expression tile"
      unavailable={editor.measurementUnavailable}
      onclick={() => {
        dismissTool();
        props.onCalculation();
      }}
    />
  </MathActionToolbar>
  <GeometryFormulaFields {editor} output={props.output} onCalculation={props.onCalculation} />
  <StatusMessage message={editor.error} kind="error" inline assertive />
</div>
