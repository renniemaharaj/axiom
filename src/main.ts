import { mount } from 'svelte';
import App from './App.svelte';
import '@fontsource-variable/inter';
import '@fontsource/stix-two-text/400.css';
import '@fontsource/stix-two-text/400-italic.css';
import '@xyflow/svelte/dist/style.css';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('The Axiom mount point is missing.');
mount(App, { target });
