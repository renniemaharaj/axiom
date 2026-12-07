import { tick } from 'svelte';
import { format, parse, walk } from '../engine/mathematics/expression';
import { beginDerivation, legacyChange } from '../workspace/derivations';
import { actionsFor } from '../engine/transformations/registry';
import { rewrite } from '../engine/transformations/transform';
import { selectedExpression, sourceText, type ExpressionItem } from '../workspace/project';
import type { Studio } from './studio.svelte';

export class StudioEditing {
  invalidDrafts = $state.raw<ReadonlyMap<string, string>>(new Map<string, string>());
  invalidSources = $derived.by(() => new Set(this.invalidDrafts.keys()));
  operationChoice = $state('simplify');
  argument = $state('');
  draft = $state('');
  dirty = $state(false);
  sourceInput = $state<HTMLTextAreaElement>();
  offered = $derived.by(() => {
    const expression =
      this.studio.selection.selectedExpressions?.find(
        (line) =>
          this.studio.selection.symbol &&
          walk(line).some((part) => part.id === this.studio.selection.symbol),
      ) ?? this.studio.selection.selectedExpressions?.[0];
    if (!expression) return [];
    return actionsFor(
      expression,
      this.studio.selection.symbol &&
        walk(expression).some((node) => node.id === this.studio.selection.symbol)
        ? this.studio.selection.symbol
        : expression.id,
    ).filter(
      (action) =>
        !['normalize', 'consume-shift', 'compensate-left', 'compensate-right'].includes(action.id),
    );
  });
  operation = $derived.by(() =>
    this.operationChoice === 'Propose rewrite' ||
    this.offered.some((action) => action.id === this.operationChoice)
      ? this.operationChoice
      : (this.offered[0]?.id ?? 'Propose rewrite'),
  );

  constructor(private readonly studio: Studio) {}

  connect(): void {
    $effect(() => {
      const rejected =
        this.studio.selection.selection[0] && this.invalidDrafts.get(this.studio.selection.selection[0]);
      this.draft =
        rejected ??
        this.studio.selection.selectedExpressions?.map((line) => format(line)).join('\n') ??
        '';
      this.dirty = rejected !== undefined;
    });
  }

  clearInvalidDraft = (id: string): void => {
    if (this.invalidDrafts.has(id))
      this.invalidDrafts = new Map([...this.invalidDrafts].filter(([tile]) => tile !== id));
  };

