export const protocol = 'axiom.embed';
export const protocolVersion = 1;

export interface ProtocolMessage {
  channel?: string;
  version?: number;
  type?: string;
  requestId?: string;
  instructions?: string;
  workspace?: string;
}

export function webOrigin(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && url.origin === value)
      return url.origin;
  } catch {
    return undefined;
  }
  return undefined;
}
