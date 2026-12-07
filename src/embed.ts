import { mount } from 'svelte';
import EmbedRuntime from './lib/embed/EmbedRuntime.svelte';
import './entry-styles';

const target = document.getElementById('app');
if (!target) throw new Error('The Axiom mount point is missing.');
mount(EmbedRuntime, { target });
