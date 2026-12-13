import { conceptById } from './concepts';
import { lessonContent } from './lesson-content';
import { progression } from '../references/progression';
import type { ReferenceDefinition } from '../references/model';

export const lessonReferences = Object.entries(lessonContent).flatMap(
  ([id, lesson]): ReferenceDefinition[] => {
    const concept = conceptById(id);
    if (!lesson || !concept) return [];

    const group = progression.find((entry) => entry.topics.some((topic) => topic.reference === id));
    const experiment = lesson.experiment;
    return [
      {
        id,
        title: concept.title,
        description: concept.summary,
        category: [group?.category ?? 'Arithmetic'],
        keywords: [
          concept.title,
          ...(concept.related ?? []).map((related) => conceptById(related)?.title ?? ''),
        ],
        standalonePresentation: 'document',
        standaloneWidth: 440,
        content: () => lesson.theory,
        demonstration: () => lesson.demonstration,
        exploration: typeof experiment === 'function' ? experiment : () => experiment,
      },
    ];
  },
);
