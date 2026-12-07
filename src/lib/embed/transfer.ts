import { randomUuid } from '../browser-uuid';
import { custom } from 'zod/mini';
import type { ProtocolMessage } from './protocol';
import type { Project } from '../workspace/project';
import { protocol, protocolVersion } from './protocol';
import { readTransferredWorkspace } from './definition';

const timeoutMs = 15_000;
const transferKey = 'axiom-import';

export function openInAxiom(project: Project, fail: (message: string) => void): () => void {
  const requestId = randomUuid();
  const origin = location.origin;
  const tab = window.open('/#' + transferKey + '=' + requestId, '_blank');
  if (!tab) {
    fail('The browser blocked the Axiom tab.');
    return () => {};
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => {
    dispose();
    fail('The Axiom tab did not accept the workspace.');
  }, timeoutMs);

  function dispose() {
    controller.abort();
    clearTimeout(timeout);
  }

  window.addEventListener(
    'message',
    (event: MessageEvent<ProtocolMessage | null>) => {
      if (event.source !== tab || event.origin !== origin) return;
      const message = event.data;
      if (
        typeof message !== 'object' ||
        message === null ||
        message.channel !== protocol ||
        message.version !== protocolVersion ||
        message.requestId !== requestId
      )
        return;

      if (message.type === 'import-ready') {
        tab.postMessage(
          {
            channel: protocol,
            version: protocolVersion,
            requestId,
            type: 'import-workspace',
            workspace: JSON.stringify(project),
          },
          origin,
        );
      } else if (message.type === 'import-received' || message.type === 'import-error') {
        dispose();
        if (message.type === 'import-error') fail('The Axiom tab rejected the workspace.');
      }
    },
    { signal: controller.signal },
  );

  return dispose;
}

export function receiveTransfer(
  receive: (project: Project) => void,
  fail: (message: string) => void,
): () => void {
  const requestId = new URLSearchParams(location.hash.slice(1)).get(transferKey);
  if (!requestId) return () => {};

  history.replaceState(null, '', location.pathname + location.search);
  const opener = custom<Window>((value) => value !== null && typeof value === 'object').safeParse(
    window.opener,
  );
  if (!opener.success || !/^[\da-f-]{36}$/.test(requestId)) {
    fail('The embedded workspace transfer has expired.');
    return () => {};
  }

  const controller = new AbortController();
  const source = opener.data;
  const origin = location.origin;
  const timeout = window.setTimeout(() => {
    dispose();
    fail('The embedded workspace did not arrive.');
  }, timeoutMs);

  function dispose() {
    controller.abort();
    clearTimeout(timeout);
    window.opener = null;
  }

  window.addEventListener(
    'message',
    (event: MessageEvent<ProtocolMessage | null>) => {
      if (event.origin !== origin || event.source !== source) return;
      const message = event.data;
      if (
        typeof message !== 'object' ||
        message === null ||
        message.channel !== protocol ||
        message.version !== protocolVersion ||
        message.requestId !== requestId ||
        message.type !== 'import-workspace'
      )
        return;

      dispose();
      let type = 'import-received';
      try {
        if (typeof message.workspace !== 'string') throw new Error('Invalid workspace transfer.');
        receive(readTransferredWorkspace(message.workspace));
      } catch (error) {
        type = 'import-error';
        fail(error instanceof Error ? error.message : 'The workspace could not be initialized.');
      }
      source.postMessage({ channel: protocol, version: protocolVersion, requestId, type }, origin);
    },
    { signal: controller.signal },
  );

  source.postMessage(
    { channel: protocol, version: protocolVersion, requestId, type: 'import-ready' },
    origin,
  );
  return dispose;
}
