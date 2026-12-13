import {
  surveyModes,
  triangleAngles,
  triangleClasses,
  triangleRelationships,
  triangleSides,
} from '../engine/geometry/triangle-model';
import { maximumVisualScale, minimumVisualScale } from '../engine/geometry/visual-scale';
import * as z from 'zod/mini';
import { operator, type Expr } from '../engine/mathematics/expression';
import { shapeIds, shapes } from '../engine/geometry/definitions';
import { findUnit, unitFor, type UnitId } from '../engine/measurement/units';
import type { Project } from '../workspace/project';

const symbolPattern = /^\p{L}(?:_[\p{L}\d]+)?$/u;
const text = z.string();
const finite = z.number();
const point = z.object({ x: finite, y: finite });
const names = z.array(text);
const easing = z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']);

const expression: z.ZodMiniType<Expr> = z.discriminatedUnion('kind', [
  z.object({
    id: text,
    kind: z.literal('number'),
    value: z.string().check(z.regex(/^-?(?:\d+(?:\.\d*)?|\.\d+)$/)),
  }),
  z.object({ id: text, kind: z.literal('symbol'), value: z.string().check(z.regex(symbolPattern)) }),
  z
    .object({
      id: text,
      kind: z.literal('operation'),
      op: text,
      args: z.pipe(
        z.array(z.lazy((): z.ZodMiniType<Expr> => expression)).check(z.minLength(1), z.maxLength(2)),
        z.transform(([first, second]): [Expr] | [Expr, Expr] => {
          if (!first) throw new Error('A mathematical operation requires operands.');
          return second ? [first, second] : [first];
        }),
      ),
    })
    .check(
      z.refine((node) => {
        const definition = operator(node.op);
        return definition !== undefined && node.args.length === (definition.form === 'infix' ? 2 : 1);
      }),
    ),
]);

const snapshot = z.array(expression).check(z.minLength(1), z.maxLength(16));
const transformation = z.object({
  label: text,
  before: expression,
  after: expression,
  verdict: z.object({ status: z.enum(['valid', 'invalid', 'unverified']), reason: text }),
  provenance: z.array(z.object({ from: text, to: text })),
});

const mathematicalChange = z.extend(transformation, {
  rule: text,
  proof: z.enum(['equivalent', 'solution-set', 'conditional', 'modification', 'unverified']),
  conditions: names,
  request: z.optional(
    z.object({
      rule: text,
      source: text,
      target: z.optional(text),
      placement: z.optional(z.enum(['before', 'after', 'onto'])),
      argument: z.optional(text),
      sourceReference: z.optional(z.object({ tile: text, step: text, element: text })),
    }),
  ),
  affected: z.optional(z.object({ before: names, after: names })),
  animation: z.optional(text),
});

const referenceOptions = z.record(text, z.union([finite, z.boolean()]));

const item = z.object({
  help: z.optional(
    z.object({
      enabled: z.boolean(),
      selected: z.optional(z.record(text, z.boolean())),
      expanded: z.optional(names),
      options: z.optional(z.record(text, referenceOptions)),
      layout: z.optional(z.enum(['auto', 'columns'])),
      animate: z.optional(z.boolean()),
    }),
  ),
  id: text,
  name: text,
  position: point,
  group: z.optional(text),
  dimensions: z.optional(
    z.object({
      width: z.number().check(z.minimum(170), z.maximum(1600)),
      height: z.number().check(z.minimum(125), z.maximum(1200)),
    }),
  ),
  vacantInput: z.optional(z.string().check(z.startsWith('input:'))),
});

