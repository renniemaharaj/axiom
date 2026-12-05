import { describe, expect, it } from 'vitest';
import { emptyScope, evaluateStructure, manualQuantity } from '../src/lib/engine/mathematics/evaluation';
import { graphSampler } from '../src/lib/engine/mathematics/graph';
import { exact, format, parse, walk } from '../src/lib/engine/mathematics/expression';
import { sameProjection, semanticLabel } from '../src/lib/engine/mathematics/semantics';
import { solveEquation } from '../src/lib/engine/mathematics/solve';
import { operation, sameExpression } from '../src/lib/engine/mathematics/structure';
import { normalizationCandidates, scoreNormalization } from '../src/lib/engine/transformations/normalization';
import { previewRule } from '../src/lib/engine/transformations/registry';
import { applyOperation, verify } from '../src/lib/engine/transformations/transform';
import { workspaceSignals } from '../src/lib/workspace/signals';
import { beginDerivation, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { outputState, type ExpressionItem, type Project } from '../src/lib/workspace/project';

function integers(seed: number) {
  return (minimum: number, maximum: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return minimum + Math.floor(seed / 2 ** 32 * (maximum - minimum + 1));
  };
}

function tile(id: string, source: string): ExpressionItem {
  return { id, name: id, kind: 'expression', position: { x: 0, y: 0 }, expressions: [parse(source, id)] };
}

describe('shared mathematical contracts', () => {
  it('treats a denominator with exact decimal cancellation as undefined in plots and tiles', () => {
    const expression = parse('x/(0.1+0.2-0.3)');
    const x = manualQuantity('2')!;
    expect(evaluateStructure(expression, { ...emptyScope, values: new Map([['x', x]]) }).result)
      .toMatchObject({ state: 'undefined', reason: 'Division by zero' });
    expect(graphSampler(expression, [], emptyScope, {}).sample(2)).toBeNaN();
  });

  it('keeps an undefined child undefined even when an approximate power could mask it', () => {
    const expression = parse('(sqrt(-x))^0');
    expect(graphSampler(expression, [], emptyScope, {}).sample(1)).toBeNaN();
  });

  it('does not certify an operation that discards a domain restriction', () => {
    const before = parse('x/x=1');
    const change = applyOperation(before, 'Balance equation', '+1/y');
    expect(change.verdict.status).toBe('invalid');
  });

  it('reports unavailable named inputs after a link source stops defining the variable', () => {
    const source = tile('source', '2');
    const target = { ...tile('target', 'x+1'), manualBindings: { x: '3' } };
    const project: Project = {
      version: 1, name: 'Signals', items: [source, target], clips: [],
      links: [{ id: 'input', source: source.id, target: target.id }],
    };
    const signal = workspaceSignals(project, outputState).expression(target);
    expect(signal.inputs[0].state).toBe('incompatible');
    expect(signal.result).toMatchObject({ state: 'resolved', value: 4 });
  });

  it('uses exact bindings consistently across fan-in order', () => {
    const approximate = tile('approximate', 'x=sqrt(2)^2');
    const exactValue = tile('exact', 'x=2.0000000000000004');
    const target = tile('target', 'x-2');
    const links = [approximate, exactValue].map(source => ({ id: source.id, source: source.id, target: target.id }));
    for (const order of [links, links.slice().reverse()]) {
      const project: Project = {
        version: 1, name: 'Signals', items: [approximate, exactValue, target], links: order, clips: [],
      };
      expect(workspaceSignals(project, outputState).expression(target).result)
        .toMatchObject({ state: 'resolved', exact: { n: 1n, d: 2500000000000000n } });
    }
  });

  it('does not offer normalization for an undefined fraction', () => {
    const expression = parse('(1/0)*2');
    const fraction = walk(expression).find(node => node.kind === 'operation' && node.op === '/')!;
    expect(normalizationCandidates(expression, fraction.id)).toEqual([]);
  });

  it('treats an approximate zero as a violated nonzero condition in summaries and evaluation', () => {
    const expression = parse('1');
    const conditions = ['sqrt(2)-sqrt(2) ≠ 0'];
    expect(semanticLabel(expression, conditions)).toBe('Undefined under the recorded conditions');
    expect(evaluateStructure(expression, emptyScope, conditions).result).toMatchObject({ state: 'undefined' });
  });

  it('applies recorded guards to relations with and without a resolved variable', () => {
    const expression = parse('1<2');
    const conditions = ['x ≠ 0'];
    expect(evaluateStructure(expression, emptyScope, conditions).result).toMatchObject({ state: 'unresolved' });
    const scope = { ...emptyScope, values: new Map([['x', manualQuantity('0')!]]) };
    expect(evaluateStructure(expression, scope, conditions).result).toMatchObject({ state: 'undefined' });
  });

  it('carries a structured substitution into an existing condition without requiring source text', () => {
    const original = parse('(x*y)/x');
    const change = previewRule(original, { rule: 'cancel', source: original.id });
    const first = recordStep(beginDerivation([original]), 'original', 'cancelled', [{ line: 0, change }]);
    const expression = stepAt(first).expressions[0];
    const source = walk(expression).find(node => node.kind === 'symbol' && node.value === 'y')!;
    const substitute = previewRule(expression, { rule: 'substitute', source: source.id }, parse('2'));
    const next = recordStep(first, 'cancelled', 'substitution', [{ line: 0, change: substitute }]);
    expect(stepAt(next).conditions[0]).toEqual(['x ≠ 0']);
    expect(evaluateStructure(stepAt(next).expressions[0], emptyScope, stepAt(next).conditions[0]).result)
      .toMatchObject({ state: 'unresolved', reason: 'Missing x' });

    const guarded = parse('(x*x)/x');
    const cancelled = previewRule(guarded, { rule: 'cancel', source: guarded.id });
    const history = recordStep(beginDerivation([guarded]), 'original', 'cancelled', [{ line: 0, change: cancelled }]);
    const x = stepAt(history).expressions[0];
    const zero = previewRule(x, { rule: 'substitute', source: x.id }, parse('0'));
    const result = stepAt(recordStep(history, 'cancelled', 'zero', [{ line: 0, change: zero }]));
    expect(result.conditions[0]).toEqual(['0 ≠ 0']);
    expect(evaluateStructure(result.expressions[0], emptyScope, result.conditions[0]).result)
      .toMatchObject({ state: 'undefined' });
  });

  it('round-trips generated written expressions and persisted trees with stable exact results', () => {
    const random = integers(392252);
    for (let index = 0; index < 48; index++) {
      const numerator = random(1, 100);
      const denominator = random(1, 30);
      const places = random(0, 8);
      const expression = parse('-((' + numerator + '/' + denominator + ')^2)+(' + places + '>>2)');
      const parsed = parse(format(expression));
      expect(sameExpression(expression, parsed)).toBe(true);
      expect(exact(parsed)).toEqual(exact(expression));
      expect(JSON.parse(JSON.stringify(expression))).toEqual(expression);
    }
  });

  it('retains exact precision over repeated inverse normalizations', () => {
    let expression = parse('0.12*35');
    if (expression.kind !== 'operation') throw new Error('Expected a product');
    const [left, right] = expression.args;
    for (let index = 0; index < 24; index++) {
      expression = previewRule(expression, {
        rule: 'normalize', source: left.id, target: right.id, argument: index % 2 ? '7/3' : '3/7',
      }).after;
      expect(exact(expression)?.toString()).toBe('21/5');
    }
    expect(format(expression)).toBe('0.12*35');
  });

  it('constructs symbolic dimensions using the same algebra and evaluation as authored expressions', () => {
    const random = integers(824717);
    const width = parse('w+1');
    const height = parse('h-2');
    const area = operation('area', '*', width, height);
    const expanded = applyOperation(area, 'Expand').after;
    expect(sameProjection(area, expanded)).toBe(true);
    expect(new Set(walk(expanded).map(node => node.id)).size).toBe(walk(expanded).length);

    const dimensions = [tile('width', 'w=3'), tile('height', 'h=7')];
    const areaTile = {
      ...tile('area', '0'),
      expressions: [operation('area-binding', '=', { kind: 'symbol', id: 'area-name', value: 'A' }, expanded)],
    };
    const receiver = tile('receiver', 'A/2');
    const workspace: Project = {
      version: 1, name: 'Symbolic dimensions', items: [...dimensions, areaTile, receiver], clips: [],
      links: [
        ...dimensions.map(source => ({ id: source.id, source: source.id, target: areaTile.id })),
        { id: 'area-output', source: areaTile.id, target: receiver.id },
      ],
    };
    expect(workspaceSignals(workspace, outputState).expression(receiver).result)
      .toMatchObject({ state: 'resolved', exact: { n: 10n, d: 1n } });

    for (let index = 0; index < 48; index++) {
      const w = random(1, 20);
      const h = random(3, 20);
      const scope = { ...emptyScope, values: new Map([
        ['w', manualQuantity(String(w))!], ['h', manualQuantity(String(h))!],
      ]) };
      const expected = { state: 'resolved', exact: { n: BigInt((w + 1) * (h - 2)), d: 1n } };
      expect(evaluateStructure(area, scope).result).toMatchObject(expected);
      expect(evaluateStructure(expanded, scope).result).toMatchObject(expected);
    }
  });

  it('preserves generated quadratic factors, written form and roots after balancing', () => {
    const random = integers(71291);
    for (let index = 0; index < 48; index++) {
      const first = random(-6, 6);
      const second = random(-6, 6);
      const polynomial = parse('(x-(' + first + '))*(x-(' + second + '))');
      const expanded = applyOperation(polynomial, 'Expand').after;
      const factored = applyOperation(expanded, 'Factor').after;
      expect(verify(polynomial, factored).status).toBe('valid');
      expect(sameProjection(parse(format(factored)), factored)).toBe(true);

      const equation = operation('equation', '=', expanded, parse('0'));
      const balanced = previewRule(equation, { rule: 'balance', source: equation.id, argument: '*-3' });
      const solutions = solveEquation(balanced.after);
      expect(solutions.kind === 'finite' && solutions.values.map(value => exact(value)?.toString()).sort())
        .toEqual([...new Set([String(first), String(second)])].sort());
    }
  });

  it('preserves exact products when normalizing and deferring generated percentages', () => {
    const random = integers(13782);
    for (let index = 0; index < 48; index++) {
      const amount = random(2, 80);
      const times = random(2, 120);
      const original = parse(amount + '%*' + times);
      const percent = walk(original).find(node => node.kind === 'operation' && node.op === '%')!;
      const deferred = previewRule(original, { rule: 'translate-percent', source: percent.id });
      expect(exact(deferred.after)?.toString()).toBe(exact(original)?.toString());
      const a = exact(parse(String(amount)))!;
      const b = exact(parse(String(times)))!;
      const scale = exact(parse('1/' + random(2, 10)))!;
      const scored = scoreNormalization(a, b, scale);
      expect(scored.left.multiply(scored.right)).toEqual(a.multiply(b));
      expect(scored.withinThreshold).toBe(scored.imbalance <= scored.threshold);
    }
  });
});
