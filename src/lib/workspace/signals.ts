import { evaluateLinePosition, numberLineState } from '../engine/spatial/number-line';
import { triangleEquation } from '../engine/geometry/triangle-equations';
import { isTriangleKey, type TriangleKey } from '../engine/geometry/triangle-model';
import { isTrig } from '../engine/mathematics/trigonometry';
import {
  assignment,
  convertQuantity,
  evaluateStructure,
  manualQuantity,
  requiredVariables,
  sameQuantity,
  unresolved,
  type Evaluation,
  type EvaluationScope,
  type Quantity,
  type StructureNode,
  type SymbolicQuantity,
} from '../engine/mathematics/evaluation';
import { format, parse, walk, type Expr } from '../engine/mathematics/expression';
import { freshIdentities, rationalTree, substituteSymbols } from '../engine/mathematics/structure';
import { mapConditions } from '../engine/mathematics/constraints';
import {
  projectGeometry,
  unavailable,
  type GeometryProjection,
  type GeometryReading,
} from '../engine/geometry/geometry';
import { shapes } from '../engine/geometry/definitions';
import { findUnit, type UnitId } from '../engine/measurement/units';
import { sameProjection } from '../engine/mathematics/semantics';
import { stepAt, type DerivationStep } from './derivations';
import type { ExpressionItem, Link, Project } from './project';

export const structureOutput = 'structure';
export const componentPrefix = 'component:';
export const vacantInput = (item: { vacantInput?: string | undefined }): string =>
  item.vacantInput ?? 'input:new';
export const inputHandle = (link: Link): string => link.targetHandle ?? 'input:' + link.id;
export const isStructuralOutput = (handle?: string): boolean =>
  handle === structureOutput || !!handle?.startsWith(componentPrefix);

export const geometryOutputPrefix = 'geometry:';
const geometryInputPrefix = 'input:geometry:';
export const geometryInput = (key: string): string => geometryInputPrefix + key;
export const geometryOutput = (key: string): string => geometryOutputPrefix + key;

export function geometryPortAvailable(
  item: ExpressionItem,
  handle: string,
  links: readonly Link[],
): boolean {
  const state = item.derivation?.steps[0]?.geometry;
  if (!state) return false;
  return (
    !!shapes.get(state.shape)?.fields.some((field) => geometryInput(field.key) === handle) &&
    !links.some((link) => link.target === item.id && link.targetHandle === handle)
  );
}

export function isGeometryOutput(item: ExpressionItem, handle: string): boolean {
  const state = item.derivation?.steps[0]?.geometry;
  const shape = state && shapes.get(state.shape);
  return (
    !!shape &&
    (shape.outputs.some((output) => geometryOutput(output.key) === handle) ||
      shape.fields.some((field) => geometryOutput(field.key) === handle))
  );
}

export function magnitudeTree(quantity: Quantity): Expr {
  if (quantity.symbolicExact && !quantity.exact) return parse(quantity.symbolicExact);
  const tree = parse(String(quantity.value).replace(/e([+-]?\d+)$/, '·10^($1)'));
  return quantity.exact ? rationalTree(quantity.exact, freshIdentities(tree, 'measurement')) : tree;
}

export function scopedMagnitude(
  expression: Expr,
  conditions: string[],
  scope: EvaluationScope,
): {
  expression: Expr;
  conditions: string[];
} {
  const replacements = new Map(
    [...scope.values].flatMap(([name, value]) =>
      !value.unit || value.unit === '1' ? [[name, magnitudeTree(value)] as const] : [],
    ),
  );
  const substitute = (tree: Expr) => substituteSymbols(tree, replacements);
  return { expression: substitute(expression), conditions: mapConditions(conditions, substitute) };
}

function measuredValue(result: Evaluation, unit: UnitId | undefined): Evaluation {
  if (!unit || result.state !== 'resolved') return result;
  if (!result.unit || result.unit === '1') return { ...result, unit };
  if (findUnit(result.unit)?.dimension !== findUnit(unit)?.dimension) {
    return { state: 'undefined', reason: 'The result has incompatible measurement dimensions.' };
  }
  return convertQuantity(result, unit);
}

