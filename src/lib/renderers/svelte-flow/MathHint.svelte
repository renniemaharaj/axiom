<script lang="ts">
  import { Settings2 } from 'lucide-svelte';
  import type { Scene } from '../../engine/scene/model';

  const { tile, scene }: { tile: string; scene: Scene } = $props();

  type Side = 'above' | 'below' | 'right' | 'left';

  function float(element: HTMLElement) {
    const tileCard = element.closest<HTMLElement>('.math-card');
    const branch = element.closest<HTMLElement>('.branch-comparison');
    const canvas = tileCard?.closest<HTMLElement>('.canvas');
    const viewport = tileCard?.closest('.svelte-flow__viewport');
    const studio = canvas?.closest('.studio');
    if (!tileCard || !canvas || !viewport || !studio) return;

    studio.append(element);

    let pending = 0;
    function schedule() {
      if (!pending) pending = requestAnimationFrame(place);
    }

    function place() {
      pending = 0;
      if (!tileCard || !canvas) return;

      const space = canvas.getBoundingClientRect();
      const card = tileCard.getBoundingClientRect();
      const anchor = branch?.getBoundingClientRect() ?? card;
      const left = Math.max(0, space.left) + 8;
      const top = Math.max(0, space.top) + 8;
      const right = Math.min(innerWidth, space.right) - 8;
      const bottom = Math.min(innerHeight, space.bottom) - 8;
      if (card.right <= left || card.left >= right || card.bottom <= top || card.top >= bottom) {
        element.style.visibility = 'hidden';
        return;
      }

      const zoom = Math.min(1, card.width / tileCard.offsetWidth);
      element.style.maxWidth = Math.min(290, card.width / zoom, (right - left) / zoom) + 'px';
      const layoutWidth = element.offsetWidth;
      const layoutHeight = element.offsetHeight;
      const scale = Math.min(zoom, card.width / layoutWidth, card.height / layoutHeight);
      const width = layoutWidth * scale;
      const height = layoutHeight * scale;
      const centerX = Math.min(card.right, Math.max(card.left, (anchor.left + anchor.right) / 2));
      const centerY = (card.top + card.bottom) / 2;
      const obstacles = Array.from(canvas.querySelectorAll('.math-card, .viewport-tools'))
        .filter((other) => other !== tileCard)
        .map((other) => other.getBoundingClientRect());
      for (const hint of studio?.querySelectorAll<HTMLElement>('.math-callout[data-side]') ?? []) {
        if (hint !== element && hint.style.visibility === 'visible')
          obstacles.push(hint.getBoundingClientRect());
      }

      const gap = Math.max(5, 12 * scale);
      const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
      const xs = [
        centerX - width / 2,
        left,
        right - width,
        ...obstacles.flatMap((box) => [box.left - width - gap, box.right + gap]),
      ];
      const ys = [
        centerY - height / 2,
        top,
        bottom - height,
        ...obstacles.flatMap((box) => [box.top - height - gap, box.bottom + gap]),
      ];

      const candidates: { x: number; y: number; side: Side; offset: number }[] = [];
      for (const x of xs.map((x) => clamp(x, left, right - width))) {
        const offset = Math.abs(x + width / 2 - centerX);
        const above = card.top - height - gap;
        const below = card.bottom + gap;
        candidates.push({ x, y: above, side: 'above', offset });
        candidates.push({ x, y: below, side: 'below', offset: offset + 6 });
        if (top < above) candidates.push({ x, y: top, side: 'above', offset: offset + above - top });
        if (bottom - height > below)
          candidates.push({
            x,
            y: bottom - height,
            side: 'below',
            offset: offset + bottom - height - below + 6,
          });
      }
      for (const y of ys.map((y) => clamp(y, top, bottom - height))) {
        const offset = Math.abs(y + height / 2 - centerY);
        const rightOfCard = card.right + gap;
        const leftOfCard = card.left - width - gap;
        candidates.push({ x: rightOfCard, y, side: 'right', offset: offset + 12 });
        candidates.push({ x: leftOfCard, y, side: 'left', offset: offset + 18 });
        if (right - width > rightOfCard)
          candidates.push({
            x: right - width,
            y,
            side: 'right',
            offset: offset + right - width - rightOfCard + 12,
          });
        if (left < leftOfCard)
          candidates.push({ x: left, y, side: 'left', offset: offset + leftOfCard - left + 18 });
      }

      const best = candidates
        .sort((first, second) => first.offset - second.offset)
        .find(
          ({ x, y }) =>
            x >= left &&
            y >= top &&
            x + width <= right &&
            y + height <= bottom &&
            !obstacles.some(
              (box) =>
                x < box.right + 6 &&
                x + width > box.left - 6 &&
                y < box.bottom + 6 &&
                y + height > box.top - 6,
            ),
        );
      if (!best) {
        element.style.visibility = 'hidden';
        return;
      }

      const horizontal = best.side === 'above' || best.side === 'below';
      const offset = horizontal
        ? clamp((centerX - best.x) / scale, 12, layoutWidth - 12)
        : clamp((centerY - best.y) / scale, 12, layoutHeight - 12);
      element.dataset.side = best.side;
      element.style.transform = `translate(${best.x}px, ${best.y}px) scale(${scale})`;
      element.style.setProperty('--callout-tip', offset + 'px');
      element.style.visibility = 'visible';
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(canvas);
    resize.observe(tileCard);
    resize.observe(element);

    const movement = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ target }) =>
            target instanceof HTMLElement &&
            target.matches('.svelte-flow__viewport, .svelte-flow__node, .math-card'),
        )
      )
        schedule();
    });
    movement.observe(viewport, {
      attributes: true,
      attributeFilter: ['style'],
      subtree: true,
      childList: true,
    });
    canvas.addEventListener('scroll', schedule, true);
    schedule();

    return {
      destroy() {
        cancelAnimationFrame(pending);
        resize.disconnect();
        movement.disconnect();
        canvas.removeEventListener('scroll', schedule, true);
        element.remove();
      },
    };
  }
</script>

{#if scene.explanation}
  <aside class="math-callout" data-hint-for={tile} aria-label="Mathematical explanation" use:float>
    {#if scene.callout}<Settings2 size={14} aria-hidden="true" />{/if}
    <div>
      {#if scene.callout}
        <strong>{scene.callout.title}</strong>
        {#if scene.callout.action}<span>{scene.callout.action}</span>{/if}
      {/if}
      <p>{scene.explanation}</p>
    </div>
  </aside>
{/if}
