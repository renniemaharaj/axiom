import { expressionItem } from './workspace-fixture';
import { required } from '../src/lib/invariant';
import { describe, expect, it } from 'vitest';
import {
  binaryOperands,
  exact,
  format,
  parse,
  walk,
  type Expr,
} from '../src/lib/engine/mathematics/expression';
import { Rational } from '../src/lib/engine/mathematics/rational';
import { sameProjection, semanticLabel } from '../src/lib/engine/mathematics/semantics';
import {
  factorPairs,
  normalizationDefaults,
  rankScales,
  scoreNormalization,
} from '../src/lib/engine/transformations/normalization';
import {
  actionsFor,
  containingTerm,
  dragRules,
  previewRule,
  traceRule,
} from '../src/lib/engine/transformations/registry';
import { deserialize } from '../src/lib/stores/storage';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { playbackPlan, samplePlaybackRun } from '../src/lib/workspace/timeline';
import {
  beginDerivation,
  branchOf,
  branchOrder,
  branchOutput,
  legacyChange,
  pinOutput,
  recordStep,
  stepAt,
  stepPath,
} from '../src/lib/workspace/derivations';
import {
  outputState,
  workspaceScene,
  type ExpressionItem,
  type Project,
  type SpatialItem,
} from '../src/lib/workspace/project';

function equationOperands(expression: Expr): [Expr, Expr] {
  if (expression.kind !== 'operation') throw new Error('Expected an equation or a disjunction.');
  return binaryOperands(expression);
}

function find(source: ReturnType<typeof parse>, op: string) {
  return required(
    walk(source).find((node) => node.kind === 'operation' && node.op === op),
    "Expected walk(source).find(node => node.kind === 'operation' && node.op === op",
  );
}

function value(raw: string) {
  return required(exact(parse(raw)), 'Expected exact(parse(raw)');
}

