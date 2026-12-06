import { connectedTriangleRule } from './triangle-connected';
import { required } from '../../invariant';
import { substituteSymbols } from '../mathematics/structure';
import { evaluateStructure, type EvaluationScope } from '../mathematics/evaluation';
import { format, parse, type Expr } from '../mathematics/expression';
import { mergeConditions } from '../mathematics/constraints';
import { convertMeasurement } from '../measurement/measurement';
import { unitFor, type LengthUnit } from '../measurement/units';
import type { GeometryOutput, GeometryProjection, GeometryReading } from './geometry';
import {
  resolveConstraints,
  type ConstraintFact,
  type ConstraintSolution,
  type ConstraintRule,
} from './constraint-solver';
import {
  triangleDefaults,
  triangleAngles,
  triangleSides,
  triangleKeys,
  type TriangleClass,
  type TriangleKey,
  type TriangleSettings,
} from './triangle-model';
import { heron, triangleRules, triangleVertex, triangleVertices } from './triangle-rules';
import { acceptsTriangle, closeMeasurement, inferredClasses } from './triangle-validation';
import { triangleDerivation } from './triangle-steps';
import { exactMagnitude } from '../mathematics/exact-display';
import {
  surveyConstraints,
  surveyConstraintExpression,
  surveyGeometry,
  surveyReadings,
  type TriangleSurvey,
} from './triangle-survey';

export type MeasurementState =
  'unspecified' | 'explicit' | 'connected' | 'derived' | 'classification' | 'conflicting';
export type TriangleStatus =
  'determined' | 'partial' | 'underdetermined' | 'ambiguous' | 'contradictory' | 'impossible';
type AreaFormula = NonNullable<TriangleSettings['areaFormula']>;

export interface TriangleProjection {
  settings: TriangleSettings;
  status: TriangleStatus;
  classificationConflict: boolean;
  outputsBlocked: boolean;
  conflicts: { key: string; reason: string }[];
  survey?: TriangleSurvey | undefined;
  surveyMeasurements: ReturnType<typeof surveyReadings>;
  inferred: TriangleClass[];
  alternatives: ConstraintSolution<TriangleKey>[];
  solutionBasis: string;
  selectedSolution?: number | undefined;
  facts: ConstraintSolution<TriangleKey>;
  areaFormulas: {
    key: AreaFormula;
    dependencies: TriangleKey[];
    status: 'valid' | 'conflicting' | 'incomplete';
    formula: Expr;
  }[];
}

export const triangleStatusLabels: Record<TriangleStatus, string> = {
  determined: 'Fully determined',
  partial: 'Partially determined',
  underdetermined: 'Underdetermined',
  ambiguous: 'Multiple valid solutions',
  contradictory: 'Conflicting constraints',
  impossible: 'Impossible or degenerate triangle',
};

type Projection = Pick<GeometryProjection, 'dimensions' | 'outputs' | 'derivation' | 'triangle'>;
const secondary = ['h', 'K', 'P'] as const;

