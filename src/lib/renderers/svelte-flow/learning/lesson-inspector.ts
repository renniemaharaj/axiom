import { getContext, setContext } from 'svelte';
import type { LessonWorkpad } from './lesson-workpad.svelte';

interface LessonInspector {
  clear: (pad: LessonWorkpad) => void;
  open: (pad: LessonWorkpad) => void;
}
const key = Symbol('Lesson expression inspector');
export function provideLessonInspector(inspector: LessonInspector): void {
  setContext(key, inspector);
}
export function useLessonInspector(): LessonInspector | undefined {
  return getContext(key);
}
