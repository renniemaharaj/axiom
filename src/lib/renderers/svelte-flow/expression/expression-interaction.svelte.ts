import { getContext, setContext } from 'svelte';
import { ExpressionViewport } from './viewport.svelte';
import { ExpressionOverlay } from './overlay.svelte';
import { ExpressionHistory } from './history.svelte';
import { ExpressionActions } from './actions.svelte';
import { ExpressionGestures } from './gestures.svelte';
import { ExpressionNotation } from './notation.svelte';
import { ExpressionAnimation } from './animation.svelte';
import { mathInteraction, type MathInteraction } from '../mathInteraction';
import type { ExpressionProps, ExpressionCommands } from './expression-types';

const expressionContext = Symbol('ExpressionInteraction');

export class ExpressionInteraction {
  private readonly canvasCommands = getContext<MathInteraction>(mathInteraction);

  constructor(private readonly readProps: () => ExpressionProps) {}

  get props(): ExpressionProps {
    return this.readProps();
  }

  get session(): ExpressionCommands {
    return this.props.commands ?? this.canvasCommands;
  }

  readonly viewport = new ExpressionViewport(this);
  readonly overlay = new ExpressionOverlay(this);
  readonly history = new ExpressionHistory(this);
  readonly actions = new ExpressionActions(this);
  readonly gestures = new ExpressionGestures(this);
  readonly notation = new ExpressionNotation(this);
  readonly animation = new ExpressionAnimation(this);

  connect(): void {
    this.overlay.connect();
    this.animation.connect();
  }
}

export function provideExpressionInteraction(readProps: () => ExpressionProps): ExpressionInteraction {
  const model = new ExpressionInteraction(readProps);
  setContext(expressionContext, model);
  model.connect();
  return model;
}

export function getExpressionInteraction(): ExpressionInteraction {
  return getContext(expressionContext);
}
