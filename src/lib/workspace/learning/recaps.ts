import { progression, recapId, recapTitle, type TopicGroup } from '../references/progression';
import { links, list } from '../references/content';
import type { ReferenceDefinition } from '../references/model';
import { concepts } from './concepts';

export function recapGroup(reference: string): TopicGroup | undefined {
  return progression.find((group) => recapId(group.id) === reference);
}

export const recapReferences = progression.map((group, index): ReferenceDefinition => ({
  id: recapId(group.id),
  title: index + 1 + '. ' + group.title + ' — ' + recapTitle,
  standalonePresentation: 'document',
  standaloneWidth: 440,
  category: [group.category],
  description: 'Review the ideas, practise, or try a short knowledge test.',
  content: () => [
    list(
      'Key ideas',
      group.topics.map(({ reference }) => concepts[reference].summary),
    ),
    links(...group.topics.map(({ reference }) => reference)),
  ],
}));