const unit = z.pipe(
  text,
  z.transform((id): UnitId => {
    const registered = findUnit(id);
    if (!registered) throw new Error('The workspace contains an unregistered measurement unit.');
    return registered.id;
  }),
);
const geometry = z
  .pipe(
    z.object({
      shape: z.enum(shapeIds),
      baseUnit: z.enum(['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd', 'mi']),
      automaticUnits: z.optional(z.boolean()),
      dimensions: z.record(text, z.object({ text, unit })),
      symbols: z.optional(z.record(text, z.string().check(z.regex(symbolPattern)))),
      representations: z.optional(z.record(text, z.object({ source: expression, expression }))),
      assignments: z.record(z.string().check(z.regex(symbolPattern)), text),
      outputUnits: z.record(text, unit),
      parts: z
        .array(
          z.object({
            shape: z.enum(['square', 'rectangle']),
            mode: z.enum(['add', 'subtract']),
            x: text,
            y: text,
            width: text,
            height: text,
          }),
        )
        .check(z.maxLength(24)),
      scales: z.array(text),
      pose: z.object({ ...point.shape, angle: finite, reflected: z.boolean() }),
      starterSides: z.optional(z.array(z.enum(triangleSides))),
      altitudes: z.optional(
        z.partial(
          z.object({
            a: z.object({ text, unit }),
            b: z.object({ text, unit }),
            c: z.object({ text, unit }),
          }),
        ),
      ),
      triangle: z.optional(
        z.object({
          base: z.enum(triangleSides),
          classification: z.enum(triangleClasses),
          rightAngle: z.enum(triangleAngles),
          apex: z.enum(triangleAngles),
          reference: z.enum(triangleAngles),
          solution: z.optional(z.int().check(z.minimum(0))),
          solutionBasis: z.optional(text),
          areaFormula: z.optional(z.enum(['base-height', 'heron', 'trig-area'])),
          explore: z.optional(z.enum(triangleRelationships)),
          survey: z.optional(
            z.object({
              mode: z.enum(surveyModes),
              observer: z.optional(z.enum(triangleAngles)),
              against: z.optional(z.enum(triangleAngles)),
              bearing: z.optional(text),
              observed: z.optional(text),
              clockwise: z.optional(z.boolean()),
              verticalFoot: z.optional(z.boolean()),
            }),
          ),
        }),
      ),
      illustration: z.optional(
        z.enum(['triangle-pair', 'parallelogram-cut', 'trapezium-pair', 'decompose', 'layers', 'faces']),
      ),
    }),
    z.transform((state) => {
      if (state.shape !== 'triangle') return state;
      const dimensions = { ...state.dimensions };
      const definition = shapes.get('triangle');
      for (const field of definition?.fields ?? []) {
        if (!['a', 'b', 'c', 'h'].includes(field.key)) {
          dimensions[field.key] ??= { text: '', unit: unitFor(state.baseUnit, field.dimension) };
        }
      }
      return { ...state, dimensions };
    }),
  )
  .check(
    z.refine((state) => {
      const shape = shapes.get(state.shape);
      return (
        !!shape &&
        Object.keys(state.dimensions).length === shape.fields.length &&
        shape.fields.every((field) => {
          const entry = state.dimensions[field.key];
          return (
            entry &&
            (findUnit(entry.unit)?.dimension === field.dimension ||
              (state.shape === 'triangle' && entry.unit === '1' && field.dimension !== 4))
          );
        }) &&
        Object.values(state.altitudes ?? {}).every(
          (altitude) =>
            !!altitude && (altitude.unit === '1' || findUnit(altitude.unit)?.dimension === 1),
        ) &&
        (!state.illustration || !!shape.derivations?.includes(state.illustration)) &&
        (shape.id === 'composite' || !state.parts.length)
      );
    }),
  );

const expressionItem = z.extend(item, {
  kind: z.literal('expression'),
  expressions: snapshot,
  offsets: z.optional(z.record(text, point)),
  manualBindings: z.optional(z.record(z.string().check(z.regex(symbolPattern)), text)),
  structureExpanded: z.optional(z.boolean()),
  pendingEntry: z.optional(z.boolean()),
  geometryScale: z.optional(
    z.number().check(z.minimum(minimumVisualScale), z.maximum(maximumVisualScale)),
  ),
  geometryView: z.optional(
    z.object({
      outputs: z.optional(names),
      showAllInputs: z.optional(z.boolean()),
      annotationLevel: z.optional(z.enum(['symbols', 'values', 'relationships'])),
      angleUnit: z.optional(z.enum(['deg', 'rad'])),
      precision: z.optional(z.int().check(z.minimum(2), z.maximum(15))),
      format: z.optional(z.enum(['exact', 'decimal', 'scientific'])),
      visibility: z.optional(
        z.partial(
          z.object({
            labels: z.boolean(),
            angles: z.boolean(),
            vertices: z.boolean(),
            values: z.boolean(),
            roles: z.boolean(),
            overlay: z.boolean(),
            formulas: z.boolean(),
            results: z.boolean(),
            shading: z.boolean(),
            perimeter: z.boolean(),
            grid: z.boolean(),
            diagonals: z.boolean(),
            height: z.boolean(),
            construction: z.boolean(),
            indicators: z.boolean(),
            dimensionLines: z.boolean(),
            sides: z.boolean(),
            given: z.boolean(),
            derived: z.boolean(),
            reference: z.boolean(),
          }),
        ),
      ),
    }),
  ),
  derivation: z.optional(
    z.object({
      head: text,
      steps: z
        .array(
          z.object({
            id: text,
            parent: z.optional(text),
            group: z.optional(z.object({ id: text, label: text })),
            lineEdit: z.optional(z.literal(true)),
            expressions: snapshot,
            geometry: z.optional(geometry),
            angleMode: z.optional(z.enum(['rad', 'deg'])),
            unit: z.optional(unit),
            conditions: z.array(names),
            changes: z.array(z.object({ line: z.int(), change: mathematicalChange })),
          }),
        )
        .check(z.minLength(1)),
      branches: z.optional(
        z
          .array(
            z.object({
              id: text,
              name: text,
              tip: text,
              color: z.int().check(z.minimum(0)),
              parent: z.optional(text),
              fork: z.optional(text),
            }),
          )
          .check(z.minLength(1)),
      ),
      pins: z.optional(z.array(z.object({ id: text, branch: text, step: text, name: text }))),
    }),
  ),
});

