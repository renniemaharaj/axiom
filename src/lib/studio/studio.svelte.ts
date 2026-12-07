import type { EmbedDefinition } from '../embed/definition';
import { getContext, setContext } from 'svelte';
import { StudioFormulas } from './formulas.svelte';
import { StudioSpatial } from './spatial.svelte';
import { StudioDocument } from './document.svelte';
import { StudioSelection } from './selection.svelte';
import { StudioPlayback } from './playback.svelte';
import { StudioPresentation } from './presentation.svelte';
import { StudioLayout } from './layout.svelte';
import { StudioGeometry } from './geometry.svelte';
import { StudioEditing } from './editing.svelte';
import { StudioDerivations } from './derivations.svelte';
import { StudioObjects } from './objects.svelte';

import { StudioCanvases } from './canvases.svelte';
import { StudioReferences } from './references.svelte';

const studioContext = Symbol('Studio');

export class Studio {
  readonly canvases: StudioCanvases;
  readonly document: StudioDocument;
  readonly selection: StudioSelection;
  readonly playback: StudioPlayback;
  readonly presentation: StudioPresentation;
  readonly layout: StudioLayout;
  readonly geometry: StudioGeometry;
  readonly editing: StudioEditing;
  readonly derivations: StudioDerivations;
  readonly references: StudioReferences;
  readonly objects: StudioObjects;
  readonly spatial: StudioSpatial;
  readonly formulas: StudioFormulas;

  readonly canEdit: boolean;
  readonly canMove: boolean;

  constructor(readonly embed?: EmbedDefinition) {
    const interaction = embed?.settings.interaction;
    this.canEdit = !interaction || (interaction.mode === 'interactive' && interaction.edit);
    this.canMove = !interaction || (interaction.mode === 'interactive' && interaction.move);
    this.document = new StudioDocument(this);
    this.canvases = new StudioCanvases(this);
    this.selection = new StudioSelection(this);
    this.playback = new StudioPlayback(this);
    this.presentation = new StudioPresentation(this);
    this.layout = new StudioLayout(this);
    this.geometry = new StudioGeometry(this);
    this.editing = new StudioEditing(this);
    this.derivations = new StudioDerivations(this);
    this.references = new StudioReferences(this);
    this.objects = new StudioObjects(this);
    this.spatial = new StudioSpatial(this);
    this.formulas = new StudioFormulas(this);
  }

  connect(): void {
    this.playback.connect();
    this.geometry.connect();
    this.formulas.connect();
    this.editing.connect();
    this.canvases.restore(this.document.startup.project);
  }
}

export function provideStudio(embed?: EmbedDefinition): Studio {
  const model = new Studio(embed);
  setContext(studioContext, model);
  model.connect();
  return model;
}

export function getStudio(): Studio {
  return getContext(studioContext);
}