describe('structural transformations', () => {
  it('executes a ready operation without folding its enclosing expression', () => {
    const expression = parse('2+3*4');
    const initial = JSON.stringify(expression);
    expect(actionsFor(expression, expression.id).map((action) => action.id)).not.toContain('execute');
    const change = previewRule(expression, { rule: 'execute', source: find(expression, '*').id });
    expect(format(change.after)).toBe('2+12');
    expect(JSON.stringify(expression)).toBe(initial);
    expect(change.after.id).toBe(expression.id);
    expect(exact(change.after)?.toString()).toBe('14');
  });

  it('executes the sketch workflow with an exact pending shift in every intermediate', () => {
    const original = parse('25%*240');
    const prepared = previewRule(original, {
      rule: 'defer-percent',
      source: find(original, '%').id,
    }).after;
    expect(format(prepared)).toBe('25*24<<1');
    const pair = factorPairs(
      prepared,
      required(
        walk(prepared).find((node) => node.kind === 'number' && node.value === '25'),
        "Expected walk(prepared).find(node => node.kind === 'number' && node.value === '25'",
      ).id,
    );
    const normalized = previewRule(prepared, {
      rule: 'normalize',
      source: required(
        walk(prepared).find((node) => node.kind === 'number' && node.value === '25'),
        "Expected walk(prepared).find(node => node.kind === 'number' && node.value === '25'",
      ).id,
      target: required(pair[0], 'Expected pair[0]').id,
      argument: '4',
    }).after;
    expect(format(normalized)).toBe('100*6<<1');
    const multiplied = previewRule(normalized, {
      rule: 'execute',
      source: find(normalized, '*').id,
    }).after;
    expect(format(multiplied)).toBe('600<<1');
    const shifted = previewRule(multiplied, { rule: 'execute', source: multiplied.id }).after;
    expect(format(shifted)).toBe('60');

    for (const expression of [original, prepared, normalized, multiplied, shifted]) {
      expect(exact(expression)?.toString()).toBe('60');
      expect(exact(parse(format(expression)))?.toString()).toBe('60');
    }
    expect(semanticLabel(parse('2>>0.25'))).toBe('25');
    expect(() => exact(parse('4<<0.5'))).toThrow('whole shift amount');
  });

  it('matches structural scope for signed commutation and multi-selection', () => {
    const expression = parse('x-2+3');
    const [, two, three] = walk(expression).filter((node) => node.kind !== 'operation');
    if (!two || !three) throw new Error('Missing fixture: two, three');
    const change = dragRules(expression, two.id, three.id, 'after');
    expect(change.map((candidate) => format(candidate.after))).toContain('x+3-2');
    expect(required(change[0], 'Expected change[0]').proof).toBe('equivalent');
    const invalid = parse('x^(2+3)+5');
    const [nested, , outside] = walk(invalid).filter((node) => node.kind === 'number');
    if (!nested || !outside) throw new Error('Missing fixture: nested, outside');
    expect(dragRules(invalid, nested.id, outside.id, 'after')).toEqual([]);
  });

  it('records conditions when cancelling variable factors and reverses negative inequality scaling', () => {
    const fraction = parse('x/x');
    const reduced = previewRule(fraction, { rule: 'cancel', source: fraction.id });
    expect(format(reduced.after)).toBe('1');
    expect(reduced.proof).toBe('conditional');
    expect(reduced.conditions).toEqual(['x ≠ 0']);
    expect(sameProjection(fraction, reduced.after)).toBe(false);
    const inequality = parse('-2x<4');
    const balanced = previewRule(inequality, {
      rule: 'balance',
      source: inequality.id,
      argument: '/-2',
    });
    expect(format(balanced.after)).toContain('>');
    expect(balanced.proof).toBe('solution-set');
    expect(() =>
      previewRule(inequality, { rule: 'balance', source: inequality.id, argument: '/x' }),
    ).toThrow('nonzero');
  });
  it('splits a factored equation into a disjunction without losing its solution set', () => {
    const equation = parse('(x-2)*(x+2)=0');
    const split = previewRule(equation, { rule: 'zero-product', source: equation.id });
    expect(split.proof).toBe('solution-set');
    expect(format(split.after)).toBe('x-2=0∨x+2=0');
    expect(semanticLabel(parse(format(split.after)))).toBe(semanticLabel(equation));
    const all = parse('0*(x-2)*(x+2)=0');
    expect(actionsFor(all, all.id).map((action) => action.id)).not.toContain('zero-product');
    const square = parse('x^2=4');
    const roots = previewRule(square, { rule: 'inverse-square', source: find(square, '^').id });
    expect(semanticLabel(roots.after)).toBe(semanticLabel(square));
  });

  it('completes a quadratic square structurally and rejects a relation as an operand', () => {
    const expression = parse('x^2+6x+5');
    const complete = previewRule(expression, { rule: 'complete-square', source: expression.id });
    expect(format(complete.after)).toBe('(x+3)^2-4');
    expect(sameProjection(expression, complete.after)).toBe(true);
    const equation = parse('x^2-4=0');
    expect(actionsFor(equation, equation.id).map((action) => action.id)).not.toContain('factor');
    expect(() =>
      previewRule(equation, {
        rule: 'balance',
        source: equation.id,
        argument: '+x=2',
      }),
    ).toThrow('quantity');
    expect(dragRules(equation, equation.id, expression.id, 'onto')).toEqual([]);
  });

  it('carries cancellation restrictions through substitutions', () => {
    const start = parse('(x/x)*x');
    const fraction = find(start, '/');
    const canceled = previewRule(start, { rule: 'cancel', source: fraction.id });
    const initial = recordStep(beginDerivation([start]), 'original', 'cancel', [
      { line: 0, change: canceled },
    ]);
    const symbol = required(
      walk(canceled.after).find((node) => node.kind === 'symbol'),
      "Expected walk(canceled.after).find(node => node.kind === 'symbol'",
    );
    const substitute = previewRule(canceled.after, {
      rule: 'substitute',
      source: symbol.id,
      argument: '0',
    });
    const next = recordStep(initial, 'cancel', 'substitute', [{ line: 0, change: substitute }]);
    expect(stepAt(next).conditions[0]).toEqual(['0 ≠ 0']);
    expect(semanticLabel(substitute.after, stepAt(next).conditions[0])).toBe(
      'Undefined under the recorded conditions',
    );
  });
});

