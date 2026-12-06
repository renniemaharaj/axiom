import { isRelation, ungroup, walk } from '../engine/mathematics/expression';
import { previewRule, type MathematicalChange } from '../engine/transformations/registry';
import { beginDerivation } from './derivations';
import type { ExpressionItem } from './project';

export interface CrossTileDrop {
  tile: string;
  step: string;
  element: string;
  targetTile: string;
  targetStep: string;
  targetElement: string;
}

export interface CrossTilePreview {
  drop: CrossTileDrop;
  change: MathematicalChange;
}

export function previewCrossTileSubstitution(
  expressionItems: ExpressionItem[],
  drop: CrossTileDrop,
): CrossTilePreview | undefined {
  const source = expressionItems.find((item) => item.id === drop.tile);
  const target = expressionItems.find((item) => item.id === drop.targetTile);
  if (!source || !target || source.id === target.id) return;
  const sourceStep = (source.derivation ?? beginDerivation(source.expressions)).steps.find(
    (step) => step.id === drop.step,
  );
  const targetStep = (target.derivation ?? beginDerivation(target.expressions)).steps.find(
    (step) => step.id === drop.targetStep,
  );
  if (!sourceStep || !targetStep || sourceStep.unit || sourceStep.geometry) return;
  const root = sourceStep.expressions.find((line) =>
    walk(line).some((node) => node.id === drop.element),
  );
  const receiver = targetStep.expressions.find((line) =>
    walk(line).some((node) => node.id === drop.targetElement),
  );
  if (!root || !receiver) return;
  const destination = walk(receiver).find((node) => node.id === drop.targetElement);
  if (destination?.kind !== 'symbol') return;

  const equation = ungroup(root);
  let replacement = walk(root).find((node) => node.id === drop.element);
  if (equation.kind === 'operation' && equation.op === '=') {
    const [left, right] = equation.args;
    const matching = equation.args.find(
      (side) => side.kind === 'symbol' && side.value === destination.value,
    );
    if (!matching || !walk(matching).some((node) => node.id === drop.element)) return;
    replacement = matching === left ? right : left;
  }
  if (
    !replacement ||
    (replacement.kind === 'operation' && (isRelation(replacement.op) || replacement.op === '∨'))
  )
    return;

  try {
    return {
      drop,
      change: previewRule(
        receiver,
        {
          rule: 'substitute',
          source: drop.targetElement,
          sourceReference: { tile: source.id, step: sourceStep.id, element: drop.element },
        },
        replacement,
      ),
    };
  } catch {
    return undefined;
  }
}
