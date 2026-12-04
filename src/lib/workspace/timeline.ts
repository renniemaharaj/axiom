import { clipEnd, type Clip, type Project, type VisualItem } from './project';

export interface PlaybackStep {
  id: string;
  objectId: string;
  start: number;
  end: number;
  clips: Clip[];
}

export interface TimelineTrack {
  id: string;
  name: string;
  steps: PlaybackStep[];
}

export interface PlaybackFocus {
  from: VisualItem[];
  to: VisualItem[];
  complete: () => void;
}

export function playbackPlan(project: Project) {
  const grouped = new Map<string, Clip[]>();

  for (const clip of project.clips) {
    const track = grouped.get(clip.objectId);
    if (track) track.push(clip);
    else grouped.set(clip.objectId, [clip]);
  }

  const items = new Map(project.items.map(item => [item.id, item.name]));
  const tracks: TimelineTrack[] = [];
  const steps: PlaybackStep[] = [];
  let cursor = 0;

  for (const [id, clips] of grouped) {
    const track: TimelineTrack = { id, name: items.get(id) ?? 'Expression', steps: [] };
    let previousStart = -1;
    let step: PlaybackStep | undefined;

    for (const clip of clips) {
      if (!step || clip.start !== previousStart) {
        if (step) cursor = step.end;
        step = { id: clip.id, objectId: id, start: cursor, end: cursor, clips: [] };
        track.steps.push(step);
        steps.push(step);
        previousStart = clip.start;
      }

      const scheduled = { ...clip, start: step.start };
      step.clips.push(scheduled);
      step.end = Math.max(step.end, clipEnd(scheduled));
    }

    if (step) cursor = step.end;
    tracks.push(track);
  }

  return { tracks, steps, clips: steps.flatMap(step => step.clips), duration: cursor };
}

export function collectionIds(project: Project, expressionId: string): string[] {
  const bound = project.items.filter(item => item.id === expressionId
    || (item.kind === 'spatial' && item.spec.expressionId === expressionId));
  const groups = new Set(bound.flatMap(item => item.group ? [item.group] : []));
  const ids = new Set(bound.map(item => item.id));

  return project.items.filter(item => ids.has(item.id) || (item.group && groups.has(item.group))).map(item => item.id);
}