describe('adaptive normalization', () => {
  it('ranks power-of-ten results, discounts imbalance, and excludes unit-only shortcuts', () => {
    const a = value('25');
    const b = value('24');
    const best = required(
      rankScales(a, b).find((choice) => choice.recommended),
      'Expected rankScales(a, b).find(choice => choice.recommended',
    );
    expect(best.scale.toString()).toBe('4');
    expect(best.left.toString()).toBe('100');
    expect(best.right.toString()).toBe('6');
    const shortcut = scoreNormalization(a, b, value('1/25'));
    expect(shortcut.unitFactor).toBe(true);
    expect(shortcut.recommended).toBe(false);
    const loose = { ...normalizationDefaults, baseThreshold: 3, maximumThreshold: 3 };
    expect(scoreNormalization(a, b, value('10')).recommended).toBe(false);
    expect(scoreNormalization(a, b, value('10'), loose).recommended).toBe(true);
  });

  it('allows manual nonzero scales outside recommendations, including reciprocal and zero operands', () => {
    const root = parse('25*24');
    const numbers = walk(root).filter((node) => node.kind === 'number');
    const [first, second] = numbers;
    if (!first || !second) throw new Error('Missing fixture: first, second');
    const change = previewRule(root, {
      rule: 'normalize',
      source: first.id,
      target: second.id,
      argument: '-1/25',
    });
    expect(exact(change.after)?.toString()).toBe('600');
    const zero = parse('0*40');
    const [a, b] = walk(zero).filter((node) => node.kind === 'number');
    if (!a || !b) throw new Error('Missing fixture: a, b');
    expect(
      exact(previewRule(zero, { rule: 'normalize', source: a.id, target: b.id, argument: '4' }).after)
        ?.n,
    ).toBe(0n);
    expect(scoreNormalization(new Rational(0n), value('40'), value('4')).recommended).toBe(false);
    const unrelated = parse('25x+240');
    expect(
      factorPairs(
        unrelated,
        required(
          walk(unrelated).find((node) => node.kind === 'number'),
          "Expected walk(unrelated).find(node => node.kind === 'number'",
        ).id,
      ),
    ).toEqual([]);
  });
});

describe('workspace solution state', () => {
  it('retains a fork, preserves scene identity for equivalent value, and projects clips automatically', () => {
    const root = parse('2/4');
    const original = beginDerivation([root]);
    const reduce = previewRule(root, { rule: 'execute', source: root.id });
    const scale = previewRule(root, { rule: 'fraction-scale', source: root.id, argument: '2' });
    const reduced = recordStep(original, 'original', 'reduce', [{ line: 0, change: reduce }]);
    const forked = recordStep(reduced, 'original', 'scale', [{ line: 0, change: scale }]);
    expect(stepPath(forked, 'reduce').map((step) => step.id)).toEqual(['original', 'reduce']);
    expect(stepPath(forked).map((step) => step.id)).toEqual(['original', 'scale']);

    const expression: ExpressionItem = {
      id: 'math',
      kind: 'expression',
      name: 'Fraction',
      position: { x: 0, y: 0 },
      expressions: [root],
      derivation: original,
    };
    const spatial = {
      id: 'fraction',
      name: 'Fraction model',
      kind: 'spatial' as const,
      position: { x: 0, y: 200 },
      spec: {
        kind: 'fraction-circle',
        expressionId: 'math',
        followWrittenDenominator: false,
        parameters: {},
      },
    };
    const project: Project = {
      version: 1,
      name: 'Test',
      items: [expression, spatial],
      links: [],
      clips: [],
    };
    const first = required(
      workspaceScene(project, 0, [], 'committed')[1],
      "Expected workspaceScene(project, 0, [], 'committed')[1]",
    ).scene;
    const continued = {
      ...expression,
      expressions: stepAt(forked).expressions,
      derivation: forked,
      dimensions: { width: 420, height: 220 },
    };
    const next = { ...project, items: [continued, spatial] };
    expect(
      required(
        workspaceScene(next, 0, [], 'committed')[1],
        "Expected workspaceScene(next, 0, [], 'committed')[1]",
      ).scene,
    ).toBe(first);
    expect(next.clips).toHaveLength(0);
    const timeline = playbackPlan(next);
    expect(timeline.tracks).toHaveLength(1);
    expect(
      required(timeline.tracks[0], 'Expected timeline.tracks[0]').lanes.flatMap((lane) => lane.steps),
    ).toHaveLength(2);
    expect(timeline.steps.at(-1)?.state?.id).toBe(forked.head);
    expect(deserialize(JSON.stringify(next))).toEqual(next);
  });
});

