import { getContext, setContext } from 'svelte';
import type { GeometryProjection } from '../../engine/geometry/geometry';
import { triangleSides } from '../../engine/geometry/triangle-model';
import { walk, type Expr } from '../../engine/mathematics/expression';

const highlightContext = Symbol('geometry feature highlight');

function featureAt(target: EventTarget | null, tile: HTMLElement) {
  const feature =
    target instanceof Element && tile.contains(target)
      ? target.closest('[data-geometry-feature]')?.getAttribute('data-geometry-feature')
      : undefined;
  return feature?.split(' ') ?? [];
}

function geometryHighlight(read: () => GeometryProjection) {
  let pointer = $state.raw<string[]>([]);
  let focus = $state.raw<string[]>([]);

  return {
    get active() {
      const features = pointer.length ? pointer : focus;
      return features.includes('P') && read().triangle ? [...features, ...triangleSides] : features;
    },
    pointer(event: PointerEvent & { currentTarget: HTMLElement }) {
      pointer = featureAt(
        event.type === 'pointerout' ? event.relatedTarget : event.target,
        event.currentTarget,
      );
    },
    focus(event: FocusEvent & { currentTarget: HTMLElement }) {
      focus = featureAt(
        event.type === 'focusout' ? event.relatedTarget : event.target,
        event.currentTarget,
      );
    },
    symbols(expression: Expr) {
      const geometry = read();
      const parameters = new Map(
        geometry.definition.fields.flatMap(({ key }) => [
          [key, key],
          [geometry.state.symbols?.[key] ?? key, key],
        ]),
      );
      return new Map(
        walk(expression).flatMap((node) => {
          const key = node.kind === 'symbol' && parameters.get(node.value);
          return key ? [[node.id, [key]] as const] : [];
        }),
      );
    },
  };
}

export function provideGeometryHighlight(
  read: () => GeometryProjection,
): ReturnType<typeof geometryHighlight> {
  return setContext(highlightContext, geometryHighlight(read));
}

export function useGeometryHighlight(): ReturnType<typeof geometryHighlight> | undefined {
  return getContext<ReturnType<typeof geometryHighlight> | undefined>(highlightContext);
}
