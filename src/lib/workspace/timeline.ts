import { required } from '../invariant';
import { clipEnd, type Clip, type Project, type VisualItem } from './project';
import {
  beginDerivation,
  branchOrder,
  branchOutput,
  mainBranch,
  ownedSteps,
  solutionBranches,
  stepAt,
  stepPath,
  type DerivationStep,
  type SolutionBranch,
} from './derivations';
import { isStructuralOutput } from './signals';
import type { Easing } from '../engine/animation/animation';

export interface MathSelection {
  tile: string;
  branch: string;
  step: string;
}

export type PlaybackMode = 'active' | 'sequential' | 'parallel';
export type PlaybackScope = 'branch' | 'workspace';

export interface PlaybackOptions {
  mode?: PlaybackMode;
  focusedExpression?: string | undefined;
  selections?: Readonly<Record<string, MathSelection>>;
  participants?: Readonly<Record<string, string[]>>;
  duration?: number;
  easing?: Easing;
}

export interface TimelineLane {
  branch: SolutionBranch;
  steps: PlaybackStep[];
}

export interface PlaybackRun {
  objectId: string;
  branch: SolutionBranch;
  beginning: DerivationStep;
  start: number;
  end: number;
  steps: PlaybackStep[];
  navigation: boolean;
  from?: DerivationStep | undefined;
}

export interface PlaybackStep {
  id: string;
  objectId: string;
  start: number;
  end: number;
  clips: Clip[];
  state?: DerivationStep;
  branch?: string;
}

export interface PlaybackFrame {
  branch: string;
  state: DerivationStep;
  from?: DerivationStep | undefined;
  step?: PlaybackStep;
  nextStep?: PlaybackStep | undefined;
  previousEnd?: number | undefined;
  progress: number;
  navigation?: boolean;
}

export function samplePlaybackRun(run: PlaybackRun, time: number, reducedMotion = false): PlaybackFrame {
  const branch = run.branch.id;
  const index = run.steps.findIndex((step) => time >= step.start && time < step.end);
  const step = run.steps[index];
  if (step?.state) {
    return {
      branch,
      state: step.state,
      from: run.steps[index - 1]?.state ?? run.beginning,
      step,
      previousEnd: run.steps[index - 1]?.end,
      progress: reducedMotion ? 0 : (time - step.start) / (step.end - step.start),
    };
  }

  const first = run.steps[0];
  if (run.navigation && run.from && first && time >= run.start && time < first.start) {
    return {
      branch,
      state: run.beginning,
      from: run.from,
      navigation: true,
      progress: reducedMotion ? 0 : (time - run.start) / (first.start - run.start),
    };
  }

  const last = run.steps.findLast((step) => step.end <= time);
  return {
    branch,
    state: last?.state ?? run.beginning,
    nextStep: run.steps.find((step) => step.start > time),
    previousEnd: last?.end,
    progress: 1,
  };
}

export function samplePlayback(
  plan: Pick<ReturnType<typeof playbackPlan>, 'runs' | 'clips'>,
  time: number,
  reducedMotion = false,
): { samples: Map<string, PlaybackFrame[]>; displayed: Map<string, PlaybackFrame> } {
  const samples = new Map<string, PlaybackFrame[]>();
  const displayed = new Map<string, PlaybackFrame>();

  for (const run of plan.runs) {
    const id = run.objectId;
    if (time < run.start && plan.clips.some((clip) => clip.objectId === id && time < clipEnd(clip)))
      continue;
    const frame = samplePlaybackRun(run, time, reducedMotion);
    const branches = samples.get(id);
    if (branches) branches.push(frame);
    else samples.set(id, [frame]);
    if (time >= run.start || !displayed.has(id)) displayed.set(id, frame);
  }

  return { samples, displayed };
}

export interface TimelineTrack {
  id: string;
  name: string;
  steps: PlaybackStep[];
  lanes: TimelineLane[];
}

export interface PlaybackFocus {
  from: VisualItem[];
  to: VisualItem[];
  complete: () => void;
}

