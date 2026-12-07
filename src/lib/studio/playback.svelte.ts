import { onDestroy } from 'svelte';
import { workspaceScene, type VisualItem } from '../workspace/project';
import {
  collectionIds,
  playbackPlan,
  type PlaybackFocus,
  type PlaybackMode,
  type PlaybackScope,
  type PlaybackStep,
} from '../workspace/timeline';
import type { Easing } from '../engine/animation/animation';
import type { Studio } from './studio.svelte';

export class StudioPlayback {
  commitAnimation = $state.raw<{
    tile: string;
    step: string;
    trace: NonNullable<VisualItem['committedTrace']>;
  }>();
  mode = $state<PlaybackMode>('active');
  scope = $state<PlaybackScope>('workspace');
  restartOnSettingsChange = $state(false);
  participants = $state.raw<Record<string, string[]>>({});
  speed = $state(1);
  explanations = $state(true);
  previewing: boolean;
  time: number;
  playing = $state(false);
  visible = $state(true);
  direction: 1 | -1 = 1;
  playbackRun = 0;
  playbackBoundary: number | undefined | undefined;
  playbackFocus = $state.raw<PlaybackFocus>();
  frame = 0;
  lastTimestamp: number | undefined | undefined;
  easing = $state<Easing>('ease-in-out');
  stepDuration = $state(1.25);
  plan = $derived.by(() =>
    playbackPlan(this.studio.document.project, {
      mode: this.scope === 'branch' ? 'active' : this.mode,
      focusedExpression: this.scope === 'branch' ? this.studio.selection.focusedExpression : undefined,
      selections: this.studio.selection.selections,
      participants: this.participants,
      duration: this.stepDuration,
      easing: this.easing,
    }),
  );
  duration = $derived.by(() => this.plan.duration);
  activeSteps = $derived.by(() =>
    this.previewing
      ? this.plan.steps.filter((step) => this.time >= step.start && this.time < step.end)
      : [],
  );
  playingBranches = $derived.by(() =>
    this.playing ? this.plan.runs.filter((run) => this.time >= run.start && this.time < run.end) : [],
  );
  presenting = $derived.by(() =>
    this.playing
      ? [
          ...new Set([
            ...this.playingBranches.flatMap((run) =>
              collectionIds(this.studio.document.project, run.objectId, run.branch.id),
            ),
            ...this.activeSteps
              .filter((step) => !step.state)
              .flatMap((step) => collectionIds(this.studio.document.project, step.objectId)),
          ]),
        ]
      : [],
  );
  canAdvance = $derived.by(() => this.plan.steps.some((step) => step.end > this.time));

  constructor(private readonly studio: Studio) {
    const settings = studio.embed?.settings.playback;
    if (settings) {
      this.visible = false;
      this.speed = settings.speed;
      this.mode = settings.mode;
      this.scope = settings.branch ? 'branch' : settings.scope;
      this.participants = settings.participants;
      this.easing = settings.easing;
      this.stepDuration = settings.stepDuration;
      this.explanations = settings.explanations && (studio.embed?.settings.interface.help ?? true);
    }

    this.previewing = $state(
      this.studio.document.startup.project.previewTime !== undefined ||
        (!this.studio.document.startup.loaded && this.studio.document.startup.project.clips.length > 0),
    );
    this.time = $state(
      this.studio.document.startup.project.previewTime ??
        (this.studio.document.startup.loaded
          ? playbackPlan(this.studio.document.startup.project).duration
          : 1.5),
    );
  }

  connect(): void {
    onDestroy(this.stop);
  }

  pause = (): void => {
    this.playbackRun++;
    this.playing = false;
    this.lastTimestamp = undefined;
    this.playbackFocus = undefined;
    cancelAnimationFrame(this.frame);
  };

  stop = (): void => {
    this.pause();
    this.previewing = false;
  };

  seek = (value: number): void => {
    this.pause();
    this.commitAnimation = undefined;
    this.previewing = true;
    this.time = Math.max(0, Math.min(this.duration, value));
  };

