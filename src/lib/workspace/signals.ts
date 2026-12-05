import {
  assignment, evaluateStructure, manualQuantity, requiredVariables, sameQuantity, unresolved,
  type Evaluation, type EvaluationScope, type Quantity, type StructureNode,
} from '../engine/mathematics/evaluation';
import { format, walk } from '../engine/mathematics/expression';
import { sameProjection } from '../engine/mathematics/semantics';
import { stepAt, type DerivationStep } from './derivations';
import type { ExpressionItem, Link, Project } from './project';

export const structureOutput = 'structure';
export const componentPrefix = 'component:';
export const vacantInput = (item: { vacantInput?: string }) => item.vacantInput ?? 'input:new';
export const inputHandle = (link: Link) => link.targetHandle ?? 'input:' + link.id;
export const isStructuralOutput = (handle?: string) => handle === structureOutput || !!handle?.startsWith(componentPrefix);

export type ConnectionState = 'active' | 'unused' | 'unresolved' | 'incompatible' | 'conflicting' | 'available';

export interface InputPort {
  id: string;
  handle: string;
  state: ConnectionState;
  detail: string;
}

export interface ComponentPort {
  handle: string;
  node?: StructureNode;
  occupied: boolean;
  label: string;
}

export interface VariableBinding {
  name: string;
  state: 'connected' | 'manual' | 'missing' | 'unresolved' | 'conflicting';
  value?: Quantity;
  sources: string[];
  detail?: string;
}

export interface ExpressionSignal {
  result: Evaluation;
  binding?: { name: string; result: Evaluation };
  trees: StructureNode[];
  components: Map<string, StructureNode>;
  scope: EvaluationScope;
  variables: VariableBinding[];
  inputs: InputPort[];
}

type GetState = (item: ExpressionItem, handle?: string, followView?: boolean) => DerivationStep;

const componentHistory = new WeakMap<DerivationStep, Map<string, string>>();

function componentIdentities(item: ExpressionItem, state: DerivationStep): Map<string, string> {
  const cached = componentHistory.get(state);
  if (cached) return cached;

  const nodes = state.expressions.flatMap(walk);
  const identities = new Map(nodes.map(node => [node.id, node.id]));
  const history = item.derivation;
  const parent = history && state.parent ? stepAt(history, state.parent) : undefined;
  if (!parent) return identities;

  const previousIds = componentIdentities(item, parent);
  const previous = new Map(parent.expressions.flatMap(walk).map(node => [node.id, node]));
  const lineage = state.changes.flatMap(entry => entry.change.provenance);
  const currentIds = new Set(identities.keys());
  const claimed = new Set<string>();

  for (const node of nodes) {
    const sameId = previous.get(node.id);
    const predecessors = new Set(lineage.filter(pair => pair.to === node.id && previous.has(pair.from)).map(pair => pair.from));
    const predecessor = predecessors.size === 1 ? previous.get([...predecessors][0]) : undefined;
    const forwarded = predecessor && !currentIds.has(predecessor.id)
      && new Set(lineage.filter(pair => pair.from === predecessor.id && currentIds.has(pair.to)).map(pair => pair.to)).size === 1;
    const original = sameId ?? (forwarded ? predecessor : undefined);
    if (original && (format(original) === format(node) || sameProjection(original, node))) {
      const identity = previousIds.get(original.id)!;
      if (!claimed.has(identity)) {
        identities.set(node.id, identity);
        claimed.add(identity);
        continue;
      }
    }
    identities.set(node.id, JSON.stringify([node.id, state.id]));
  }

  componentHistory.set(state, identities);
  return identities;
}

function sameBinding(values: Quantity[]): boolean {
  return values.every(value => sameQuantity(values[0], value));
}

function definitionAt(state: DerivationStep) {
  return state.expressions[0] && assignment(state.expressions[0]);
}

function inputStatus(link: Link, state: ConnectionState, detail: string): InputPort {
  return { id: link.id, handle: inputHandle(link), state, detail };
}

