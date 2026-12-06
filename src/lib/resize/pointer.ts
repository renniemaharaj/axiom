interface ResizeGesture {
  move: (event: PointerEvent) => void;
  finish: (cancelled: boolean) => void;
}

type StartResize = (event: PointerEvent) => ResizeGesture | undefined;

let resizing = false;

export function resizePointer(node: Element, start: StartResize): { destroy: () => void } {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let active: (ResizeGesture & { pointer: number }) | undefined;

  function finish(cancelled: boolean, releaseCapture = true) {
    if (!active) return;
    const { pointer, finish } = active;
    active = undefined;
    resizing = false;
    window.removeEventListener('keydown', cancelOnEscape, true);
    node.removeAttribute('data-resizing');
    if (releaseCapture && node.hasPointerCapture(pointer)) node.releasePointerCapture(pointer);
    finish(cancelled);
  }

  function cancelOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    // Keep capture until pointerup so a cancelled drag cannot click through to the canvas.
    finish(true, false);
  }

  node.addEventListener(
    'pointerdown',
    (event: Event) => {
      if (!(event instanceof PointerEvent) || resizing || event.button !== 0 || !event.isPrimary) {
        return;
      }

      const gesture = start(event);
      if (!gesture) return;
      event.preventDefault();
      event.stopPropagation();
      node.setPointerCapture(event.pointerId);
      active = { ...gesture, pointer: event.pointerId };
      resizing = true;
      window.addEventListener('keydown', cancelOnEscape, true);
      node.setAttribute('data-resizing', '');
    },
    options,
  );

  node.addEventListener(
    'pointermove',
    (event: Event) => {
      if (event instanceof PointerEvent && active?.pointer === event.pointerId) {
        active.move(event);
      }
    },
    options,
  );

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    node.addEventListener(
      type,
      (event: Event) => {
        if (event instanceof PointerEvent && active?.pointer === event.pointerId) {
          finish(type !== 'pointerup');
        }
      },
      options,
    );
  }

  node.addEventListener('click', (event) => event.stopPropagation(), options);
  return {
    destroy() {
      listeners.abort();
      finish(true);
    },
  };
}