describe('percentage translation and pending shifts', () => {
  function number(root: ReturnType<typeof parse>, digits: string) {
    return required(
      walk(root).find((node) => node.kind === 'number' && node.value === digits),
      "Expected walk(root).find(node => node.kind === 'number' && node.value === digits",
    );
  }

  it.each([
    { normalize: false, exposed: '240', working: '25*24<<1' },
    { normalize: true, exposed: '80', working: '75*8<<1' },
  ])(
    'maintains the effective output throughout the worked sequences ($normalize)',
    ({ normalize, exposed, working }) => {
      const original = parse('25%*240');
      const expression: ExpressionItem = {
        id: 'exposed',
        kind: 'expression',
        name: 'Percentage',
        expressions: [original],
        position: { x: 0, y: 0 },
      };
      const model = {
        id: 'line',
        name: 'Number line',
        kind: 'spatial' as const,
        position: { x: 0, y: 200 },
        spec: { kind: 'number-line', parameters: {}, expressionId: expression.id },
      };
      const project: Project = {
        version: 1,
        name: 'Shift scope',
        items: [expression, model],
        links: [],
        clips: [],
      };
      const binding = required(
        workspaceScene(project, 0, [], 'committed')[1],
        "Expected workspaceScene(project, 0, [], 'committed')[1]",
      ).scene;
      let history = beginDerivation([original]);

      function commit(request: Parameters<typeof previewRule>[1], expected: string) {
        const base = stepAt(history);
        const change = previewRule(
          required(base.expressions[0], 'Expected base.expressions[0]'),
          request,
        );
        const next = recordStep(history, base.id, request.rule + history.steps.length, [
          { line: 0, change },
        ]);
        expect(history.steps).toHaveLength(next.steps.length - 1);
        history = next;
        const expressionAtHead = required(
          stepAt(history).expressions[0],
          'Expected stepAt(history).expressions[0]',
        );
        expect(format(expressionAtHead)).toBe(expected);
        expect(exact(expressionAtHead)?.toString()).toBe('60');
        expect(exact(parse(format(expressionAtHead)))?.toString()).toBe('60');
        const item = { ...expression, expressions: [expressionAtHead], derivation: history };
        const current = required(
          { ...project, items: [item, model] },
          'Expected { ...project, items: [item, model] }',
        );
        expect(
          required(
            workspaceScene(current, 0, [], 'committed')[1],
            "Expected workspaceScene(current, 0, [], 'committed')[1]",
          ).scene,
        ).toBe(binding);
        return expressionAtHead;
      }

      let current = required(
        commit({ rule: 'translate-percent', source: find(original, '%').id }, '25*240<<2'),
        "Expected commit({ rule: 'translate-percent', source: find(original, '%').id }, '25*240<<2'",
      );
      if (normalize) {
        const source = number(current, '25');
        const [target] = factorPairs(current, source.id);
        if (!target) throw new Error('Missing fixture: target');
        current = commit(
          { rule: 'normalize', source: source.id, target: target.id, argument: '3' },
          '75*80<<2',
        );
      }

      current = commit(
        {
          rule: 'consume-shift',
          source: current.id,
          target: number(current, exposed).id,
          argument: '1',
        },
        working,
      );
      current = commit({ rule: 'execute', source: find(current, '*').id }, '600<<1');
      commit({ rule: 'consume-shift', source: current.id, argument: '1' }, '60');

      const item = { ...expression, expressions: stepAt(history).expressions, derivation: history };
      const restored = deserialize(JSON.stringify({ ...project, items: [item, model] }));
      const restoredMath = expressionItem(restored, 0);
      const steps = stepPath(required(restoredMath.derivation, 'Expected restoredMath.derivation'));
      expect(
        format(
          required(
            required(steps[1], 'Expected steps[1]').expressions[0],
            'Expected required(steps[1], "Expected steps[1]").expressions[0]',
          ),
        ),
      ).toBe('25*240<<2');
      expect(
        format(
          required(
            required(steps.at(-2), 'Expected steps.at(-2').expressions[0],
            'Expected required(steps.at(-2), "Expected steps.at(-2").expressions[0]',
          ),
        ),
      ).toBe('600<<1');
    },
  );

  it('keeps addition, subtraction, grouped terms and denominators in their original scopes', () => {
    for (const text of ['25%*240+10', '10-25%*240', '(25%*240+10)*2', '10/(25%*240)']) {
      const original = parse(text);
      const shifted = previewRule(original, {
        rule: 'translate-percent',
        source: find(original, '%').id,
      }).after;
      const badge = find(shifted, '<<');
      const ten = number(shifted, '10');
      expect(exact(shifted)?.toString()).toBe(exact(original)?.toString());
      expect(() =>
        previewRule(shifted, { rule: 'consume-shift', source: badge.id, target: ten.id, argument: '1' }),
      ).toThrow('scope');
      const consumed = previewRule(shifted, {
        rule: 'consume-shift',
        source: badge.id,
        target: number(shifted, '240').id,
        argument: '2',
      }).after;
      expect(exact(consumed)?.toString()).toBe(exact(original)?.toString());
      expect(
        walk(consumed).find((node) => node.kind === 'operation' && node.op === '<<'),
      ).toBeUndefined();
    }

    const fraction = parse('(25*240)/3<<2');
    expect(() =>
      previewRule(fraction, {
        rule: 'consume-shift',
        source: fraction.id,
        target: number(fraction, '3').id,
        argument: '1',
      }),
    ).toThrow('scope');
    const shifted = previewRule(fraction, {
      rule: 'consume-shift',
      source: fraction.id,
      target: number(fraction, '240').id,
      argument: '1',
    });
    expect(exact(shifted.after)?.toString()).toBe('20');
    const blocked = parse('(25+240)<<2');
    expect(actionsFor(blocked, blocked.id).map((action) => action.id)).not.toContain('consume-shift');
  });

  it('retains separate shifts for multiple percentages and supports symbolic values', () => {
    const original = parse('25%*40%');
    const percentages = walk(original).filter((node) => node.kind === 'operation' && node.op === '%');
    const once = previewRule(original, {
      rule: 'translate-percent',
      source: required(percentages[0], 'Expected percentages[0]').id,
    }).after;
    const twice = previewRule(once, {
      rule: 'translate-percent',
      source: required(percentages[1], 'Expected percentages[1]').id,
    }).after;
    const shifts = walk(twice).filter((node) => node.kind === 'operation' && node.op === '<<');
    expect(shifts).toHaveLength(2);
    const first = previewRule(twice, {
      rule: 'consume-shift',
      source: required(shifts[0], 'Expected shifts[0]').id,
      target: number(twice, '40').id,
      argument: '2',
    }).after;
    expect(walk(first).filter((node) => node.kind === 'operation' && node.op === '<<')).toHaveLength(1);
    expect(exact(first)?.toString()).toBe('1/10');
    expect(() =>
      previewRule(twice, {
        rule: 'consume-shift',
        source: required(shifts[0], 'Expected shifts[0]').id,
        target: number(twice, '40').id,
        argument: '3',
      }),
    ).toThrow('between 1 and 2');

    const symbolic = parse('25%*x');
    const translated = previewRule(symbolic, {
      rule: 'translate-percent',
      source: find(symbolic, '%').id,
    });
    expect(sameProjection(symbolic, translated.after)).toBe(true);
    expect(semanticLabel(translated.after)).toBe(semanticLabel(symbolic));
  });

  it('finds working factors through a local pending shift and excludes its count', () => {
    const root = parse('(25<<2)*240');
    const left = number(root, '25');
    const right = number(root, '240');
    const count = number(root, '2');
    expect(factorPairs(root, left.id)).toEqual([right]);
    expect(factorPairs(root, right.id)).toEqual([left]);
    expect(factorPairs(root, count.id)).toEqual([]);
    const change = previewRule(root, {
      rule: 'normalize',
      source: left.id,
      target: right.id,
      argument: '3',
    });
    expect(format(change.after)).toBe('(75<<2)*80');
    expect(exact(change.after)?.toString()).toBe('60');
  });

  it('can shift individually, balance with a partner, or defer an inverse shift', () => {
    const working = parse('25*240');
    const source = number(working, '240');
    const target = number(working, '25');
    const individual = previewRule(working, { rule: 'shift-left', source: source.id, argument: '1' });
    const balanced = previewRule(working, {
      rule: 'compensate-left',
      source: source.id,
      target: target.id,
      argument: '1',
    });
    const deferred = previewRule(working, { rule: 'defer-left', source: source.id, argument: '1' });
    expect(exact(individual.after)?.toString()).toBe('600');
    expect(exact(balanced.after)?.toString()).toBe('6000');
    expect(exact(deferred.after)?.toString()).toBe('6000');
    const shift = find(deferred.after, '>>');
    const shifted = number(deferred.after, '24');
    expect(factorPairs(deferred.after, shifted.id).map((node) => format(node))).toEqual(['25']);
    const applied = previewRule(deferred.after, {
      rule: 'consume-shift',
      source: shift.id,
      target: shifted.id,
      argument: '1',
    });
    expect(format(applied.after)).toBe('25*240');
  });
});