export function workspaceSignals(project: Project, getState: GetState, invalid: ReadonlySet<string> = new Set()) {
  const expressions = new Map(project.items.flatMap(item => item.kind === 'expression' ? [[item.id, item] as const] : []));
  const incoming = new Map<string, Link[]>();
  for (const link of project.links) {
    const links = incoming.get(link.target) ?? [];
    links.push(link);
    incoming.set(link.target, links);
  }

  const scopes = new Map<string, Pick<ExpressionSignal, 'scope' | 'variables' | 'inputs'>>();
  const bindings = new Map<string, Evaluation>();
  const visiting = new Set<string>();
  const signals = new Map<string, ExpressionSignal>();
  const keyFor = (item: ExpressionItem, state: DerivationStep) => JSON.stringify([item.id, state.id]);

  function namedResult(item: ExpressionItem, state: DerivationStep): Evaluation {
    if (invalid.has(item.id)) return unresolved('Invalid source expression');
    const key = keyFor(item, state);
    if (visiting.has(key)) return unresolved('Circular variable dependency');
    const cached = bindings.get(key);
    if (cached) return cached;

    visiting.add(key);
    const expression = state.expressions[0];
    const conditions = state.conditions[0] ?? [];
    const { scope } = resolveInputs(item, new Set(requiredVariables(expression, conditions)));
    const result = evaluateStructure(expression, scope, conditions).result;
    visiting.delete(key);
    bindings.set(key, result);
    return result;
  }

  function resolveInputs(item: ExpressionItem, required: Set<string>) {
    const inputs = new Map<string, InputPort>();
    const candidates = new Map<string, { link: Link; source: string; result: Evaluation }[]>();
    const values = new Map<string, Quantity>();
    const blocked = new Map<string, string>();
    const variables: VariableBinding[] = [];

    for (const link of incoming.get(item.id) ?? []) {
      const source = expressions.get(link.source);
      const head = source && getState(source, link.sourceHandle, link.followView);
      const definition = head && !link.sourceHandle?.startsWith(componentPrefix) ? definitionAt(head) : undefined;

      if (source && invalid.has(source.id)) {
        inputs.set(link.id, inputStatus(link, 'unresolved', 'Invalid source expression.'));
      }
      if (!source || !head || !definition) {
        if (!inputs.has(link.id)) inputs.set(link.id, inputStatus(link, 'incompatible', 'Requires a named variable binding.'));
        continue;
      }

      const { name } = definition;
      if (!required.has(name)) {
        if (!inputs.has(link.id)) inputs.set(link.id, inputStatus(link, 'unused', 'Variable ' + name + ' is not used in this expression.'));
        continue;
      }

      const named = candidates.get(name) ?? [];
      named.push({ link, source: source.name + ' · ' + format(head.expressions[0]), result: namedResult(source, head) });
      candidates.set(name, named);
    }

    for (const name of required) {
      const connected = candidates.get(name) ?? [];
      const sources = connected.map(candidate => candidate.source);
      const resolved = connected.flatMap(candidate => candidate.result.state === 'resolved' ? [candidate.result] : []);
      const conflict = !sameBinding(resolved);
      const unavailable = connected.find(candidate => candidate.result.state !== 'resolved');
      let binding: VariableBinding;

      if (conflict) {
        const detail = 'Conflicting bindings for ' + name;
        blocked.set(name, detail);
        binding = { name, sources, state: 'conflicting', detail };
      } else if (unavailable) {
        const result = unavailable.result;
        const detail = 'reason' in result ? result.reason : 'Requires a numerical binding';
        blocked.set(name, detail);
        binding = { name, sources, state: 'unresolved', detail };
      } else if (resolved.length) {
        const value = resolved[0];
        const detail = resolved.length > 1 ? 'Identical bindings for ' + name : undefined;
        values.set(name, value);
        binding = { name, sources, value, state: 'connected', detail };
      } else {
        const fallback = Object.hasOwn(item.manualBindings ?? {}, name) ? item.manualBindings?.[name] : undefined;
        const value = fallback ? manualQuantity(fallback) : undefined;
        if (value) values.set(name, value);
        binding = { name, sources, value, state: value ? 'manual' : 'missing' };
      }

      variables.push(binding);
      for (const candidate of connected) {
        const status = conflict ? 'conflicting' : candidate.result.state === 'resolved' ? 'active' : 'unresolved';
        inputs.set(candidate.link.id, inputStatus(candidate.link, status,
          binding.detail ?? (status === 'active' ? 'Binding for ' + name : 'Waiting for ' + name)));
      }
    }

    return {
      scope: { values, blocked },
      variables,
      inputs: (incoming.get(item.id) ?? []).flatMap(link => {
        const status = inputs.get(link.id);
        return status ? [status] : [];
      }),
    };
  }

  function expression(item: ExpressionItem, state = getState(item)): ExpressionSignal {
    const key = keyFor(item, state);
    const cached = signals.get(key);
    if (cached) return cached;

    const definition = definitionAt(state);
    const named = definition && namedResult(item, state);
    let context = scopes.get(key);
    if (!context) {
      const names = state.expressions.flatMap((line, index) => requiredVariables(line, state.conditions[index]));
      context = resolveInputs(item, new Set(names));
      scopes.set(key, context);
    }
    const trees = state.expressions.map((line, index) => evaluateStructure(line, context.scope, state.conditions[index]));
    const result = invalid.has(item.id) ? unresolved('Invalid source expression')
      : named ?? trees[0]?.result ?? unresolved('Missing expression');
    const components = new Map<string, StructureNode>();
    const identities = componentIdentities(item, state);

    function identify(node: StructureNode) {
      node.identity = identities.get(node.expression.id) ?? node.expression.id;
      node.children.forEach(identify);
    }

    function addComponents(node: StructureNode) {
      components.set(componentPrefix + node.identity, node);
      node.children.forEach(addComponents);
    }

    if (!invalid.has(item.id)) {
      for (const tree of trees) {
        identify(tree);
        const body = assignment(tree.expression);
        if (body) {
          let root = tree;
          while (root.expression.id !== body.id && root.children.length) root = root.children[0];
          addComponents(root.children[1]);
        } else if (tree.children.length) {
          tree.children.forEach(addComponents);
        } else {
          addComponents(tree);
        }
      }
    }

    const signal = { ...context, result, binding: definition && { name: definition.name, result }, trees, components };
    signals.set(key, signal);
    return signal;
  }

  function ports(item: ExpressionItem, signal: ExpressionSignal): ComponentPort[] {
    const occupied = new Set(project.links.filter(link => link.source === item.id && link.sourceHandle?.startsWith(componentPrefix))
      .map(link => link.sourceHandle!));
    const available = [...signal.components].map(([handle, node]) => ({
      handle, node, occupied: occupied.delete(handle), label: format(node.expression),
    }));
    return [...available, ...[...occupied].map(handle => ({ handle, occupied: true, label: 'Component unavailable' }))];
  }

  function outgoing(link: Link) {
    const source = expressions.get(link.source);
    if (!source) return;
    const signal = expression(source, getState(source, link.sourceHandle, link.followView));
    if (link.sourceHandle === structureOutput) {
      return { ...signal, trees: invalid.has(source.id) ? [] : signal.trees, structural: true };
    }
    if (link.sourceHandle?.startsWith(componentPrefix)) {
      const node = signal.components.get(link.sourceHandle);
      return {
        result: node?.result ?? unresolved('Component unavailable'), trees: node ? [node] : [], structural: true,
        scope: signal.scope, variables: signal.variables,
      };
    }
    return { result: signal.result, trees: [], structural: false };
  }

  return { expression, ports, outgoing, incoming };
}
