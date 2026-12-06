import { tick } from 'svelte';
import { on } from 'svelte/events';
import { format, walk } from '../../engine/mathematics/expression';
import { actionsFor } from '../../engine/transformations/registry';
import type { GeometryOutput, GeometryProjection } from '../../engine/geometry/geometry';
import {
  formulaRepresentation,
  type FormulaSide,
  type GeometryFormulaAction,
} from '../../workspace/geometry-formula';

export interface GeometryFormulaProps {
  geometry: GeometryProjection;
  output: GeometryOutput;
  side: FormulaSide;
  onAction: (action: GeometryFormulaAction) => string | undefined;
  onCalculation: (target?: string) => void;
  onClose: () => void;
}

export function createFormulaEditor(read: () => GeometryFormulaProps): FormulaEditor {
  type Tool = 'rule' | 'rewrite' | 'solve';

  let activeTool = $state<Tool>();
  let trigger: HTMLButtonElement | undefined;
  let form = $state<HTMLFormElement>();
  let selection = $state('');
  let argument = $state('');
  let activeRule = $state('');
  let draft = $state('');
  let error = $state('');

  const expression = $derived(formulaRepresentation(read().geometry.state, read().output, read().side));
  const source = $derived(
    expression && (walk(expression).some((node) => node.id === selection) ? selection : expression.id),
  );
  const offers = $derived(
    expression && source
      ? actionsFor(expression, source).filter(
          (offer) =>
            ![
              'substitute',
              'normalize',
              'consume-shift',
              'compensate-left',
              'compensate-right',
            ].includes(offer.id),
        )
      : [],
  );
  const replacement = $derived(offers.find((offer) => offer.id === 'replace-operator'));
  const chosen = $derived(offers.find((offer) => offer.id === activeRule) ?? replacement ?? offers[0]);
  const ruleLabel = $derived(!replacement && chosen ? 'Transform expression' : 'Replace operator');
  const measurementUnavailable = $derived.by(() => {
    const { output } = read();
    if (output.measurement && output.status !== 'invalid') return undefined;
    if ('reason' in output.result && output.result.reason) return output.result.reason;
    return 'Enter valid dimensions to calculate this measurement.';
  });

  function dismissTool(restoreFocus = false) {
    activeTool = undefined;
    error = '';
    if (restoreFocus) trigger?.focus();
    trigger = undefined;
  }

  function escapeTool(panel: HTMLElement) {
    const destroy = on(panel, 'keydown', (event) => {
      if (!activeTool || event.key !== 'Escape' || event.defaultPrevented) return;

      event.preventDefault();
      dismissTool(true);
    });
    return { destroy };
  }

  async function toggleTool(tool: Tool, button: HTMLButtonElement) {
    if (activeTool === tool) {
      dismissTool();
      return;
    }

    activeTool = tool;
    trigger = button;
    error = '';
    if (tool === 'rule') {
      activeRule = '';
      argument = '';
    } else if (tool === 'rewrite' && expression) {
      draft = format(expression);
    }

    await tick();
    if (activeTool !== tool) return;
    const field = form?.querySelector('select, input, textarea');
    if (field instanceof HTMLElement) field.focus();
    if (field instanceof HTMLTextAreaElement) field.select();
  }

  function selectSymbol(id: string) {
    selection = id;
    activeRule = '';
    argument = '';
    error = '';
    if (activeTool === 'rule' && !chosen) dismissTool();
  }

  function perform(action: GeometryFormulaAction) {
    const problem = read().onAction(action);
    if (problem) {
      error = problem;
      return;
    }

    dismissTool(true);
    selection = '';
  }

  function applyRule() {
    if (!chosen || !source) return;

    perform({
      kind: 'rule',
      request: { rule: chosen.id, source, argument: argument || undefined },
    });
  }

  function applyRewrite() {
    perform({ kind: 'rewrite', text: draft });
  }
  return {
    get expression() {
      return expression;
    },
    get selection() {
      return selection;
    },
    get activeTool() {
      return activeTool;
    },
    get offers() {
      return offers;
    },
    get chosen() {
      return chosen;
    },
    get source() {
      return source;
    },
    get ruleLabel() {
      return ruleLabel;
    },
    get measurementUnavailable() {
      return measurementUnavailable;
    },
    get argument() {
      return argument;
    },
    set argument(value) {
      argument = value;
    },
    get draft() {
      return draft;
    },
    set draft(value) {
      draft = value;
    },
    get error() {
      return error;
    },
    set error(value) {
      error = value;
    },
    get form() {
      return form;
    },
    set form(value: HTMLFormElement | undefined) {
      form = value;
    },
    setRule(value) {
      activeRule = value;
      argument = '';
      error = '';
    },
    escapeTool,
    toggleTool,
    dismissTool,
    selectSymbol,
    perform,
    applyRule,
    applyRewrite,
  };
}

export interface FormulaEditor {
  readonly expression: ReturnType<typeof formulaRepresentation>;
  readonly selection: string;
  readonly activeTool: 'rule' | 'rewrite' | 'solve' | undefined;
  readonly offers: ReturnType<typeof actionsFor>;
  readonly chosen: ReturnType<typeof actionsFor>[number] | undefined;
  readonly source: string | undefined;
  readonly ruleLabel: string;
  readonly measurementUnavailable: string | undefined;
  argument: string;
  draft: string;
  error: string;
  form: HTMLFormElement | undefined;
  setRule: (value: string) => void;
  escapeTool: (panel: HTMLElement) => { destroy: () => void };
  toggleTool: (tool: 'rule' | 'rewrite' | 'solve', button: HTMLButtonElement) => Promise<void>;
  dismissTool: (restoreFocus?: boolean) => void;
  selectSymbol: (id: string) => void;
  perform: (action: GeometryFormulaAction) => void;
  applyRule: () => void;
  applyRewrite: () => void;
}
