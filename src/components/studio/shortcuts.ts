// Keyboard shortcuts of the Material Builder workspace (undo, redo, delete, escape). Before this, the
// workspace ignored every shortcut while any form control had focus, so Ctrl+Z and Delete did nothing after a
// click on a checkbox, slider or menu, and a Bengali or other non-Latin keyboard layout never matched "z".
// Only fields where the browser's own text editing applies (text boxes, number boxes, text areas) keep the keys.

export type EditShortcut = 'undo' | 'redo' | 'delete' | 'escape';

/** The parts of a KeyboardEvent this needs (so it can be unit tested without a DOM). */
export interface KeyLike {
  key?: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/** The parts of the focused element this needs. */
export interface TargetLike {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
}

// Input types that are not typed into: the workspace may use the keys while one of these has focus.
const NOT_TYPED = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/** True when the browser's own text editing (its own undo, Backspace) belongs to this element. */
export function isTextEntry(t: TargetLike | null | undefined): boolean {
  if (!t) return false;
  if (t.isContentEditable) return true;
  const tag = (t.tagName ?? '').toUpperCase();
  if (tag === 'TEXTAREA') return true;
  if (tag !== 'INPUT') return false;
  return !NOT_TYPED.has((t.type ?? 'text').toLowerCase());
}

/** Which workspace shortcut a key press is, or null when it is not one (or belongs to a text field). */
export function editShortcut(e: KeyLike, target: TargetLike | null | undefined): EditShortcut | null {
  if (isTextEntry(target)) return null;
  const key = typeof e.key === 'string' ? e.key : '';
  const code = typeof e.code === 'string' ? e.code : '';
  const mod = !!(e.ctrlKey || e.metaKey);
  if (mod && !e.altKey) {
    // e.code is the physical key, so the shortcut works on any keyboard layout.
    const isZ = key.toLowerCase() === 'z' || code === 'KeyZ';
    const isY = key.toLowerCase() === 'y' || code === 'KeyY';
    if (isZ) return e.shiftKey ? 'redo' : 'undo';
    if (isY && !e.shiftKey) return 'redo';
    return null;
  }
  if (mod || e.altKey) return null;
  if (key === 'Delete' || key === 'Backspace') return 'delete';
  if (key === 'Escape') return 'escape';
  return null;
}