export function playbackPlan(
  project: Project,
  options: PlaybackOptions = {},
): {
  tracks: TimelineTrack[];
  steps: PlaybackStep[];
  runs: PlaybackRun[];
  clips: Clip[];
  duration: number;
  extent: number;
} {
  const grouped = new Map<string, Clip[]>();

  for (const clip of project.clips) {
    const item = project.items.find((item) => item.id === clip.objectId);
    if (clip.solutionStep && item?.kind === 'expression' && item.derivation) continue;
    const track = grouped.get(clip.objectId);
    if (track) track.push(clip);
    else grouped.set(clip.objectId, [clip]);
  }

  const items = new Map(project.items.map((item) => [item.id, item.name]));
  const tracks: TimelineTrack[] = [];
  const steps: PlaybackStep[] = [];
  let cursor = 0;

  for (const [id, clips] of grouped) {
    const track: TimelineTrack = { id, name: items.get(id) ?? 'Expression', steps: [], lanes: [] };
    let previousStart = -1;
    let step: PlaybackStep | undefined;

    for (const clip of clips) {
      const inScope = !options.focusedExpression || options.focusedExpression === id;
      if (!step || clip.start !== previousStart) {
        if (step && inScope) cursor = step.end;
        step = { id: clip.id, objectId: id, start: cursor, end: cursor, clips: [] };
        track.steps.push(step);
        if (inScope) steps.push(step);
        previousStart = clip.start;
      }

      const scheduled = { ...clip, start: step.start };
      step.clips.push(scheduled);
      step.end = Math.max(step.end, clipEnd(scheduled));
    }

    if (step && (!options.focusedExpression || options.focusedExpression === id)) cursor = step.end;
    tracks.push(track);
  }

  const legacyClips = steps.flatMap((step) => step.clips);
  const runs: PlaybackRun[] = [];
  const endTimes = new Map<string, number>();
  const building = new Set<string>();

  function schedule(objectId: string): number {
    const cachedEnd = endTimes.get(objectId);
    if (cachedEnd !== undefined) return cachedEnd;
    const item = project.items.find((item) => item.id === objectId);
    if (item?.kind !== 'expression' || building.has(objectId)) return 0;
    building.add(objectId);
    const track = tracks.find((track) => track.id === objectId) ?? {
      id: objectId,
      name: item.name,
      steps: [],
      lanes: [],
    };
    if (!tracks.includes(track)) tracks.push(track);

    const inScope = !options.focusedExpression || options.focusedExpression === objectId;
    const dependencyEnd = inScope
      ? Math.max(
          0,
          ...project.links
            .filter((link) => link.target === objectId)
            .map((link) => schedule(link.source)),
        )
      : 0;
    const start = Math.max(dependencyEnd, track.steps.at(-1)?.end ?? 0);
    const derivation = item.derivation ?? beginDerivation(item.expressions);
    let end = inScope ? start : 0;
    if (derivation) {
      const branches = branchOrder(derivation);
      const selected =
        options.selections?.[objectId]?.branch ??
        solutionBranches(derivation).find((branch) => branch.tip === derivation.head)?.id ??
        mainBranch;
      const included = options.participants?.[objectId];
      const participants =
        options.mode === 'parallel' || options.mode === 'sequential'
          ? branches.filter((branch) => (included ? included.includes(branch.id) : true))
          : branches.filter((branch) => branch.id === selected);
      const length = options.duration ?? 1.25;

      function makeStep(state: DerivationStep, moment: number, branch: string): PlaybackStep {
        const previous = project.clips.find(
          (clip) => clip.objectId === objectId && clip.solutionStep === state.id,
        );
        const duration =
          project.transitions?.[objectId]?.[state.id]?.duration ?? previous?.duration ?? length;
        const easing =
          project.transitions?.[objectId]?.[state.id]?.easing ??
          previous?.easing ??
          options.easing ??
          'ease-in-out';
        const id = objectId + ':solution:' + state.id;
        return {
          id,
          objectId,
          state,
          branch,
          start: moment,
          end: moment + duration,
          clips: state.changes.map(({ line, change }) => ({
            id: id + ':' + line,
            objectId,
            line,
            start: moment,
            duration,
            easing,
            change,
            solutionStep: state.id,
          })),
        };
      }

      const positions = new Map([
        [required(derivation.steps[0], 'A derivation requires an original step.').id, start],
      ]);
      for (const state of derivation.steps.slice(1)) {
        const step = makeStep(
          state,
          (state.parent ? positions.get(state.parent) : undefined) ?? start,
          '',
        );
        positions.set(state.id, step.end);
      }

      let previousTip: DerivationStep | undefined;
      for (const branch of inScope ? participants : []) {
        const path = stepPath(derivation, branch.tip);
        const sequential = options.mode === 'sequential';
        const navigation = sequential && end > start;
        const first =
          navigation && branch.fork ? path.findIndex((state) => state.id === branch.fork) : 0;
        const beginning = path[first] ?? stepAt(derivation, branch.tip);
        let moment = sequential ? end : start;
        const runStart = moment;
        if (navigation) moment += 0.85;
        const transformations = path.slice(first + 1).map((state) => {
          const step = makeStep(state, moment, branch.id);
          moment = step.end;
          return step;
        });
        if (!transformations.length) continue;
        runs.push({
          objectId,
          branch,
          beginning,
          start: runStart,
          end: moment,
          steps: transformations,
          navigation,
          from: previousTip,
        });
        previousTip = path.at(-1);
        steps.push(...transformations);
        end = Math.max(end, moment);
      }

      const displayed = new Map(
        runs
          .filter((run) => run.objectId === objectId)
          .flatMap((run) =>
            run.steps.flatMap((step) => (step.state ? [[step.state.id, step] as const] : [])),
          ),
      );
      track.lanes = branches.map((branch) => ({
        branch,
        steps: ownedSteps(derivation, branch)
          .filter((state) => state.parent)
          .map((state) => {
            const step = displayed.get(state.id);
            return step
              ? { ...step, branch: branch.id }
              : makeStep(
                  state,
                  (state.parent ? positions.get(state.parent) : undefined) ?? start,
                  branch.id,
                );
          }),
      }));
    }

    building.delete(objectId);
    endTimes.set(objectId, end);
    return end;
  }

  for (const item of project.items) schedule(item.id);
  steps.sort((first, second) => first.start - second.start);
  const duration = Math.max(cursor, ...endTimes.values());
  const extent = Math.max(
    duration,
    ...tracks.flatMap((track) => [
      ...track.steps.map((step) => step.end),
      ...track.lanes.flatMap((lane) => lane.steps.map((step) => step.end)),
    ]),
  );
  return { tracks, steps, runs, clips: legacyClips, duration, extent };
}