export type ConnectionState =
  'active' | 'unused' | 'unresolved' | 'incompatible' | 'conflicting' | 'available';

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
  detail?: string | undefined;
}

export interface ExpressionSignal {
  result: Evaluation;
  binding?: { name: string; result: Evaluation } | undefined;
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
  const identities = new Map(nodes.map((node) => [node.id, node.id]));
  const history = item.derivation;
  const parent = history && state.parent ? stepAt(history, state.parent) : undefined;
  if (!parent) return identities;

  const previousIds = componentIdentities(item, parent);
  const previous = new Map(parent.expressions.flatMap(walk).map((node) => [node.id, node]));
  const lineage = state.changes.flatMap((entry) => entry.change.provenance);
  const currentIds = new Set(identities.keys());
  const claimed = new Set<string>();

  for (const node of nodes) {
    const sameId = previous.get(node.id);
    const predecessors = new Set(
      lineage.filter((pair) => pair.to === node.id && previous.has(pair.from)).map((pair) => pair.from),
    );
    const predecessorId = predecessors.values().next().value;
    const predecessor =
      predecessors.size === 1 && predecessorId !== undefined ? previous.get(predecessorId) : undefined;
    const forwarded =
      predecessor &&
      !currentIds.has(predecessor.id) &&
      new Set(
        lineage
          .filter((pair) => pair.from === predecessor.id && currentIds.has(pair.to))
          .map((pair) => pair.to),
      ).size === 1;
    const original = sameId ?? (forwarded ? predecessor : undefined);
    if (original && (format(original) === format(node) || sameProjection(original, node))) {
      const identity = previousIds.get(original.id);
      if (identity !== undefined && !claimed.has(identity)) {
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

function definitionAt(state: DerivationStep) {
  return state.expressions[0] && assignment(state.expressions[0]);
}

function namedGeometryOutput(state: DerivationStep, handle?: string) {
  if (!state.geometry || !handle?.startsWith(geometryOutputPrefix)) return;
  const shape = shapes.get(state.geometry.shape);
  const output = shape?.outputs.find((entry) => geometryOutput(entry.key) === handle);
  const field = shape?.fields.find((entry) => geometryOutput(entry.key) === handle);
  return output?.symbol ?? field?.key;
}

function inputStatus(link: Link, state: ConnectionState, detail: string): InputPort {
  return { id: link.id, handle: inputHandle(link), state, detail };
}

interface OutgoingSignal {
  result: Evaluation;
  trees: StructureNode[];
  structural: boolean;
  scope?: EvaluationScope;
  variables?: VariableBinding[];
  reading?: GeometryReading;
}

interface GeometrySignal {
  projection: GeometryProjection;
  inputs: InputPort[];
}

function combineParameterReadings(first: GeometryReading, second: GeometryReading, field: string) {
  if (first.status === 'invalid') return first;
  if (second.status === 'invalid') return second;

  if (first.result.state === 'resolved' && second.result.state === 'resolved') {
    const physicalUnit = [first.result.unit, second.result.unit].find((unit) => unit && unit !== '1');
    const withUnit = (quantity: Quantity) =>
      quantity.unit && quantity.unit !== '1' ? quantity : { ...quantity, unit: physicalUnit ?? '1' };
    if (sameQuantity(withUnit(first.result), withUnit(second.result))) {
      return first.measurement?.unit === '1' && physicalUnit ? second : first;
    }
    return unavailable('invalid', 'Conflicting connections for ' + field + '.');
  }

  if (
    first.measurement &&
    second.measurement &&
    first.measurement.unit === second.measurement.unit &&
    format(first.measurement.magnitude) === format(second.measurement.magnitude)
  )
    return first;
  return unavailable('unresolved', 'Waiting for matching measurements for ' + field + '.');
}

interface WorkspaceSignals {
  geometry: (item: ExpressionItem, state?: DerivationStep) => GeometrySignal | undefined;
  expression: (item: ExpressionItem, state?: DerivationStep) => ExpressionSignal;
  ports: (item: ExpressionItem, signal: ExpressionSignal) => ComponentPort[];
  outgoing: (link: Link) => OutgoingSignal | undefined;
  incoming: Map<string, Link[]>;
}

export function workspaceSignals(
  project: Project,
  getState: GetState,
  invalid: ReadonlySet<string> = new Set<string>(),
): WorkspaceSignals {
  const numberLines = new Map(
    project.items.flatMap((item) =>
      item.kind === 'spatial' && item.spec.kind === 'number-line' ? [[item.id, item] as const] : [],
    ),
  );
  const expressions = new Map(
    project.items.flatMap((item) => (item.kind === 'expression' ? [[item.id, item] as const] : [])),
  );
  const incoming = new Map<string, Link[]>();
  for (const link of project.links) {
    const links = incoming.get(link.target) ?? [];
    links.push(link);
    incoming.set(link.target, links);
  }

  const scopes = new Map<string, Pick<ExpressionSignal, 'scope' | 'variables' | 'inputs'>>();
  const bindings = new Map<string, Evaluation>();
  const geometries = new Map<string, GeometrySignal>();
  const visiting = new Set<string>();
  const signals = new Map<string, ExpressionSignal>();
  const keyFor = (item: ExpressionItem, state: DerivationStep) => JSON.stringify([item.id, state.id]);

  function namedResult(item: ExpressionItem, state: DerivationStep): Evaluation {
    if (invalid.has(item.id)) return unresolved('Invalid source expression');
    const key = keyFor(item, state);
    if (visiting.has(key)) return unresolved('Circular variable dependency');
    const cached = bindings.get(key);
    if (cached) return cached;

    const expression = state.expressions[0];
    if (!expression) return unresolved('Missing source expression');
    visiting.add(key);
    const conditions = state.conditions[0] ?? [];
    const { scope } = resolveInputs(item, new Set(requiredVariables(expression, conditions)));
    const result = measuredValue(
      evaluateStructure(expression, { ...scope, angleMode: state.angleMode }, conditions).result,
      state.unit,
    );
    visiting.delete(key);
    bindings.set(key, result);
    return result;
  }

  function resolveInputs(item: ExpressionItem, required: Set<string>) {
    const inputs = new Map<string, InputPort>();
    const candidates = new Map<
      string,
      {
        link: Link;
        source: string;
        result: Evaluation;
        symbolic?: SymbolicQuantity;
        measured?: boolean;
      }[]
    >();
    const symbolic = new Map<string, SymbolicQuantity>();
    const invalidVariables = new Map<string, string>();
    const values = new Map<string, Quantity>();
    const blocked = new Map<string, string>();
    const variables: VariableBinding[] = [];

    const links = incoming.get(item.id) ?? [];
    const measurementLinks = links.filter(
      (link) =>
        !link.targetHandle?.startsWith(geometryInputPrefix) &&
        link.sourceHandle?.startsWith(geometryOutputPrefix),
    );
    const handled = new Set<string>();
    let previousSize = -1;
    while (previousSize !== required.size) {
      previousSize = required.size;
      for (const link of measurementLinks) {
        if (handled.has(link.id)) continue;
        const source = expressions.get(link.source);
        const state = source && getState(source, link.sourceHandle, link.followView);
        const name = state && namedGeometryOutput(state, link.sourceHandle);
        if (!source || !name || !required.has(name)) continue;
        handled.add(link.id);

        const reading = outgoing(link)?.reading;
        const result = reading?.result ?? unresolved('Measurement unavailable');
        const named = candidates.get(name) ?? [];
        const candidate = { link, source: source.name + ' · ' + name, result, measured: true };
        if (reading?.status === 'unresolved' && reading.measurement) {
          const expression = reading.measurement.magnitude;
          requiredVariables(expression, reading.conditions).forEach((variable) =>
            required.add(variable),
          );
          named.push({
            ...candidate,
            symbolic: { ...reading.measurement, conditions: reading.conditions },
          });
        } else {
          named.push(candidate);
        }
        candidates.set(name, named);
      }
    }

    for (const link of links) {
      if (link.targetHandle?.startsWith(geometryInputPrefix)) continue;
      if (link.sourceHandle?.startsWith(geometryOutputPrefix)) {
        if (!handled.has(link.id))
          inputs.set(link.id, inputStatus(link, 'unused', 'This measurement name is unused.'));
        continue;
      }
      const numberLine = numberLines.get(link.source);
      if (numberLine) {
        const name = 'x';
        if (!required.has(name)) {
          inputs.set(link.id, inputStatus(link, 'unused', 'Position x is not used in this expression.'));
          continue;
        }
        const named = candidates.get(name) ?? [];
        const result = outgoing(link)?.result ?? unresolved('Number line position unavailable.');
        named.push({ link, source: numberLine.name + ' · x', result });
        candidates.set(name, named);
        continue;
      }
      const source = expressions.get(link.source);
      const head = source && getState(source, link.sourceHandle, link.followView);
      const definition =
        head && !link.sourceHandle?.startsWith(componentPrefix) ? definitionAt(head) : undefined;

      if (source && invalid.has(source.id)) {
        inputs.set(link.id, inputStatus(link, 'unresolved', 'Invalid source expression.'));
      }
      if (!source || !head || !definition) {
        if (!inputs.has(link.id))
          inputs.set(link.id, inputStatus(link, 'incompatible', 'Requires a named variable binding.'));
        continue;
      }

      const { name } = definition;
      if (!required.has(name)) {
        if (!inputs.has(link.id))
          inputs.set(
            link.id,
            inputStatus(link, 'unused', 'Variable ' + name + ' is not used in this expression.'),
          );
        continue;
      }

      const named = candidates.get(name) ?? [];
      const line = head.expressions[0];
      if (!line) continue;
      named.push({
        link,
        source: source.name + ' · ' + format(line),
        result: namedResult(source, head),
        measured: !!head.unit,
      });
      candidates.set(name, named);
    }

    for (const name of required) {
      const connected = candidates.get(name) ?? [];
      const sources = connected.map((candidate) => candidate.source);
      const resolved = connected.flatMap((candidate) =>
        candidate.result.state === 'resolved' ? [candidate.result] : [],
      );
      const preferred = resolved.find((value) => value.exact) ?? resolved[0];
      const conflict =
        preferred !== undefined && resolved.some((value) => !sameQuantity(preferred, value));
      const unavailable = connected.find((candidate) => candidate.result.state !== 'resolved');
      let binding: VariableBinding;

      if (conflict) {
        const detail = 'Conflicting bindings for ' + name;
        blocked.set(name, detail);
        binding = { name, sources, state: 'conflicting', detail };
      } else if (unavailable?.symbolic && connected.length === 1) {
        symbolic.set(name, unavailable.symbolic);
        binding = { name, sources, state: 'unresolved', detail: format(unavailable.symbolic.magnitude) };
      } else if (unavailable) {
        const result = unavailable.result;
        const detail = 'reason' in result ? result.reason : 'Requires a numerical binding';
        if (unavailable.measured && result.state === 'undefined') invalidVariables.set(name, detail);
        else blocked.set(name, detail);
        binding = { name, sources, state: 'unresolved', detail };
      } else if (preferred) {
        const value = preferred;
        const detail = resolved.length > 1 ? 'Identical bindings for ' + name : undefined;
        values.set(name, value);
        binding = { name, sources, value, state: 'connected', detail };
      } else {
        const fallback = Object.hasOwn(item.manualBindings ?? {}, name)
          ? item.manualBindings?.[name]
          : undefined;
        let value: Quantity | undefined;
        try {
          value = fallback ? manualQuantity(fallback) : undefined;
        } catch {
          // Invalid draft assignments do not bind.
        }
        if (value) values.set(name, value);
        binding = value
          ? { name, sources, value, state: 'manual' }
          : { name, sources, state: 'missing' };
      }

      variables.push(binding);
      for (const candidate of connected) {
        const status = conflict
          ? 'conflicting'
          : candidate.result.state === 'resolved'
            ? 'active'
            : 'unresolved';
        inputs.set(
          candidate.link.id,
          inputStatus(
            candidate.link,
            status,
            binding.detail ?? (status === 'active' ? 'Binding for ' + name : 'Waiting for ' + name),
          ),
        );
      }
    }

    return {
      scope: { values, blocked, symbolic, invalid: invalidVariables },
      variables,
      inputs: (incoming.get(item.id) ?? []).flatMap((link) => {
        const status = inputs.get(link.id);
        return status ? [status] : [];
      }),
    };
  }

  function geometry(item: ExpressionItem, state = getState(item)): GeometrySignal | undefined {
    if (!state.geometry) return;
    const key = 'geometry:' + keyFor(item, state);
    const cached = geometries.get(key);
    if (cached) return cached;
    if (visiting.has(key)) return;

    visiting.add(key);
    try {
      const readings = new Map<string, GeometryReading>();
      const incomingLinks = incoming.get(item.id) ?? [];
      const direct = incomingLinks.flatMap((link) => {
        if (link.targetHandle?.startsWith(geometryInputPrefix)) {
          return [{ link, field: link.targetHandle.slice(geometryInputPrefix.length) }];
        }
        if (state.geometry?.shape !== 'triangle' || link.sourceHandle?.startsWith(componentPrefix)) {
          return [];
        }

        const source = expressions.get(link.source);
        if (!source) return [];
        const step = getState(source, link.sourceHandle, link.followView);
        if (step.geometry) {
          const name = namedGeometryOutput(step, link.sourceHandle);
          return name && isTriangleKey(name) ? [{ link, field: name }] : [];
        }
        const expression = step.expressions[0];
        const equation = expression && triangleEquation(expression, state.geometry.symbols);
        if (!equation) return [];
        return [{ link, field: equation.key }];
      });
      for (const { link, field } of direct) {
        const target =
          state.geometry.shape === 'triangle' && isTriangleKey(field)
            ? { key: field, symbols: state.geometry.symbols }
            : undefined;
        const reading =
          outgoing(link, target)?.reading ??
          unavailable('unresolved', 'Waiting for a compatible source measurement.');
        const previous = readings.get(field);
        readings.set(field, previous ? combineParameterReadings(previous, reading, field) : reading);
      }
      const initial = projectGeometry(state.geometry, readings);
      const context = resolveInputs(item, new Set(initial.variables));
      const projection =
        context.scope.values.size ||
        context.scope.blocked.size ||
        context.scope.symbolic?.size ||
        context.scope.invalid?.size
          ? projectGeometry(state.geometry, readings, context.scope)
          : initial;
      const inputs = [
        ...context.inputs.filter((input) => !direct.some(({ link }) => link.id === input.id)),
        ...direct.map(({ link, field }) => {
          const reading = projection.dimensions.get(field);
          if (!reading) return inputStatus(link, 'incompatible', 'Dimension unavailable.');
          return inputStatus(
            link,
            reading.measurementState === 'conflicting'
              ? 'conflicting'
              : reading.status === 'valid'
                ? 'active'
                : 'unresolved',
            'reason' in reading.result ? reading.result.reason : 'Connected measurement',
          );
        }),
      ];
      const signal = { projection, inputs };
      geometries.set(key, signal);
      return signal;
    } finally {
      visiting.delete(key);
    }
  }

  function expression(item: ExpressionItem, state = getState(item)): ExpressionSignal {
    const key = keyFor(item, state);
    const cached = signals.get(key);
    if (cached) return cached;

    const definition = definitionAt(state);
    const named = definition && namedResult(item, state);
    let context = scopes.get(key);
    if (!context) {
      const names = state.expressions.flatMap((line, index) =>
        requiredVariables(line, state.conditions[index]),
      );
      context = resolveInputs(item, new Set(names));
      scopes.set(key, context);
    }
    const scope = { ...context.scope, angleMode: state.angleMode };
    const trees = state.expressions.map((line, index) => {
      const tree = evaluateStructure(line, scope, state.conditions[index]);
      return { ...tree, result: measuredValue(tree.result, state.unit) };
    });
    const result = invalid.has(item.id)
      ? unresolved('Invalid source expression')
      : (named ?? trees[0]?.result ?? unresolved('Missing expression'));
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
          while (root.expression.id !== body.id && root.children[0]) root = root.children[0];
          const assigned = root.children[1];
          if (assigned) addComponents(assigned);
        } else if (tree.children.length) {
          tree.children.forEach(addComponents);
        } else {
          addComponents(tree);
        }
      }
    }

    const signal = {
      ...context,
      scope,
      result,
      binding: definition && { name: definition.name, result },
      trees,
      components,
    };
    signals.set(key, signal);
    return signal;
  }

  function ports(item: ExpressionItem, signal: ExpressionSignal): ComponentPort[] {
    const occupied = new Set(
      project.links
        .filter((link) => link.source === item.id && link.sourceHandle?.startsWith(componentPrefix))
        .flatMap((link) => (link.sourceHandle ? [link.sourceHandle] : [])),
    );
    const available = [...signal.components].map(([handle, node]) => ({
      handle,
      node,
      occupied: occupied.delete(handle),
      label: format(node.expression),
    }));
    return [
      ...available,
      ...[...occupied].map((handle) => ({ handle, occupied: true, label: 'Component unavailable' })),
    ];
  }

  function outgoing(
    link: Link,
    triangleTarget?: { key: TriangleKey; symbols?: Record<string, string> | undefined },
  ): OutgoingSignal | undefined {
    const source = expressions.get(link.source);
    if (!source) {
      const line = numberLines.get(link.source);
      if (!line) return;
      const key = 'number-line:' + line.id;
      const binding = incoming.get(line.id)?.find((entry) => entry.binding);
      if (visiting.has(key)) {
        return { result: unresolved('Circular number line dependency.'), trees: [], structural: false };
      }
      const origin = expressions.get(binding?.source ?? line.spec.expressionId ?? '');
      const manual = numberLineState(line.spec.parameters).position;
      let result: Evaluation = { state: 'resolved', value: manual };
      if (origin) {
        const state = getState(origin, binding?.sourceHandle, binding?.followView);
        const written = state.expressions[0];
        visiting.add(key);
        try {
          result =
            written && !invalid.has(origin.id)
              ? evaluateLinePosition(written, expression(origin, state).scope, state.conditions[0])
              : unresolved('The bound expression has no numeric position.');
        } finally {
          visiting.delete(key);
        }
      }
      if (result.state !== 'resolved') return { result, trees: [], structural: false };

      const magnitude = magnitudeTree(result);
      return {
        result,
        trees: [],
        structural: false,
        reading: {
          status: 'valid',
          result,
          measurement: { magnitude, unit: result.unit ?? '1' },
          conditions: [],
        },
      };
    }
    const state = getState(source, link.sourceHandle, link.followView);
    if (state.geometry) {
      const projection = geometry(source, state)?.projection;
      if (!projection) {
        const reading = unavailable('unresolved', 'Circular geometry dependency.');
        return { reading, result: reading.result, trees: [], structural: false };
      }
      const key = link.sourceHandle?.startsWith(geometryOutputPrefix)
        ? link.sourceHandle.slice(geometryOutputPrefix.length)
        : projection.outputs[0]?.definition.key;
      const reading =
        projection.outputs.find((entry) => entry.definition.key === key) ??
        (projection.triangle?.outputsBlocked
          ? unavailable('invalid', 'Resolve conflicting or impossible triangle constraints.')
          : key && projection.dimensions.get(key));
      if (!reading || !reading.measurement || reading.status === 'invalid') {
        const missing = reading || unavailable('unresolved', 'Measurement unavailable.');
        return { reading: missing, result: missing.result, trees: [], structural: false };
      }
      const scoped = scopedMagnitude(
        reading.measurement.magnitude,
        reading.conditions,
        projection.scope,
      );
      const measurement = { ...reading.measurement, magnitude: scoped.expression };
      return {
        reading: { ...reading, measurement, conditions: scoped.conditions },
        result: reading.result,
        trees: [],
        structural: false,
      };
    }
    const key = 'outgoing:' + keyFor(source, state);
    if (visiting.has(key)) {
      const reading = unavailable('unresolved', 'Circular expression dependency.');
      return { reading, result: reading.result, trees: [], structural: false };
    }
    visiting.add(key);
    let signal: ExpressionSignal;
    try {
      signal = expression(source, state);
    } finally {
      visiting.delete(key);
    }
    const component = link.sourceHandle?.startsWith(componentPrefix)
      ? signal.components.get(link.sourceHandle)
      : undefined;
    const equations =
      triangleTarget && !link.sourceHandle?.startsWith(componentPrefix)
        ? state.expressions.map((expression) => triangleEquation(expression, triangleTarget.symbols))
        : [];
    const equationIndex = equations.findIndex((equation) => equation?.key === triangleTarget?.key);
    const equation = equations[equationIndex];
    const written = equation?.formula ?? component?.expression ?? state.expressions[0];
    const conditions = state.conditions[equation ? equationIndex : 0] ?? [];
    const result = equation
      ? measuredValue(evaluateStructure(equation.magnitude, signal.scope, conditions).result, state.unit)
      : (component?.result ?? signal.result);
    let reading: GeometryReading | undefined;
    if (result.state === 'undefined' || invalid.has(source.id)) {
      reading = unavailable(
        'invalid',
        'reason' in result ? result.reason : 'Invalid source expression.',
      );
    } else if (
      written &&
      result.state !== 'truth' &&
      (!link.sourceHandle?.startsWith(componentPrefix) || component)
    ) {
      const expression = equation?.magnitude ?? assignment(written)?.body ?? written;
      const scoped = scopedMagnitude(expression, conditions, signal.scope);
      const measured = result.state === 'resolved' && result.unit && result.unit !== '1' && !state.unit;
      const modeSensitive =
        state.angleMode === 'deg' &&
        walk(written).some(
          (node) => node.kind === 'operation' && (isTrig(node.op) || node.op === 'angle'),
        );
      const usesMeasuredBinding = requiredVariables(expression, conditions).some((name) => {
        const unit = signal.scope.values.get(name)?.unit;
        return (unit && unit !== '1') || signal.scope.symbolic?.has(name);
      });
      const magnitude =
        result.state === 'resolved' && (measured || modeSensitive || usesMeasuredBinding)
          ? magnitudeTree(result)
          : scoped.expression;
      reading = {
        status: result.state === 'resolved' ? 'valid' : 'unresolved',
        result,
        measurement: {
          magnitude,
          unit: (result.state === 'resolved' && result.unit) || state.unit || '1',
        },
        conditions: magnitude === scoped.expression ? scoped.conditions : [],
        equation: equation?.formula,
        angleMode: state.angleMode,
      };
    }
    if (link.sourceHandle === structureOutput) {
      return {
        ...signal,
        trees: invalid.has(source.id) ? [] : signal.trees,
        structural: true,
        ...(reading && { reading }),
      };
    }
    if (link.sourceHandle?.startsWith(componentPrefix)) {
      const node = signal.components.get(link.sourceHandle);
      return {
        result: node?.result ?? unresolved('Component unavailable'),
        trees: node ? [node] : [],
        structural: true,
        scope: signal.scope,
        variables: signal.variables,
        ...(reading && { reading }),
      };
    }
    return { result: signal.result, trees: [], structural: false, ...(reading && { reading }) };
  }

  return { expression, geometry, ports, outgoing, incoming };
}
