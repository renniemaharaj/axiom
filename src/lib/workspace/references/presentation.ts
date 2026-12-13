import type { CanvasProject, ReferenceItem } from '../project';
import type { ReferenceDefinition } from './model';

export function standaloneDocument(
  project: CanvasProject,
  definition: ReferenceDefinition | undefined,
): ReferenceItem | undefined {
  if (
    definition?.standalonePresentation !== 'document' ||
    definition.example ||
    definition.experiment ||
    project.items.length !== 1 ||
    project.links.length ||
    project.clips.length
  )
    return undefined;

  const [item] = project.items;
  if (
    item?.kind === 'reference' &&
    item.reference === definition.id &&
    !item.parentId &&
    !item.group &&
    !item.help?.enabled
  )
    return item;
  return undefined;
}
