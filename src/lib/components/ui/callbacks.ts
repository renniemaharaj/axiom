export type InputChange = Event & { currentTarget: HTMLInputElement };
export type InputKey = KeyboardEvent & { currentTarget: HTMLInputElement };
export type ButtonClick = MouseEvent & { currentTarget: HTMLButtonElement };
export type ClosePopover = (restoreFocus?: boolean) => void;