const spatialItem = z.extend(item, {
  kind: z.literal('spatial'),
  spec: z.object({
    kind: text,
    expressionId: z.optional(text),
    followWrittenDenominator: z.optional(z.boolean()),
    parameters: z.record(text, finite),
  }),
});

const referenceItem = z.extend(item, {
  kind: z.literal('reference'),
  reference: text,
  parentId: z.optional(text),
  options: z.optional(referenceOptions),
  assessment: z.optional(
    z.record(
      text,
      z.object({
        correct: z.boolean(),
        response: z.object({
          text: z.string().check(z.maxLength(2000)),
          picks: names,
          matches: z.record(text, text),
          x: finite,
          y: finite,
          base: finite,
          height: finite,
          expression: z.optional(expression),
        }),
      }),
    ),
  ),
});

const canvas = z.object({
  version: z.literal(1),
  name: text,
  items: z.array(z.discriminatedUnion('kind', [expressionItem, spatialItem, referenceItem])),
  links: z.array(
    z.object({
      id: text,
      source: text,
      target: text,
      binding: z.optional(z.boolean()),
      followView: z.optional(z.boolean()),
      sourceHandle: z.optional(text),
      targetHandle: z.optional(z.string().check(z.startsWith('input:'))),
    }),
  ),
  clips: z.array(
    z.object({
      id: text,
      objectId: text,
      line: z.int(),
      start: finite,
      duration: finite,
      easing,
      solutionStep: z.optional(text),
      change: transformation,
    }),
  ),
  viewport: z.optional(
    z.object({ ...point.shape, zoom: z.number().check(z.minimum(0.035), z.maximum(2.5)) }),
  ),
  previewTime: z.optional(z.number().check(z.minimum(0))),
  views: z.optional(z.record(text, z.object({ tile: text, branch: text, step: text }))),
  transitions: z.optional(
    z.record(
      text,
      z.record(
        text,
        z.object({
          duration: z.number().check(z.minimum(0.1), z.maximum(20)),
          easing,
        }),
      ),
    ),
  ),
});

const workspace = z.extend(canvas, {
  activeReferenceCanvas: z.optional(text),
  mainSelection: z.optional(z.array(text)),
  referenceCanvases: z.optional(
    z.array(
      z.object({
        reference: text,
        presentation: z.optional(z.enum(['canvas', 'document'])),
        project: canvas,
        selection: z.optional(z.array(text)),
      }),
    ),
  ),
});

export function checkDepth(source: string): void {
  const maximumDepth = 180;
  let depth = 0;
  let inString = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (char === '"') {
      inString = !inString;
    } else if (inString && char === '\\') {
      index++;
    } else if (!inString) {
      if (char === '{' || char === '[') depth++;
      if (char === '}' || char === ']') depth--;
      if (depth > maximumDepth) throw new Error('The workspace contains excessively nested data.');
    }
  }
}

export function parseWorkspace(text: string): Project {
  checkDepth(text);
  const result = workspace.safeParse(JSON.parse(text));
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join('.');
    throw new Error(
      path
        ? `Invalid workspace data at ${path}: ${issue?.message}`
        : 'This file is not an Axiom workspace.',
    );
  }
  return result.data;
}