export function projectTriangle(
  state: GeometryProjection['state'],
  definition: GeometryProjection['definition'],
  supplied: ReadonlyMap<string, GeometryReading>,
  linked: ReadonlyMap<string, GeometryReading>,
  scope: EvaluationScope,
  measurementBase: LengthUnit | undefined,
): Projection {
  const settings = state.triangle ?? triangleDefaults;
  const rules = triangleRules(settings, scope);
  const inputs = new Map<TriangleKey, ConstraintFact<TriangleKey>>();
  const connectedRules: ConstraintRule<TriangleKey>[] = [];
  const conflicts = new Set<TriangleKey>();
  const blocked = new Set<TriangleKey>();

  for (const key of triangleKeys) {
    const reading = supplied.get(key);
    if (!reading || reading.status === 'incomplete') continue;
    const rule = linked.has(key) && connectedTriangleRule(key, reading, scope, state.symbols);
    if (rule) {
      connectedRules.push(rule);
      blocked.add(key);
      continue;
    }
    if (reading.status === 'invalid') conflicts.add(key);
    if (reading.status === 'invalid' || (linked.has(key) && !reading.measurement)) blocked.add(key);
    if (reading.measurement && reading.status !== 'invalid') {
      inputs.set(key, {
        expression: reading.measurement.magnitude,
        value: reading.result.state === 'resolved' ? reading.result.value : undefined,
        dependencies: new Set([key]),
        equation: reading.equation,
      });
    }
  }

  let survey: TriangleSurvey | undefined;
  let surveyInvalid = false;
  try {
    for (const [key, degrees] of surveyConstraints(settings)) {
      const existing = inputs.get(key)?.value;
      if (existing !== undefined && !closeMeasurement(existing, degrees)) {
        conflicts.add(key);
        surveyInvalid = true;
      } else if (!inputs.has(key) && !blocked.has(key)) {
        inputs.set(key, {
          expression: surveyConstraintExpression(degrees),
          value: degrees,
          dependencies: new Set<TriangleKey>(),
          relationship: 'classification',
        });
      }
    }
    survey = surveyGeometry(settings);
  } catch {
    surveyInvalid = true;
  }

  const solutionBasis = JSON.stringify(
    triangleKeys.flatMap((key) => {
      const input = inputs.get(key);
      return input ? [[key, input.value ?? format(input.expression)]] : [];
    }),
  );

  function candidates(seed: ConstraintSolution<TriangleKey>) {
    return resolveConstraints(
      seed,
      [...connectedRules, ...rules.filter(({ target }) => !blocked.has(target))],
      (facts) => acceptsTriangle(facts, settings),
    );
  }

  // A complete set of sides gives independent checks for every other measurement.
  const sides = new Map(
    [...inputs].filter(([key]) => (triangleSides as readonly string[]).includes(key)),
  );
  const generic = () => triangleRules({ ...settings, classification: 'general' }, scope);
  const geometryOnly = (seed: ConstraintSolution<TriangleKey>) =>
    resolveConstraints(
      seed,
      [...connectedRules, ...generic().filter(({ target }) => !blocked.has(target))],
      (facts) => acceptsTriangle(facts, { ...settings, classification: 'general' }),
    );
  const independent = sides.size === 3 ? geometryOnly(sides)[0] : undefined;
  const hardSideFailure = sides.size === 3 && !acceptsTriangle(sides, triangleDefaults);
  if (independent) {
    for (const key of [...triangleAngles, ...secondary]) {
      const provided = inputs.get(key)?.value;
      const expected = independent.get(key)?.value;
      if (provided !== undefined && expected !== undefined && !closeMeasurement(provided, expected)) {
        inputs.delete(key);
        conflicts.add(key);
      }
    }
  }

  const consistencyRules = rules.filter(
    ({ target, relationship, needs }) =>
      (relationship === 'perimeter' && target === 'P') ||
      (relationship === 'base-height' && target === 'K') ||
      relationship === 'heron' ||
      (relationship === 'altitude' &&
        target === 'h' &&
        (needs.includes(settings.base) || triangleSides.every((key) => needs.includes(key)))),
  );

  function matchesMeasurements(facts: ConstraintSolution<TriangleKey>) {
    return consistencyRules.every((rule) => {
      const actual = facts.get(rule.target)?.value;
      if (actual === undefined || !rule.needs.every((key) => facts.get(key)?.value !== undefined))
        return true;
      const expected = rule.derive(facts)[0]?.value;
      return expected === undefined || closeMeasurement(actual, expected);
    });
  }

  let solutions = candidates(inputs).filter(matchesMeasurements);
  if (!solutions.length && !hardSideFailure) {
    // A redundant height, area or perimeter can disagree with otherwise sufficient measurements.
    for (const key of secondary) {
      const supplied = inputs.get(key)?.value;
      if (supplied === undefined) continue;
      const remaining = new Map(inputs);
      remaining.delete(key);
      const alternatives = candidates(remaining).filter(matchesMeasurements);
      if (
        alternatives.length &&
        alternatives.every((facts) => {
          const expected = facts.get(key)?.value;
          return expected !== undefined && !closeMeasurement(expected, supplied);
        })
      ) {
        conflicts.add(key);
        inputs.delete(key);
        solutions = alternatives;
        break;
      }
    }
  }

  if (!solutions.length && !hardSideFailure) {
    const suppliedAngles = triangleAngles.flatMap((angle) => inputs.get(angle)?.value ?? []);
    const total = suppliedAngles.reduce((sum, angle) => sum + angle, 0);
    if (suppliedAngles.length === 3 && !closeMeasurement(total, 180)) {
      for (const angle of triangleAngles) {
        conflicts.add(angle);
        inputs.delete(angle);
      }
      solutions = candidates(inputs).filter(matchesMeasurements);
    }
  }

  const classificationConflict =
    !solutions.length &&
    settings.classification !== 'general' &&
    !hardSideFailure &&
    geometryOnly(inputs).some(matchesMeasurements);
  if (classificationConflict) solutions = geometryOnly(inputs).filter(matchesMeasurements);
  const distinct: typeof solutions = [];
  for (const solution of solutions) {
    if (
      !distinct.some(
        (other) =>
          [...solution].every(([key, fact]) => {
            const previous = other.get(key);
            return fact.value !== undefined && previous?.value !== undefined
              ? closeMeasurement(fact.value, previous.value)
              : previous && format(fact.expression) === format(previous.expression);
          }) && other.size === solution.size,
      )
    )
      distinct.push(solution);
  }
  solutions = distinct;

  const requestedSolution =
    !settings.solutionBasis || settings.solutionBasis === solutionBasis ? settings.solution : undefined;
  const selectedSolution =
    requestedSolution !== undefined && solutions[requestedSolution] ? requestedSolution : undefined;
  const chosen = solutions.length === 1 ? solutions[0] : solutions[selectedSolution ?? -1];
  const shared = new Map<TriangleKey, ConstraintFact<TriangleKey>>();
  for (const [key, fact] of solutions[0] ?? inputs) {
    if (
      solutions.every((solution) => {
        const other = solution.get(key);
        if (fact.value !== undefined && other?.value !== undefined)
          return closeMeasurement(fact.value, other.value);
        return other && format(fact.expression) === format(other.expression);
      })
    )
      shared.set(key, fact);
  }
  const facts = chosen ?? shared;
  const determined =
    !!chosen &&
    triangleSides.every((key) => chosen.get(key)?.value !== undefined) &&
    [...inputs.values()].every((fact) => fact.value !== undefined);
  const status: TriangleStatus = hardSideFailure
    ? 'impossible'
    : conflicts.size || classificationConflict || surveyInvalid
      ? 'contradictory'
      : !solutions.length
        ? 'impossible'
        : solutions.length > 1 && !chosen
          ? 'ambiguous'
          : determined
            ? 'determined'
            : inputs.size || connectedRules.length
              ? 'partial'
              : 'underdetermined';
  const trustedSides = independent && triangleSides.every((side) => !conflicts.has(side));
  const outputsBlocked = status === 'impossible' || (status === 'contradictory' && !trustedSides);

  let serial = 0;
  const allocate = () => 'triangle-reading-' + ++serial;
  function fromFact(
    key: TriangleKey,
    fact: ConstraintFact<TriangleKey>,
    unit = measurementBase || triangleAngles.some((angle) => angle === key)
      ? unitFor(
          measurementBase ?? state.baseUnit,
          required(
            definition.fields.find((field) => field.key === key),
            'Missing triangle measurement',
          ).dimension,
        )
      : '1',
  ): GeometryReading {
    const measurement = { magnitude: fact.expression, unit };
    const conditions = [...fact.dependencies].reduce(
      (previous, dependency) => mergeConditions(previous, supplied.get(dependency)?.conditions ?? []),
      [] as string[],
    );
    let result = evaluateStructure(fact.expression, scope, conditions).result;
    if (
      result.state === 'resolved' &&
      unit !== 'deg' &&
      !result.exact &&
      exactMagnitude(fact.expression)
    ) {
      result = { ...result, symbolicExact: format(fact.expression) };
    }
    return {
      measurement,
      conditions,
      result: result.state === 'resolved' ? { ...result, unit } : result,
      status:
        result.state === 'resolved' ? 'valid' : result.state === 'undefined' ? 'invalid' : 'unresolved',
      dependencies: [...fact.dependencies],
      relationship: fact.relationship,
      equation: fact.equation,
      substitution: fact.substitution,
      expressionExact: !!fact.relationship,
    };
  }

  const dimensions = new Map(supplied);
  for (const key of triangleKeys) {
    const reading = supplied.get(key);
    if (!reading) continue;
    if (conflicts.has(key)) {
      const expected = facts.get(key) ?? independent?.get(key);
      const reason =
        expected?.value === undefined
          ? 'This measurement disagrees with the other triangle constraints.'
          : 'Expected ' +
            key +
            ' = ' +
            format(expected.expression) +
            (expected.equation ? ' from ' + format(expected.equation) : '') +
            '.';
      dimensions.set(key, {
        ...reading,
        status: 'invalid',
        measurementState: 'conflicting',
        result:
          reading.status === 'invalid'
            ? reading.result
            : {
                state: 'undefined',
                reason,
              },
      });
    } else if (linked.has(key) || state.dimensions[key]?.text.trim()) {
      const fact = outputsBlocked ? undefined : facts.get(key);
      const resolved = fact?.relationship === 'connected' ? fromFact(key, fact) : reading;
      dimensions.set(key, { ...resolved, measurementState: linked.has(key) ? 'connected' : 'explicit' });
    } else {
      const fact = outputsBlocked ? undefined : facts.get(key);
      dimensions.set(
        key,
        fact
          ? {
              ...fromFact(key, fact),
              measurementState:
                fact.relationship === 'classification' && !fact.dependencies.size
                  ? 'classification'
                  : 'derived',
            }
          : { ...reading, measurementState: 'unspecified' },
      );
    }
  }

  const providedAngle = triangleVertices.find(
    ({ angle, peers }) =>
      inputs.get(angle)?.value !== undefined &&
      peers.every(({ side }) => inputs.get(side)?.value !== undefined),
  );
  const included =
    providedAngle ??
    triangleVertices.find(
      ({ angle, peers }) => facts.has(angle) && peers.every(({ side }) => facts.has(side)),
    ) ??
    triangleVertex(settings.base);
  const [left, right] = included.peers;
  const areaRecipes: { key: AreaFormula; dependencies: TriangleKey[]; formula: string }[] = [
    { key: 'base-height', dependencies: [settings.base, 'h'], formula: settings.base + '*h/2' },
    { key: 'heron', dependencies: [...triangleSides], formula: heron },
    {
      key: 'trig-area',
      dependencies: [left.side, right.side, included.angle],
      formula: left.side + '*' + right.side + '*sin(' + included.angle + '°)/2',
    },
  ];
  const areaFormulas: TriangleProjection['areaFormulas'] = areaRecipes.map(
    ({ key, dependencies, formula }) => ({
      key,
      dependencies,
      formula: parse('K=' + formula, 'triangle-area-' + key),
      status: dependencies.some((dependency) => conflicts.has(dependency))
        ? 'conflicting'
        : dependencies.every(
              (dependency) => facts.has(dependency) && !facts.get(dependency)?.dependencies.has('K'),
            ) && !hardSideFailure
          ? 'valid'
          : 'incomplete',
    }),
  );
  const fromBaseHeight = inputs.has(settings.base) && inputs.has('h');
  const preference =
    settings.areaFormula ??
    (providedAngle && !fromBaseHeight && sides.size < 3 ? 'trig-area' : 'base-height');
  const recipe =
    areaRecipes.find(
      ({ key }, index) => key === preference && areaFormulas[index]?.status === 'valid',
    ) ??
    areaRecipes.find((_, index) => areaFormulas[index]?.status === 'valid') ??
    required(areaRecipes[0], 'Missing base-height area formula');
  let area = facts.get('K');
  if (area && !hardSideFailure && area.relationship !== recipe.key) {
    const matching = rules.find(
      (rule) =>
        rule.target === 'K' &&
        rule.relationship === recipe.key &&
        rule.needs.every((key) => recipe.dependencies.includes(key) && facts.has(key)),
    );
    const built = matching?.derive(facts)[0];
    if (built && matching) {
      area = {
        ...built,
        relationship: recipe.key,
        dependencies: new Set(
          matching.needs.flatMap((key) => [...(facts.get(key)?.dependencies ?? [])]),
        ),
      };
    }
  }

  const symbols = new Map(
    Object.entries(state.symbols ?? {}).map(([key, value]) => [
      key,
      { id: allocate(), kind: 'symbol', value } satisfies Expr,
    ]),
  );
  const formula = (written: string) => substituteSymbols(parse(written, allocate()), symbols, allocate);
  const outputs = definition.outputs.map((output): GeometryOutput => {
    const key = output.key === 'area' ? 'K' : 'P';
    const fact = key === 'K' ? area : facts.get('P');
    const expression = formula(key === 'K' ? recipe.formula : 'a+b+c');
    if (fact && !outputsBlocked && solutions.length) {
      const origin = unitFor(measurementBase ?? state.baseUnit, output.dimension);
      const unit = state.outputUnits[output.key] ?? (measurementBase ? origin : '1');
      const magnitude =
        !measurementBase || unit === '1'
          ? fact.expression
          : convertMeasurement({ magnitude: fact.expression, unit: origin }, unit, allocate).magnitude;
      return {
        definition: output,
        ...fromFact(
          key,
          {
            ...fact,
            expression: magnitude,
            substitution:
              measurementBase && unit !== '1' && unit !== origin && fact.substitution
                ? convertMeasurement({ magnitude: fact.substitution, unit: origin }, unit, allocate)
                    .magnitude
                : fact.substitution,
          },
          unit,
        ),
        formula: expression,
      };
    }
    const invalid = outputsBlocked;
    return {
      definition: output,
      formula: expression,
      status: invalid ? 'invalid' : 'incomplete',
      conditions: [],
      result: {
        state: invalid ? 'undefined' : 'unresolved',
        reason: invalid
          ? status === 'contradictory'
            ? 'Resolve conflicting triangle constraints to calculate this output.'
            : 'The triangle measurements cannot form a valid triangle.'
          : status === 'ambiguous'
            ? 'Select a valid solution to resolve this measurement.'
            : 'Provide more measurements to resolve this output.',
      },
    };
  });

  const inferred = inferredClasses(facts);
  const triangle = {
    settings,
    status,
    classificationConflict,
    outputsBlocked,
    survey,
    surveyMeasurements:
      survey && !outputsBlocked && !surveyInvalid ? surveyReadings(survey, facts, scope) : [],
    conflicts: [...dimensions].flatMap(([key, reading]) =>
      reading.measurementState === 'conflicting' && 'reason' in reading.result
        ? [{ key, reason: reading.result.reason }]
        : [],
    ),
    facts,
    inferred,
    alternatives: solutions.length > 1 ? solutions : [],
    solutionBasis,
    selectedSolution,
    areaFormulas,
  };
  return { dimensions, outputs, triangle, derivation: triangleDerivation(triangle) };
}

export function triangleSolutionLabel(solution: ConstraintSolution<TriangleKey>): string {
  return triangleAngles
    .flatMap((angle) => {
      const value = solution.get(angle)?.value;
      return value === undefined ? [] : [angle + ' = ' + Number(value.toPrecision(5)) + '°'];
    })
    .join(', ');
}
