import { predictions } from './predictions';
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
    const investigations: Readonly<Record<string, ReferenceDefinition['exploration']>> = predictions;
    const additional = investigations[id];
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
        exploration: (context) => [
          ...(typeof experiment === 'function' ? experiment(context) : experiment),
          ...(additional?.(context) ?? []),
        ],
      },
    ];
  },
);