describe('equation reasoning traces', () => {
  it.each([
    [8, 'No real solutions'],
    [10, 'x = -3, -4'],
  ])('preserves the real solution set with a right-hand constant of %s', (constant, solutions) => {
    let current = parse('2(x + 3)^2 - 3x + 4 = x^2 + 2x + ' + constant);
    expect(semanticLabel(current)).toBe(solutions);
    const apply = (rule: string, source = current.id, argument?: string) => {
      const trace = traceRule(current, { rule, source, argument });
      for (const change of trace) {
        expect(change.before).toBe(current);
        expect(change.affected?.before.length).toBeGreaterThan(0);
        expect(change.animation).toBe(change.rule);
        current = change.after;
      }
      return trace;
    };

    expect(apply('expand').length).toBeGreaterThan(2);
    const [, right] = equationOperands(current);
    const term = required(
      walk(right).find((node) => format(node) === '2x'),
      "Expected walk(right).find(node => format(node) === '2x'",
    );
    const variable = required(
      walk(term).find((node) => node.kind === 'symbol'),
      "Expected walk(term).find(node => node.kind === 'symbol'",
    );
    expect(containingTerm(current, variable.id)?.node).toBe(term);
    const balance = apply('subtract-both', term.id);
    expect(balance.map((step) => step.rule)).toEqual(['subtract-both', 'cleanup']);
    expect(format(current).split('=')[1]).not.toContain('2x');
    apply('balance', current.id, '-(x^2+' + constant + ')');
    apply('simplify');
    expect(format(current)).toBe('x^2+7x+' + (22 - constant) + '=0');

    if (constant === 8) {
      expect(
        required(apply('negative-discriminant')[0], "Expected apply('negative-discriminant')[0]").verdict
          .reason,
      ).toContain('-7');
      expect(format(current)).toBe('0=1');
    } else {
      const left = equationOperands(current)[0];
      expect(apply('factor', left.id).map((change) => change.rule)).toEqual([
        'split-middle',
        'factor-groups',
        'factor',
      ]);
      expect(format(current)).toBe('(x+3)(x+4)=0');
      apply('zero-product');
      const equations = equationOperands(current);
      for (const [index, equation] of equations.entries()) {
        const amount = required(
          walk(equation).find((node) => node.kind === 'number' && node.value === String(index + 3)),
          "Expected walk(equation).find(node => node.kind === 'number' && node.value === String(index + 3)",
        );
        apply('transfer', amount.id);
      }
      expect(semanticLabel(current)).toBe(solutions);
    }
  });

  it('records cancellation separately from combining terms and preserves an empty side', () => {
    const original = parse('3x+5x+8-8');
    const trace = traceRule(original, { rule: 'simplify', source: original.id });
    expect(trace.map((change) => format(change.after))).toEqual(['8x+8-8', '8x']);
    expect(required(trace[1], 'Expected trace[1]').verdict.reason).toBe('Opposite terms cancel.');
    const equation = parse('x=x');
    const balanced = traceRule(equation, { rule: 'balance', source: equation.id, argument: '-x' });
    expect(format(required(balanced.at(-1), 'Expected balanced.at(-1').after)).toBe('0=0');
    const invalid = parse('0*(1/x)');
    expect(actionsFor(invalid, invalid.id).some((rule) => rule.id === 'cleanup')).toBe(false);
    const number = parse('7');
    expect(
      actionsFor(number, number.id).some((rule) =>
        ['expand', 'factor', 'simplify', 'cancel'].includes(rule.id),
      ),
    ).toBe(false);
  });

  it('handles a complete negative term and only permits reversible scaling', () => {
    const equation = parse('2x^2-2x+1=x^2+1');
    const term = required(
      walk(equation).find((node) => format(node) === '2x'),
      "Expected walk(equation).find(node => format(node) === '2x'",
    );
    expect(containingTerm(equation, term.id)?.sign).toBe(-1);
    expect(
      format(
        required(
          traceRule(equation, { rule: 'subtract-both', source: term.id }).at(-1),
          "Expected traceRule(equation, { rule: 'subtract-both', source: term.id }).at(-1",
        ).after,
      ),
    ).toBe('2x^2+1=x^2+1+2x');
    expect(() => traceRule(equation, { rule: 'balance', source: equation.id, argument: '/x' })).toThrow(
      'nonzero',
    );
    expect(
      required(
        traceRule(equation, { rule: 'balance', source: equation.id, argument: '/(x^2+1)' })[0],
        "Expected traceRule(equation, { rule: 'balance', source: equation.id, argument: '/(x^2+1)' })[0]",
      ).proof,
    ).toBe('solution-set');
  });
});

