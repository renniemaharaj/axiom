export function studioPortal(element: HTMLElement): { destroy: () => void } {
  element.closest('.studio')?.append(element);
  return { destroy: () => element.remove() };
}
