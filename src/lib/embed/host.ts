import type { ProtocolMessage } from './protocol';
import type { EmbedDefinition } from './definition';
import { protocol, protocolVersion } from './protocol';

const maximumUrl = 8_000;

export function embedUrl(runtime: string, instructions: string): string | undefined {
  const url = runtime + '#workspace=' + encodeURIComponent(instructions);
  return url.length <= maximumUrl ? url : undefined;
}

// This function is also shipped inside copied HTML. Keep all runtime dependencies in its arguments.
export function attachEmbed(
  frame: HTMLIFrameElement,
  runtime: string,
  instructions: string,
  channel: string,
  version: number,
): () => void {
  const url = new URL(runtime);
  if (location.origin === 'null') {
    frame.title = 'Axiom embeds require an HTTP or HTTPS page';
    return () => {};
  }

  const controller = new AbortController();
  let requestId: string | undefined;
  window.addEventListener(
    'message',
    (event: MessageEvent<ProtocolMessage | null>) => {
      if (event.source !== frame.contentWindow || event.origin !== url.origin) return;
      const message = event.data;
      if (
        typeof message !== 'object' ||
        message === null ||
        message.channel !== channel ||
        message.version !== version
      )
        return;

      if (message.type === 'ready' && typeof message.requestId === 'string') {
        requestId = message.requestId;
        frame.dataset.axiomStatus = 'initializing';
        frame.contentWindow?.postMessage(
          { channel, version, type: 'initialize', requestId, instructions },
          url.origin,
        );
      } else if (requestId && message.requestId === requestId) {
        if (message.type === 'initialized') frame.dataset.axiomStatus = 'ready';
        if (message.type === 'error') frame.dataset.axiomStatus = 'error';
      }
    },
    { signal: controller.signal },
  );

  // Observe removal so independently mounted embeds do not leave message listeners behind.
  const observer = new MutationObserver(() => {
    if (!frame.isConnected) dispose();
  });

  function dispose() {
    controller.abort();
    observer.disconnect();
  }

  observer.observe(document.documentElement, { childList: true, subtree: true });
  url.searchParams.set('parent', location.origin);
  frame.src = url.href;
  return dispose;
}

export function embedHtml(runtime: string, definition: EmbedDefinition, instructions: string): string {
  const { responsive, width, height } = definition.settings.presentation;
  const popups = definition.settings.interface.open
    ? ' allow-popups allow-popups-to-escape-sandbox'
    : '';
  const values = [runtime, instructions, protocol, protocolVersion]
    .map((value) => JSON.stringify(value).replaceAll('<', '\\u003c'))
    .join(', ');
  return [
    '<iframe title="Axiom workspace" loading="lazy"',
    `  width="${width}" height="${height}" style="border:0;${responsive ? `width:100%;height:auto;aspect-ratio:${width}/${height};min-height:120px;` : ''}"`,
    `  sandbox="allow-scripts allow-same-origin${popups}" referrerpolicy="no-referrer"></iframe>`,
    '<script>',
    `  (${attachEmbed.toString()})(document.currentScript.previousElementSibling, ${values});`,
    '</script>',
  ].join('\n');
}