it('keeps nested forks, independent outputs and one timeline clip per state', () => {
  const root = parse('1+2+3');
  let history = beginDerivation([root]);
  function add(base: string, id: string, source: string, branch?: string) {
    const expression = required(
      stepAt(history, base).expressions[0],
      'Expected stepAt(history, base).expressions[0]',
    );
    history = recordStep(
      history,
      base,
      id,
      [
        {
          line: 0,
          change: previewRule(expression, {
            rule: source === 'root' ? 'commute' : 'shift-right',
            source:
              source === 'root'
                ? expression.id
                : required(
                    walk(expression).find((node) => node.kind === 'number' && node.value === source),
                    "Expected walk(expression).find(node => node.kind === 'number' && node.value === source",
                  ).id,
            argument: '1',
          }),
        },
      ],
      branch,
    );
  }

  add('original', 'common', 'root');
  add('common', 'main-tip', '1');
  add('common', 'alternative', '2');
  add('alternative', 'alternative-tip', '3');
  add('alternative', 'nested', '1', 'alternative');
  expect(branchOrder(history).map((branch) => [branch.id, branch.parent, branch.fork])).toEqual([
    ['main', undefined, undefined],
    ['alternative', 'main', 'common'],
    ['nested', 'alternative', 'alternative'],
  ]);

  const item: ExpressionItem = {
    id: 'math',
    kind: 'expression',
    name: 'Expression',
    position: { x: 0, y: 0 },
    derivation: history,
    expressions: stepAt(history).expressions,
  };
  expect(branchOf(history, history.head).id).toBe('nested');
  expect(outputState(item, branchOutput('main')).id).toBe('main-tip');
  expect(outputState(item, branchOutput('alternative')).id).toBe('alternative-tip');
  const project: Project = { version: 1, name: 'Test', items: [item], links: [], clips: [] };
  const active = playbackPlan(project);
  expect(
    required(active.runs[0], 'Expected active.runs[0]').steps.map((step) => step.state?.id),
  ).toEqual(['common', 'alternative', 'nested']);
  expect(
    required(active.tracks[0], 'Expected active.tracks[0]')
      .lanes.flatMap((lane) => lane.steps)
      .map((step) => step.state?.id),
  ).toEqual(['common', 'main-tip', 'alternative', 'alternative-tip', 'nested']);
  const sequential = playbackPlan(project, { mode: 'sequential' });
  expect(sequential.runs.map((run) => [run.branch.id, run.beginning.id, run.navigation])).toEqual([
    ['main', 'original', false],
    ['alternative', 'common', true],
    ['nested', 'alternative', true],
  ]);
  const parallel = playbackPlan(project, {
    mode: 'parallel',
    participants: { math: ['main', 'nested'] },
  });
  expect(parallel.runs.map((run) => run.start)).toEqual([0, 0]);
  expect(required(parallel.runs[0], 'Expected parallel.runs[0]').end).toBeLessThan(
    required(parallel.runs[1], 'Expected parallel.runs[1]').end,
  );
});

