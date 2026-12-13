import { numericOption, type ReferenceBlock, type ReferenceContext } from '../references/model';

// Scoped to one investigation per lesson or recap activity; do not reuse the main experiment field.
export function prediction(
  label: string,
  initial: number,
  min: number,
  max: number,
  prompt: string,
  observe: (n: number) => ReferenceBlock[],
) {
  const field = { key: 'predictionInput', label, value: initial, min, max };
  return ({ options }: ReferenceContext): ReferenceBlock[] => [
    {
      kind: 'prediction',
      prompt,
      field,
      revealKey: 'observePrediction',
      result:
        options.observePrediction === true ? observe(Math.round(numericOption(options, field))) : [],
    },
  ];
}
