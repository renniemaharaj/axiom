<script lang="ts">
  import { keypadCharacter } from '../workspace/keyboard';

  let {
    id,
    label,
    rows = 1,
    value = $bindable(''),
    element = $bindable<HTMLTextAreaElement>(),
    onCommit,
    onCancel,
    onInput,
    onBlur,
    invalid = false,
    describedBy,
  }: {
    id?: string | undefined;
    label?: string | undefined;
    rows?: number;
    value?: string;
    element?: HTMLTextAreaElement | undefined;
    onCommit: () => void;
    onCancel: () => void;
    onInput?: (() => void) | undefined;
    onBlur?: (() => void) | undefined;
    invalid?: boolean;
    describedBy?: string;
  } = $props();

  function onKey(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (event.isComposing) return;
    if (event.key === 'Enter' && (rows === 1 || !event.shiftKey || event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onCommit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onCancel();
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      const character = keypadCharacter(event.code);
      if (character !== undefined && character !== event.key) {
        event.preventDefault();
        const editor = event.currentTarget;
        editor.setRangeText(character, editor.selectionStart, editor.selectionEnd, 'end');
        value = editor.value;
        onInput?.();
      }
    }
  }
</script>

<textarea
  {id}
  {rows}
  aria-label={label}
  aria-describedby={describedBy}
  aria-invalid={invalid || undefined}
  spellcheck="false"
  bind:this={element}
  bind:value
  oninput={onInput}
  onblur={onBlur}
  onkeydown={onKey}
></textarea>
