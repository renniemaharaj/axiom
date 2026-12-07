import { getContext } from 'svelte';

interface CanvasAccess {
  edit: boolean;
  move: boolean;
  help: boolean;
  visible: () => boolean;
}

export const canvasAccess = Symbol('Canvas access');

export function useCanvasAccess(): CanvasAccess {
  return (
    getContext<CanvasAccess>(canvasAccess) ?? {
      edit: true,
      move: true,
      help: true,
      visible: () => true,
    }
  );
}
