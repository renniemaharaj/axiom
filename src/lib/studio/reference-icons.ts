import { ArrowLeftRight, BookOpen, Hash, Plus, Calculator, Sigma, Triangle } from 'lucide-svelte';
import type { ReferenceDefinition } from '../workspace/references/model';

export function referenceIcon(reference: ReferenceDefinition): typeof BookOpen {
  switch (reference.id) {
    case 'number-systems':
      return Sigma;
    case 'number-line':
      return ArrowLeftRight;
    case 'zero-and-succession':
      return Plus;
    case 'what-is-a-number':
      return Hash;
    case 'integer-operations':
      return Calculator;
  }
  if (reference.category.includes('Triangles')) return Triangle;
  return BookOpen;
}
