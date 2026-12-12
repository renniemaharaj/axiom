import { notationById } from '../learning/notation';
import { format } from '../../engine/mathematics/expression';
import type { ReferenceBlock, ReferenceDefinition } from './model';

function blockTerms(block: ReferenceBlock): string[] {
  switch (block.kind) {
    case 'text':
    case 'observation':
      return [block.text];
    case 'workpad':
      return [format(block.expression)];
    case 'formula':
      return [format(block.expression), block.label ?? ''];
    case 'notation':
      return block.ids.flatMap((id) => {
        const entry = notationById(id);
        return entry ? [entry.symbol, entry.name, ...entry.examples] : [];
      });
    case 'proof':
      return block.steps;
    case 'list':
      return [block.title ?? '', ...block.entries];
    case 'table':
      return [block.label, ...block.headings, ...block.rows.flat()];
    case 'numbers':
      return block.fields.map((field) => field.label);
    case 'sequence':
      return [block.label, ...block.steps];
    case 'interactive-table':
      return [block.model.label];
    case 'toggle':
    case 'diagram':
      return [block.label];
    default:
      return [];
  }
}

function normalize(value: string): string {
  const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return value
    .toLowerCase()
    .replace(
      /[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
      (digits) => '^' + [...digits].map((digit) => superscripts.indexOf(digit)).join(''),
    )
    .normalize('NFKC')
    .replace(/[−–]/g, '-')
    .replace(/[⁄÷]/g, '/')
    .replace(/[·×]/g, '*')
    .replace(/√\s*(\d+)/g, 'sqrt($1)')
    .replace(/\s*([=+\-*/^])\s*/g, '$1');
}

export function indexReferences(
  definitions: readonly ReferenceDefinition[],
): { definition: ReferenceDefinition; terms: string }[] {
  return definitions.map((definition) => {
    const context = { options: {} };
    const blocks = [...definition.content(context), ...(definition.demonstration?.(context) ?? [])];
    return {
      definition,
      terms: normalize(
        [
          definition.id,
          definition.title,
          definition.description,
          ...definition.category,
          ...(definition.topics ?? []),
          ...(definition.keywords ?? []),
          ...blocks.flatMap(blockTerms),
          ...(definition.experiment?.objectives.flatMap((step) => [step.prompt, step.observation]) ??
            []),
        ].join(' '),
      ),
    };
  });
}

export function matchesReference(terms: string, query: string): boolean {
  return normalize(query.trim())
    .split(/\s+/)
    .every((word) => terms.includes(word));
}
