<script lang="ts">
  import { resizePointer } from '../resize/pointer';
  import { clampSize, type Pane } from '../resize/panes';

  const {
    pane,
    target,
    onPreview,
    onFinish,
  }: {
    pane: Pane;
    target: () => HTMLElement | undefined;
    onPreview: (size: number) => void;
    onFinish: (size?: number) => void;
  } = $props();

  const horizontal = $derived(pane === 'timeline');
  const direction = $derived(pane === 'workspace' ? 1 : -1);

  function currentSize() {
    const bounds = target()?.getBoundingClientRect();
    return (horizontal ? bounds?.height : bounds?.width) ?? 0;
  }

  function bound(size: number) {
    const min = horizontal ? 126 : pane === 'workspace' ? 142 : 196;
    const max = horizontal
      ? Math.min(540, window.innerHeight * 0.58)
      : Math.min(
          pane === 'workspace' ? 440 : 520,
          window.innerWidth * (pane === 'workspace' ? 0.34 : 0.44),
        );
    return Math.round(clampSize(size, min, Math.max(min, max)));
  }

  function start(event: PointerEvent) {
    const initial = currentSize();
    const origin = horizontal ? event.clientY : event.clientX;
    let value: number | undefined;

    return {
      move(next: PointerEvent) {
        const delta = (horizontal ? next.clientY : next.clientX) - origin;
        if (!delta && value === undefined) return;
        value = bound(initial + delta * direction);
        onPreview(value);
      },
      finish(cancelled: boolean) {
        onFinish(cancelled ? undefined : value);
      },
    };
  }

  function keydown(event: KeyboardEvent) {
    const before = horizontal ? 'ArrowUp' : 'ArrowLeft';
    const after = horizontal ? 'ArrowDown' : 'ArrowRight';
    if (event.key !== before && event.key !== after) return;
    event.preventDefault();
    event.stopPropagation();
    onFinish(bound(currentSize() + (event.key === after ? 16 : -16) * direction));
  }
</script>

<button
  type="button"
  class="pane-resizer pane-resizer-{pane}"
  class:horizontal
  aria-label={'Resize ' + pane + ' pane'}
  use:resizePointer={start}
  onkeydown={keydown}
>
  <span></span>
</button>