export function collectionIds(project: Project, expressionId: string, branch?: string): string[] {
  const ids = new Set([expressionId]);
  const queue = [expressionId];
  const items = new Map(project.items.map((item) => [item.id, item]));
  for (const source of queue) {
    for (const link of project.links) {
      if (link.source !== source || ids.has(link.target)) continue;
      const target = items.get(link.target);
      if (!target || (target.kind === 'spatial' && !link.binding && target.spec.kind !== 'blocks'))
        continue;
      if (
        source === expressionId &&
        branch &&
        !link.followView &&
        !isStructuralOutput(link.sourceHandle) &&
        (link.sourceHandle ?? branchOutput(mainBranch)) !== branchOutput(branch)
      )
        continue;

      ids.add(link.target);
      queue.push(link.target);
    }

    if (source === expressionId && branch && branch !== mainBranch) continue;
    for (const item of project.items) {
      if (
        item.kind === 'spatial' &&
        item.spec.expressionId === source &&
        !project.links.some((link) => link.binding && link.target === item.id)
      )
        ids.add(item.id);
    }
  }

  const groups = new Set(
    project.items.flatMap((item) => (ids.has(item.id) && item.group ? [item.group] : [])),
  );
  return project.items
    .filter((item) => ids.has(item.id) || (item.group && groups.has(item.group)))
    .map((item) => item.id);
}
