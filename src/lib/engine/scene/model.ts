export interface Point {
  x: number;
  y: number;
}

export type Tone =
  | 'ink'
  | 'accent'
  | 'muted'
  | 'grid'
  | 'region'
  | 'region-alt'
  | 'axis'
  | 'guide'
  | 'negative'
  | 'negative-region'
  | 'reference-a'
  | 'reference-b'
  | 'reference-c';

interface PrimitiveBase {
  id: string;
  owner?: string | undefined;
  features?: readonly string[] | undefined;
  label?: string | undefined;
  tone: Tone;
  opacity?: number | undefined;
}

export type Primitive =
  | (PrimitiveBase & {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      size: number;
      italic?: boolean;
      family?: 'math' | 'ui';
      anchor?: 'start' | 'middle' | 'end';
      hit?: { width: number; height: number } | undefined;
    })
  | (PrimitiveBase & {
      kind: 'line';
      x: number;
      y: number;
      x2: number;
      y2: number;
      stroke?: number | undefined;
      dashed?: boolean;
    })
  | (PrimitiveBase & {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      radius?: number;
      strokeTone?: Tone;
    })
  | (PrimitiveBase & {
      kind: 'pending-shift';
      x: number;
      y: number;
      width: number;
      height: number;
      count: string;
      direction: 'left' | 'right';
    })
  | (PrimitiveBase & { kind: 'circle'; x: number; y: number; radius: number; strokeTone?: Tone })
  | (PrimitiveBase & {
      kind: 'path';
      points: (Point | null)[];
      stroke?: number | undefined;
      filled?: boolean;
    });

export interface Scene {
  explanation?: string | undefined;
  callout?: { title: string; action?: string | undefined };
  width: number;
  height: number;
  elements: Primitive[];
}
