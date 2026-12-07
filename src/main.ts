import { mount } from 'svelte';
import App from './App.svelte';
import './entry-styles';

const target = document.getElementById('app');
if (!target) throw new Error('The Axiom mount point is missing.');
if (window.self !== window.top) {
  target.textContent = 'Use the Axiom embed route to display a workspace in an iframe.';
} else if (import.meta.env.DEV && window.location.pathname === '/_ui') {
  void import('./lib/showcase/Showcase.svelte').then(({ default: Showcase }) =>
    mount(Showcase, { target }),
  );
} else {
  mount(App, { target });
}
