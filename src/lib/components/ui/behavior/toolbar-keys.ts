export function moveToolbarFocus(
  event: KeyboardEvent,
  toolbar: HTMLElement,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
): void {
  const previous = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
  const following = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
  if (![previous, following, 'Home', 'End'].includes(event.key)) return;

  const buttons = [...toolbar.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  const current = buttons.findIndex((button) => button === event.target);
  if (current < 0) return;

  let next = 0;
  if (event.key === 'End') {
    next = buttons.length - 1;
  } else if (event.key !== 'Home') {
    const direction = event.key === previous ? -1 : 1;
    next = (current + direction + buttons.length) % buttons.length;
  }

  event.preventDefault();
  event.stopPropagation();
  buttons[next]?.focus();
}