it('samples only the connected branch for each plane and leaves pinned outputs fixed', () => {
  const root = parse('x+1');
  const edit = (target: string) => [
    {
      line: 0,
      change: legacyChange(rewrite(root, parse(target), 'Edit expression'), 'edit', true),
    },
  ];
  const base = recordStep(beginDerivation([root]), 'original', 'main-tip', edit('x+3'));
  const fork = recordStep(base, 'original', 'alternative', edit('x+5'));
  const history = {
    ...fork,
    pins: [{ id: 'root', branch: 'main', step: 'original', name: 'Original' }],
  };
  const math: ExpressionItem = {
    id: 'math',
    kind: 'expression',
    name: 'Expression',
    position: { x: 0, y: 0 },
    expressions: stepAt(history).expressions,
    derivation: history,
  };
  const ports = [branchOutput('main'), branchOutput('alternative'), pinOutput('root')];
  const planes = ports.map((port): SpatialItem => ({
    id: port,
    kind: 'spatial',
    name: port,
    position: { x: 0, y: 0 },
    spec: { kind: 'plane', parameters: { marker: 0 }, expressionId: 'math' },
  }));
  const project: Project = {
    version: 1,
    name: 'Branch playback',
    items: [math, ...planes],
    clips: [],
    links: ports.map((port) => ({
      id: port,
      source: 'math',
      sourceHandle: port,
      target: port,
      binding: true,
    })),
  };
  const committed = workspaceScene(project, 0, [], 'committed');
  const time = 0.625;
  const run = required(playbackPlan(project).runs[0], 'Expected playbackPlan(project).runs[0]');
  const playback = new Map([['math', [samplePlaybackRun(run, time)]]]);
  const frame = workspaceScene(project, time, [], 'committed', playback);
  expect(required(frame[1], 'Expected frame[1]').scene).toBe(
    required(committed[1], 'Expected committed[1]').scene,
  );
  expect(required(frame[2], 'Expected frame[2]').scene.elements).toContainEqual(
    expect.objectContaining({ id: 'sample-label', text: '(0, 3)' }),
  );
  expect(required(frame[3], 'Expected frame[3]').scene).toBe(
    required(committed[3], 'Expected committed[3]').scene,
  );
  expect(outputState(math, branchOutput('alternative')).expressions.map((line) => format(line))).toEqual(
    ['x+5'],
  );
});
