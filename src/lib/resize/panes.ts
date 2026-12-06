import * as z from 'zod/mini';

const paneSizes = z.object({
  workspace: z.optional(z.number().check(z.positive())),
  inspector: z.optional(z.number().check(z.positive())),
  timeline: z.optional(z.number().check(z.positive())),
});

export type PaneSizes = z.infer<typeof paneSizes>;
export type Pane = keyof PaneSizes;

const storageKey = 'axiom.pane-sizes';

export function loadPaneSizes(): PaneSizes {
  try {
    const saved = paneSizes.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? '{}'));
    return saved.data ?? {};
  } catch {
    return {};
  }
}

export function savePaneSizes(sizes: PaneSizes): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(sizes));
  } catch {
    // Keep the current layout usable when browser storage is unavailable.
  }
}

export function clampSize(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
