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

import { StudioReferences } from './references.svelte';

const studioContext = Symbol('Studio');

export class Studio {
  readonly document = new StudioDocument(this);
  readonly selection = new StudioSelection(this);
  readonly playback = new StudioPlayback(this);
  readonly presentation = new StudioPresentation(this);
  readonly layout = new StudioLayout(this);
  readonly geometry = new StudioGeometry(this);
  readonly editing = new StudioEditing(this);
  readonly derivations = new StudioDerivations(this);
  readonly references = new StudioReferences(this);
  readonly objects = new StudioObjects(this);

  readonly spatial = new StudioSpatial(this);

  readonly formulas = new StudioFormulas(this);

  connect(): void {
    this.playback.connect();
    this.geometry.connect();
    this.formulas.connect();
    this.editing.connect();
  }
}

export function provideStudio(): Studio {
  const model = new Studio();
  setContext(studioContext, model);
  model.connect();
  return model;
}

export function getStudio(): Studio {
  return getContext(studioContext);
}
