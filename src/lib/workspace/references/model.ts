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

export type ReferenceBlock =
  | { kind: 'text'; text: string }
  | { kind: 'formula'; expression: Expr; label?: string }
  | { kind: 'list'; title?: string; entries: string[] }
  | { kind: 'table'; label: string; headings: string[]; rows: string[][]; rowTones?: Tone[] }
  | { kind: 'diagram'; label: string; scene: Scene }
  | { kind: 'numbers'; fields: NumberField[] }
  | { kind: 'links'; ids: string[] }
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
  standaloneWidth?: number;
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