  advance = (timestamp: number): void => {
    if (!this.playing) return;
    if (this.lastTimestamp !== undefined) {
      const boundary = this.playbackBoundary ?? (this.direction === 1 ? this.duration : 0);
      const elapsed = ((timestamp - this.lastTimestamp) / 1000) * this.speed;
      this.time =
        this.direction === 1
          ? Math.min(boundary, this.time + elapsed)
          : Math.max(boundary, this.time - elapsed);
      if (this.time === boundary) {
        if (this.studio.embed?.settings.playback.loop && this.playbackBoundary === undefined) {
          this.time = this.direction === 1 ? 0 : this.duration;
        } else {
          this.pause();
          return;
        }
      }
    }

    this.lastTimestamp = timestamp;
    this.frame = requestAnimationFrame(this.advance);
  };

  startPlayback = (start: number, request: 1 | -1, boundary?: number): void => {
    if (!this.visible) return;
    this.pause();
    this.commitAnimation = undefined;
    this.time = start;
    this.direction = request;
    this.playbackBoundary = boundary;
    this.previewing = true;
    this.playing = true;
    const step = this.plan.steps.find((step) => start >= step.start && start < step.end);
    if (!this.studio.embed && step && !step.state && !this.plan.runs.length) {
      const ids = new Set(collectionIds(this.studio.document.project, step.objectId));
      const snapshot = (time: number) =>
        workspaceScene(this.studio.document.project, time, this.plan.clips).filter(({ item }) =>
          ids.has(item.id),
        );
      const run = this.playbackRun;
      this.playbackFocus = {
        from: snapshot(step.start),
        to: snapshot(step.end),
        complete: () => {
          if (this.playing && run === this.playbackRun) this.frame = requestAnimationFrame(this.advance);
        },
      };
    } else {
      this.frame = requestAnimationFrame(this.advance);
    }
  };

  onPlaybackSettingsChange = (scheduleChanged = false): void => {
    if (this.restartOnSettingsChange && this.duration && (this.playing || this.previewing)) {
      this.startPlayback(this.direction === 1 ? 0 : this.duration, this.direction);
      return;
    }
    if (scheduleChanged) {
      if (this.playing && this.duration)
        this.startPlayback(Math.min(this.time, this.duration), this.direction);
      else if (this.previewing) this.seek(this.time);
      else this.time = Math.min(this.time, this.duration);
    }
  };

  play = (request: 1 | -1): void => {
    if (!this.duration || !this.visible) return;
    if (this.playing && (request === this.direction || request === 1)) {
      this.pause();
      return;
    }
    const position = this.previewing ? this.time : request === 1 ? 0 : this.duration;
    const start =
      request === 1 && position >= this.duration
        ? 0
        : request === -1 && position <= 0
          ? this.duration
          : position;
    this.startPlayback(start, request);
  };

  playClip = (step: PlaybackStep): void => {
    if (step.state) {
      this.studio.selection.browseMathStep(step.objectId, step.state.id, step.branch, true);
      return;
    }
    if (this.scope === 'branch' && this.studio.selection.focusedExpression !== step.objectId) {
      this.studio.selection.setFocus([step.objectId]);
      const focusedStep = this.plan.steps.find((candidate) => candidate.id === step.id);
      if (focusedStep) this.startPlayback(focusedStep.start, 1, focusedStep.end);
      return;
    }
    this.startPlayback(step.start, 1, step.end);
  };

  playNext = (): void => {
    const current = this.plan.steps.find((step) => step.end > this.time);
    if (!current) return;
    if (current.state) this.seek(current.end);
    else this.startPlayback(Math.max(this.time, current.start), 1, current.end);
  };

  previous = (): void => {
    const boundary = this.plan.steps.findLast((step) => step.end < this.time - 0.001)?.end ?? 0;
    this.seek(boundary);
  };

  updateTransition = (duration: number): void => {
    if (
      !this.studio.selection.selectedMath ||
      !this.studio.selection.selectedStep?.parent ||
      !Number.isFinite(duration)
    )
      return;
    const id = this.studio.selection.selectedMath.id;
    const step = this.studio.selection.selectedStep.id;
    const transitions = this.studio.document.project.transitions?.[id] ?? {};
    this.studio.document.commit({
      ...this.studio.document.project,
      transitions: {
        ...this.studio.document.project.transitions,
        [id]: {
          ...transitions,
          [step]: {
            duration: Math.min(20, Math.max(0.1, duration)),
            easing: transitions[step]?.easing ?? this.easing,
          },
        },
      },
    });
  };
}
