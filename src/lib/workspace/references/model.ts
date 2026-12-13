import type { Checkpoint } from '../learning/checkpoint';
import type { Expr } from '../../engine/mathematics/expression';
import type { Scene, Tone } from '../../engine/scene/model';
import type { VisualItem } from '../project';

export type ReferenceOptions = Record<string, number | boolean>;

export interface HelpPreferences {
  enabled: boolean;
  selected?: Record<string, boolean> | undefined;
  expanded?: string[] | undefined;
  options?: Record<string, ReferenceOptions> | undefined;
  layout?: 'auto' | 'columns' | undefined;
  animate?: boolean | undefined;
}

export interface Applicability {
  state: 'applies' | 'possible' | 'unavailable';
  reason?: string;
}

export interface ReferenceContext {
  parent?: VisualItem | undefined;
  options: ReferenceOptions;
}

export interface NumberField {
  key: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
}

export type LineAction = 'origin' | 'increment' | 'decrement' | 'drag' | 'compare' | 'reset';

export interface ReferenceObjective {
  prompt: string;
  observation: string;
  position?: number;
  tolerance?: number;
  action?: LineAction;
  control?: LineAction;
}

export type ReferencePresentation = 'canvas' | 'document';

export type ReferenceExample = 'number-line' | 'triangle';

export interface ReferenceExperiment {
  title?: string;
  example: 'number-line';
  objectives: readonly ReferenceObjective[];
}

export type Illustration =
  | { kind: 'formula'; expression: Expr; label?: string; contextual?: boolean }
  | { kind: 'diagram'; label: string; scene: Scene }
  | { kind: 'table'; label: string; headings: string[]; rows: string[][]; rowTones?: Tone[] };

export type ReferenceBlock =
  | Illustration
  | Checkpoint
  | {
      kind: 'prediction';
      prompt: string;
      field: NumberField;
      revealKey: string;
      result: ReferenceBlock[];
    }
  | { kind: 'text'; text: string }
  | { kind: 'observation'; text: string }
  | { kind: 'number-systems' }
  | { kind: 'quantity'; initial: number }
  | { kind: 'list'; title?: string; entries: string[] }
  | { kind: 'numbers'; fields: NumberField[]; squarePresets?: readonly number[] }
  | { kind: 'links'; ids: string[] }
  | { kind: 'notation'; ids: readonly string[] }
  | { kind: 'workpad'; expression: Expr }
  | { kind: 'sieve' }
  | { kind: 'complex-plane' }
  | { kind: 'proof'; note: string; steps: string[] }
  | { kind: 'interactive-table'; model: InteractiveTable }
  | { kind: 'toggle'; key: string; label: string }
  | {
      kind: 'sequence';
      steps: string[];
      frame: (progress: number) => Scene;
      label: string;
      progress?: number | undefined;
    };

export interface TableAxisEntry {
  key: number;
  label: string;
}

export interface TableSelection {
  row: number;
  column: number;
}

export interface InteractiveTable {
  label: string;
  corner: string;
  rows: TableAxisEntry[];
  columns: TableAxisEntry[];
  cell: (row: number, column: number) => { text: string; label: string };
  selection?: TableSelection | undefined;
}

export interface ReferenceDefinition {
  id: string;
  category: readonly string[];
  title: string;
  description: string;
  standalonePresentation: ReferencePresentation;
  standaloneWidth?: number;
  keywords?: readonly string[];
  related?: readonly string[];
  topics?: readonly string[];
  example?: ReferenceExample;
  exampleSides?: readonly [number, number, number];
  demonstration?: (context: ReferenceContext) => ReferenceBlock[];
  experiment?: ReferenceExperiment;
  exploration?: (context: ReferenceContext) => ReferenceBlock[];
  defaultHelp?: boolean | undefined;
  applicability?: (parent: VisualItem) => Applicability | undefined;
  duringPlayback?: (parent: VisualItem) => boolean;
  independentOptions?: (context: ReferenceContext) => ReferenceOptions;
  content: (context: ReferenceContext) => ReferenceBlock[];
}

export const applies = { state: 'applies' } satisfies Applicability;

export function numericOption(options: ReferenceOptions, field: NumberField): number {
  const value = options[field.key];

  if (typeof value !== 'number' || !Number.isFinite(value)) return field.value;
  return Math.min(field.max, Math.max(field.min, value));
}
