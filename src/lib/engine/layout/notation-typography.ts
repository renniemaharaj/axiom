export const notationSize = {
  connector: 12,
  compact: 15,
  symbol: 16,
  detail: 17,
  result: 18,
  inline: 19,
  preview: 24,
  display: 26,
  compactTile: 35,
  tile: 39,
} as const;

export const notationScale = {
  script: 0.62,
  fraction: 0.84,
  operatorGap: 0.18,
} as const;

export function tileNotationSize(id: string): number {
  return id === 'quadratic' ? notationSize.compactTile : notationSize.tile;
}
