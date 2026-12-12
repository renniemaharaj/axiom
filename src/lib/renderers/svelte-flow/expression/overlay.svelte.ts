import { moveToolbarFocus } from '../../../components/ui/behavior/toolbar-keys';
import { tick } from 'svelte';
import type { ExpressionInteraction } from './expression-interaction.svelte';
import { type Mode } from './expression-types';

export class ExpressionOverlay {
  overlay = $state<HTMLDivElement>();
  dial = $state<HTMLButtonElement>();
  mode = $state<Mode>('actions');
  anchor = $state<{ x: number; y: number }>();
  open = $state(false);
  more = $state(false);
  error = $state('');

  constructor(private readonly interaction: ExpressionInteraction) {}

  connect(): void {
    $effect(() => {
      if (!this.interaction.props.selected && this.open) {
        this.open = false;
        this.closeTransient();
      }
    });

    $effect(() => {
      const element = this.overlay;
      if (!this.open || !element) return;
      const scroll = this.interaction.viewport.viewport;
      if (!scroll) return;
      const canvas = scroll.closest('.svelte-flow__viewport');
      const observer = new MutationObserver(this.place);
      if (canvas) observer.observe(canvas, { attributes: true, attributeFilter: ['style'] });
      const resize = new ResizeObserver(this.place);
      resize.observe(scroll);
      resize.observe(element);
      window.addEventListener('resize', this.place);
      window.addEventListener('scroll', this.place, true);
      return () => {
        observer.disconnect();
        resize.disconnect();
        window.removeEventListener('resize', this.place);
        window.removeEventListener('scroll', this.place, true);
      };
    });

    $effect(() => {
      if (this.open && this.interaction.viewport.scene) {
        const activeMode = this.mode;
        const element = this.interaction.viewport.focus;
        void tick().then(() => {
          if (this.mode === activeMode && this.interaction.viewport.focus === element) this.place();
        });
      }
    });
  }

  place = (): void => {
    if (!this.open || !this.overlay || !this.interaction.viewport.viewport) return;
    const element = this.interaction.viewport.toolbarAnchor();
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const bounds = this.interaction.viewport.viewport.getBoundingClientRect();
    const clipped =
      this.mode !== 'history' &&
      (rect.bottom < bounds.top - 45 ||
        rect.top > bounds.bottom ||
        rect.right < bounds.left ||
        rect.left > bounds.right);
    if (
      clipped ||
      rect.right < 0 ||
      rect.left > window.innerWidth ||
      rect.bottom < 0 ||
      rect.top > window.innerHeight
    ) {
      this.anchor = undefined;
      return;
    }

    const width = this.overlay.offsetWidth;
    const height = this.overlay.offsetHeight;
    const x = Math.min(window.innerWidth - width - 8, Math.max(8, rect.left + (rect.width - width) / 2));
    const above = rect.top - height - 8;
    const below = rect.bottom + 8;
    const y = above >= 8 ? above : Math.min(below, window.innerHeight - height - 8);
    this.anchor = { x, y: Math.max(8, y) };
  };

  closeTransient = (): void => {
    this.more = false;
    this.interaction.gestures.partner = undefined;
    this.interaction.notation.balanceChoice = 'defer';
    this.interaction.actions.parameter = '';
    this.interaction.actions.draft = undefined;
    this.interaction.actions.offer = undefined;
    this.interaction.gestures.pickup = false;
    this.interaction.gestures.availableDrops = [];
    this.interaction.gestures.foreign = undefined;
    this.interaction.gestures.hoverTarget = undefined;
    this.error = '';
  };

  dismiss = (restoreFocus = false): void => {
    this.open = false;
    this.closeTransient();
    if (restoreFocus) {
      if (this.mode === 'history') this.dial?.focus();
      else if (this.interaction.viewport.focus)
        this.interaction.viewport.elementFor(this.interaction.viewport.focus)?.focus();
    }
    this.mode = 'actions';
  };

  focusOverlay = (): void => {
    const control =
      this.overlay?.querySelector<HTMLElement>('[data-primary-control]') ??
      this.overlay?.querySelector<HTMLButtonElement>('button');
    control?.focus();
  };

  menuKeys = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.dismiss(true);
      return;
    }
    if (this.mode === 'actions' && this.overlay) moveToolbarFocus(event, this.overlay);
  };

  outside = (event: PointerEvent): void => {
    if (!(event.target instanceof Node) || !this.open) return;
    if (
      !this.interaction.viewport.viewport?.contains(event.target) &&
      !this.overlay?.contains(event.target) &&
      event.target !== this.dial
    )
      this.dismiss();
  };
}
