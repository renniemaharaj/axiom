<script lang="ts">
  import MathGlyph from '../components/MathGlyph.svelte';
  import SegmentedControl from '../components/ui/SegmentedControl.svelte';
  import type { ClosePopover } from '../components/ui/callbacks';
  import { Check, CircleHelp, Ellipsis, Pencil, Plus } from 'lucide-svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import Button from '../components/ui/Button.svelte';
  import Checkbox from '../components/ui/Checkbox.svelte';
  import ConfirmationActions from '../components/ui/ConfirmationActions.svelte';
  import Dialog from '../components/ui/Dialog.svelte';
  import Dropdown from '../components/ui/Dropdown.svelte';
  import EmptyState from '../components/ui/EmptyState.svelte';
  import Input from '../components/ui/Input.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import Tooltip from '../components/ui/Tooltip.svelte';
  import IconButton from '../components/IconButton.svelte';
  import MathActionButton from '../components/MathActionButton.svelte';
  import MathActionToolbar from '../components/MathActionToolbar.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';

  import NumberStepper from '../components/ui/NumberStepper.svelte';
  const directions = [
    { value: 'left', label: 'Shift decimal left' },
    { value: 'right', label: 'Shift decimal right' },
  ] as const;
  let direction = $state<'left' | 'right'>('left');
  let presentation = $state<'compact' | 'icons'>('compact');
  let count = $state(3);
  let confirming = $state(false);
  let confirmed = $state(false);
  let checked = $state(true);
</script>

<div class="showcase-grid">
  <InspectorSection title="Commands">
    <p class="type-description">Confirm the task in the dialog; keep its entry point secondary.</p>
    <ActionGroup label="Example commands" class="showcase-actions">
      <Button tone="secondary" onclick={() => (confirming = true)}><Plus size={16} /> Open dialog</Button
      >
      <Button tone="secondary" disabled>Unavailable</Button>
      <Dropdown label="Example actions">
        {#snippet trigger(id, open, toggle)}
          <IconButton
            icon={Ellipsis}
            label="Example actions"
            expanded={open}
            controls={id}
            onclick={toggle}
          />
        {/snippet}
        {#snippet children(close: ClosePopover)}
          <Button onclick={() => close(true)}><Pencil size={16} /> Edit</Button>
          <Button onclick={() => close(true)}><Check size={16} /> Apply</Button>
        {/snippet}
      </Dropdown>
      <Tooltip text="Open a nearby control with the keyboard or pointer." label="Control help">
        <CircleHelp size={16} />
      </Tooltip>
    </ActionGroup>
    <MathActionToolbar label="Example mathematical actions">
      <MathActionButton glyph="left" label="Shift decimal left" onclick={() => (confirmed = true)} />
      <MathActionButton
        glyph="normalize"
        label="Normalize factors"
        unavailable="Choose a partner first."
        onclick={() => {}}
      />
    </MathActionToolbar>
  </InspectorSection>

  <InspectorSection title="Segmented choices">
    <SegmentedControl
      label="Option presentation"
      presentation="compact"
      options={[
        { value: 'compact', label: 'Labeled icons' },
        { value: 'icons', label: 'Icons only' },
      ]}
      value={presentation}
      onSelect={(next: 'compact' | 'icons') => (presentation = next)}
    />
    <SegmentedControl
      label="Shift direction"
      {presentation}
      options={directions}
      value={direction}
      onSelect={(next: 'left' | 'right') => (direction = next)}
    >
      {#snippet graphic(value)}<MathGlyph glyph={value} size={17} />{/snippet}
    </SegmentedControl>
  </InspectorSection>
  <InspectorSection title="Inputs and validation">
    <InspectorRow label="Expression name">
      {#snippet children(id)}<Input {id} value="Surface area" />{/snippet}
    </InspectorRow>
    <InspectorRow label="Angle unit">
      {#snippet children(id)}
        <SelectFrame>
          <select {id}>
            <option>Radians</option>
            <option>Degrees</option>
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
    <NumberStepper
      label="Counters"
      min={0}
      max={4}
      value={count}
      onChange={(n: number) => (count = n)}
    />
    <Checkbox bind:checked>Show measurement units</Checkbox>
    <StatusMessage message="Enter a finite numerical value." kind="error" />
    <StatusMessage message="Transformation applied." kind="valid" />
  </InspectorSection>

  <InspectorSection title="Display settings" expanded={false}>
    <EmptyState message="Adjustments appear here when an object is selected." />
  </InspectorSection>
</div>

<StatusMessage message={confirmed ? 'Example action confirmed.' : ''} kind="valid" />

<Dialog title="Apply the example change?" bind:open={confirming}>
  {#snippet children(close: () => void)}
    <p class="type-description">The showcase displays a confirmation status after applying.</p>
    <ConfirmationActions
      confirmLabel="Apply"
      onCancel={close}
      onConfirm={() => {
        confirmed = true;
        close();
      }}
    />
  {/snippet}
</Dialog>
