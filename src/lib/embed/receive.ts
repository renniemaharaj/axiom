import { randomUuid } from '../browser-uuid';
import type { ProtocolMessage } from './protocol';
import { protocol, protocolVersion, webOrigin } from './protocol';
import { readEmbed, type EmbedDefinition } from './definition';

export function receiveEmbed(
  initialize: (definition: EmbedDefinition, respond: (error?: string) => void) => void,
  fail: (message: string) => void,
): () => void {
  const url = new URL(location.href);
  const fragment = '#workspace=';
  if (url.hash) {
    try {
      if (!url.hash.startsWith(fragment) || url.hash.length > 8_000)
        throw new Error('Invalid embed URL. Use Embed HTML for larger workspaces.');
      initialize(readEmbed(decodeURIComponent(url.hash.slice(fragment.length))), (error) => {
        if (error) fail(error);
      });
    } catch (error) {
      fail(error instanceof Error ? error.message : 'The workspace could not be initialized.');
    }
    return () => {};
  }

  const origin = webOrigin(url.searchParams.get('parent'));
  const parent = window.parent;
  if (!origin || parent === window) {
    fail('No workspace instructions were supplied. Use an Embed URL or Embed HTML.');
    return () => {};
  }

  const controller = new AbortController();
  const requestId = randomUuid();
  const respond = (error?: string) => {
    parent.postMessage(
      {
        channel: protocol,
        version: protocolVersion,
        requestId,
        type: error ? 'error' : 'initialized',
        error,
      },
      origin,
    );
    if (error) fail(error);
  };

  const timeout = window.setTimeout(() => {
    controller.abort();
    respond('Workspace instructions did not arrive.');
  }, 15_000);

  window.addEventListener(
    'message',
    (event: MessageEvent<ProtocolMessage | null>) => {
      if (event.source !== parent || event.origin !== origin) return;
      const message = event.data;
      if (
        typeof message !== 'object' ||
        message === null ||
        message.channel !== protocol ||
        message.type !== 'initialize' ||
        message.requestId !== requestId
      )
        return;

      controller.abort();
      clearTimeout(timeout);
      try {
        if (message.version !== protocolVersion || typeof message.instructions !== 'string')
          throw new Error('Unsupported embed protocol or instructions.');
        initialize(readEmbed(message.instructions), respond);
      } catch (error) {
        respond(error instanceof Error ? error.message : 'The workspace could not be initialized.');
      }
    },
    { signal: controller.signal },
  );

  parent.postMessage({ channel: protocol, version: protocolVersion, requestId, type: 'ready' }, origin);
  return () => {
    controller.abort();
    clearTimeout(timeout);
  };
}
