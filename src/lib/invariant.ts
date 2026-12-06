export function required<Value extends {}>(value: Value | null | undefined, message: string): Value {
  if (value === undefined || value === null) throw new Error(message);
  return value;
}
