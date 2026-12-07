import { defineConfig, type Connect, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

const framePolicy: Connect.NextHandleFunction = (request, response, next) => {
  const path = request.url?.split('?')[0];
  if (path === '/embed') {
    response.setHeader('Content-Security-Policy', 'frame-ancestors http: https:;');
    response.setHeader('X-Robots-Tag', 'noindex');
  } else if (path === '/' || path === '/index.html' || path === '/embed.html' || path === '/_ui') {
    response.setHeader('Content-Security-Policy', "frame-ancestors 'none';");
    response.setHeader('X-Frame-Options', 'DENY');
  }
  next();
};

const framing: Plugin = {
  name: 'axiom-frame-policy',
  configureServer: ({ middlewares }) => {
    middlewares.use(framePolicy);
  },
  configurePreviewServer: ({ middlewares }) => {
    middlewares.use(framePolicy);
  },
};

export default defineConfig({
  plugins: [svelte(), tailwindcss(), framing],
  build: { rollupOptions: { input: { studio: 'index.html', embed: 'embed.html' } } },
});
