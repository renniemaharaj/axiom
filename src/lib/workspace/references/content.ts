import { parse } from '../../engine/mathematics/expression';
import type { ReferenceBlock } from './model';

export const text = (value: string): ReferenceBlock => ({ kind: 'text', text: value });
export const formula = (source: string, label?: string): ReferenceBlock =>
  label === undefined
    ? { kind: 'formula', expression: parse(source) }
    : { kind: 'formula', expression: parse(source), label };
export const list = (title: string, entries: string[]): ReferenceBlock => ({
  kind: 'list',
  title,
  entries,
});
export const links = (...ids: string[]): ReferenceBlock => ({ kind: 'links', ids });

export function decimal(value: number): string {
  const formatted = Number(value.toPrecision(6)).toString();
  const [coefficient, power] = formatted.split('e');
  return power === undefined ? formatted : `${coefficient}*10^(${Number(power)})`;
}
