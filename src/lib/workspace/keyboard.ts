const keypad: Record<string, string> = {
  NumpadAdd: '+',
  NumpadSubtract: '-',
  NumpadMultiply: '*',
  NumpadDivide: '/',
  NumpadDecimal: '.',
  NumpadEqual: '=',
  NumpadParenLeft: '(',
  NumpadParenRight: ')',
};

export function keypadCharacter(code: string): string | undefined {
  const digit = /^Numpad([0-9])$/.exec(code)?.[1];
  if (digit !== undefined) return digit;
  if (Object.hasOwn(keypad, code)) return keypad[code];
}

export function expressionCharacter(key: string, code: string): string | undefined {
  return keypadCharacter(code) ?? (/^[\p{L}0-9.+*/^%:()=−×÷√-]$/u.test(key) ? key : undefined);
}
