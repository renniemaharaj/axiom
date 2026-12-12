import { recapReferences } from '../learning/recaps';
import { lessonReferences } from '../learning/lesson-references';
import { foundationReferences } from './foundations';
import type { VisualItem } from '../project';
import { multiplicationReference } from './arithmetic';
import type { Applicability, ReferenceDefinition } from './model';
import { pythagoreanReferences } from './pythagoras';
import { triangleReferences } from './triangles';

const definitions = new Map<string, ReferenceDefinition>();

export function registerReference(definition: ReferenceDefinition): void {
  if (definitions.has(definition.id)) throw new Error('Duplicate reference ' + definition.id);
  definitions.set(definition.id, definition);
}

const featuredIds = [
  'number-systems',
  'number-line',
  'zero-and-succession',
  'integer-operations',
  'triangle-classification',
];
const catalog = [
  ...foundationReferences,
  ...triangleReferences,
  ...pythagoreanReferences,
  multiplicationReference,
  ...lessonReferences,
  ...recapReferences,
];
for (const id of featuredIds) {
  const definition = catalog.find((entry) => entry.id === id);
  if (definition) registerReference(definition);
}
for (const definition of catalog) {
  if (!definitions.has(definition.id)) registerReference(definition);
}

export const referenceById = (id: string): ReferenceDefinition | undefined => definitions.get(id);
export const allReferences = (): ReferenceDefinition[] => [...definitions.values()];

export interface AssessedReference {
  definition: ReferenceDefinition;
  assessment: Applicability;
}

export function referencesFor(parent: VisualItem): AssessedReference[] {
  return allReferences().flatMap((definition) => {
    const assessment = definition.applicability?.(parent);
    return assessment ? [{ definition, assessment }] : [];
  });
}

export function referenceSelected(parent: VisualItem, reference: AssessedReference): boolean {
  return (
    parent.item.help?.selected?.[reference.definition.id] ??
    (!!reference.definition.defaultHelp && reference.assessment.state === 'applies')
  );
}