  addExpression = async (): Promise<void> => {
    const item = {
      ...this.studio.objects.makeExpression('x+1', this.studio.objects.placement()),
      pendingEntry: true,
    };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: [...this.studio.document.project.items, item],
    });
    this.studio.selection.setFocus([item.id]);
    this.studio.layout.centerRequest = {
      x: item.position.x + 152,
      y: item.position.y + 75,
      request: Date.now(),
    };
    this.studio.layout.revealInspector();
    await tick();
    this.sourceInput?.select();
    this.sourceInput?.focus();
  };

  applyDraft = (): void => {
    if (!this.studio.selection.selectedMath || !this.dirty) return;
    try {
      const lines = this.draft
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length || lines.length > 16)
        throw new Error('Enter between 1 and 16 lines of mathematics.');
      const nextLines = lines.map((line) => parse(line, this.studio.document.newId()));
      const original = this.studio.selection.selectedMath;
      this.clearInvalidDraft(original.id);
      const beforeLines = this.studio.selection.selectedExpressions ?? original.expressions;
      if (!original.pendingEntry && nextLines.length !== beforeLines.length) {
        const revised = nextLines.map((line, index) => {
          const previous = beforeLines[index];
          return previous && format(previous) === format(line) ? previous : line;
        });
        const [previous] = beforeLines;
        const [next] = revised;
        if (!previous || !next) throw new Error('An expression line is missing.');
        const change = legacyChange(
          rewrite(previous, next, 'Edit expression lines', {
            status: 'valid',
            reason: 'Update the written lines while preserving earlier solution states.',
          }),
          'edit-lines',
          true,
        );
        this.studio.derivations.commitStep(
          original,
          this.studio.selection.selectedStep?.id ?? 'original',
          [{ line: 0, change }],
          undefined,
          revised,
        );
        return;
      }

      if (original.pendingEntry) {
        this.studio.document.commit(
          {
            ...this.studio.document.project,
            items: this.studio.document.project.items.map((current) =>
              current.id === original.id
                ? {
                    ...original,
                    expressions: nextLines,
                    derivation: beginDerivation(nextLines),
                    pendingEntry: false,
                  }
                : current,
            ),
          },
          { goToEnd: true },
        );
        this.studio.document.notify('Expression entered.');
        return;
      }

      const changes = nextLines.flatMap((line, index) => {
        const before = beforeLines[index];
        if (!before || format(line) === format(before)) return [];
        return [
          {
            line: index,
            change: legacyChange(
              rewrite(before, line, 'Edit expression', {
                status: 'valid',
                reason: 'Edited mathematical input.',
              }),
              'edit',
              true,
            ),
          },
        ];
      });

      if (!changes.length) {
        this.draft = beforeLines.map((line) => format(line)).join('\n');
        this.dirty = false;
        return;
      }

      this.studio.derivations.commitStep(
        original,
        this.studio.selection.selectedStep?.id ?? 'original',
        changes,
      );
    } catch (error) {
      this.invalidDrafts = new Map([
        ...this.invalidDrafts,
        [this.studio.selection.selectedMath.id, this.draft],
      ]);
      this.studio.document.notify(
        error instanceof Error ? error.message : 'The expression could not be parsed.',
        'error',
      );
    }
  };

  transform = (): void => {
    if (!this.studio.selection.selectedMath || this.operation === 'Propose rewrite') return;
    const { line, expression } = selectedExpression(
      {
        ...this.studio.selection.selectedMath,
        expressions:
          this.studio.selection.selectedExpressions ?? this.studio.selection.selectedMath.expressions,
      },
      this.studio.selection.symbol,
    );
    const source =
      this.studio.selection.symbol &&
      walk(expression).some((node) => node.id === this.studio.selection.symbol)
        ? this.studio.selection.symbol
        : expression.id;
    const error = this.studio.derivations.runMathAction(
      this.studio.selection.selectedMath.id,
      this.studio.selection.selectedStep?.id ?? 'original',
      line,
      {
        rule: this.operation,
        source,
        argument: this.argument,
      },
    );
    if (error) this.studio.document.notify(error, 'error');
  };

  experiment = (): void => {
    if (!this.studio.selection.selectedMath) return;

    try {
      const { line, expression } = selectedExpression(
        {
          ...this.studio.selection.selectedMath,
          expressions:
            this.studio.selection.selectedExpressions ?? this.studio.selection.selectedMath.expressions,
        },
        this.studio.selection.symbol,
      );
      const change = rewrite(
        expression,
        parse(this.argument, this.studio.document.newId()),
        'Proposed rewrite',
      );
      this.studio.derivations.commitStep(
        this.studio.selection.selectedMath,
        this.studio.selection.selectedStep?.id ?? 'original',
        [
          {
            line,
            change: legacyChange(change, 'propose-rewrite', change.verdict.status !== 'valid'),
          },
        ],
      );
    } catch (error) {
      this.studio.document.notify(
        error instanceof Error ? error.message : 'Enter a proposed expression.',
        'error',
      );
    }
  };

  offsetSymbol = (item: ExpressionItem, axis: 'x' | 'y', value: number): void => {
    if (!this.studio.selection.symbol || !Number.isFinite(value)) return;
    const offsets = {
      ...item.offsets,
      [this.studio.selection.symbol]: {
        ...(item.offsets?.[this.studio.selection.symbol] ?? { x: 0, y: 0 }),
        [axis]: Math.max(-200, Math.min(200, value)),
      },
    };
    this.studio.document.commit({
      ...this.studio.document.project,
      items: this.studio.document.project.items.map((current) =>
        current.id === item.id ? { ...item, offsets } : current,
      ),
    });
  };

  editExpression = async (id: string, firstKey?: string): Promise<void> => {
    const item = this.studio.document.project.items.find((candidate) => candidate.id === id);
    if (item?.kind !== 'expression' || item.derivation?.steps[0]?.geometry) return;

    if (this.studio.selection.selection.length !== 1 || this.studio.selection.selection[0] !== id)
      this.studio.selection.setFocus([id]);
    this.studio.layout.revealInspector();
    await tick();

    if (firstKey !== undefined) {
      this.draft = firstKey;
      this.dirty = true;
    }
    if (!this.sourceInput) return;
    this.sourceInput.focus();
    if (firstKey === undefined) {
      const end = this.sourceInput.value.length;
      this.sourceInput.setSelectionRange(end, end);
      return;
    }

    await tick();
    this.sourceInput?.setSelectionRange(firstKey.length, firstKey.length);
  };

  cancelExpressionEdit = (): void => {
    if (!this.studio.selection.selectedMath) return;
    this.clearInvalidDraft(this.studio.selection.selectedMath.id);
    this.draft =
      this.studio.selection.selectedExpressions?.map((line) => format(line)).join('\n') ??
      sourceText(this.studio.selection.selectedMath);
    this.dirty = false;
    this.sourceInput?.blur();
  };
}
