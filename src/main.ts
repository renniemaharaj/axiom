import { mount } from 'svelte';
import App from './App.svelte';
import '@fontsource-variable/inter';
import '@fontsource/stix-two-text/400.css';
import '@fontsource/stix-two-text/400-italic.css';
import '@xyflow/svelte/dist/style.css';
import './app.css';

mount(App, { target: document.getElementById('app')! });
