import { describe, expect, it } from 'vitest';
import { editShortcut, isTextEntry } from './shortcuts';

const body = { tagName: 'BODY' };
const input = (type?: string) => ({ tagName: 'INPUT', type });

describe('Material Builder shortcuts', () => {
  it('Ctrl+Z undoes, Ctrl+Shift+Z and Ctrl+Y redo, Cmd works like Ctrl', () => {
    expect(editShortcut({ key: 'z', ctrlKey: true }, body)).toBe('undo');
    expect(editShortcut({ key: 'Z', ctrlKey: true, shiftKey: true }, body)).toBe('redo');
    expect(editShortcut({ key: 'y', ctrlKey: true }, body)).toBe('redo');
    expect(editShortcut({ key: 'z', metaKey: true }, body)).toBe('undo');
    expect(editShortcut({ key: 'z', metaKey: true, shiftKey: true }, body)).toBe('redo');
  });

  it('works on a non-Latin keyboard layout (the physical Z key)', () => {
    // Bengali layout: the Z key types a Bengali letter, e.key is that letter, e.code is still KeyZ.
    expect(editShortcut({ key: 'ৎ', code: 'KeyZ', ctrlKey: true }, body)).toBe('undo');
    expect(editShortcut({ key: 'য', code: 'KeyY', ctrlKey: true }, body)).toBe('redo');
  });

  it('keeps working while a checkbox, slider, menu or button has focus', () => {
    for (const t of [
      input('checkbox'),
      input('range'),
      input('radio'),
      input('color'),
      { tagName: 'SELECT' },
      { tagName: 'BUTTON' },
    ]) {
      expect(editShortcut({ key: 'z', ctrlKey: true }, t)).toBe('undo');
      expect(editShortcut({ key: 'Delete' }, t)).toBe('delete');
    }
  });

  it('leaves typing alone in text and number fields', () => {
    for (const t of [
      input(),
      input('text'),
      input('number'),
      input('search'),
      { tagName: 'TEXTAREA' },
      { tagName: 'DIV', isContentEditable: true },
    ]) {
      expect(isTextEntry(t)).toBe(true);
      expect(editShortcut({ key: 'z', ctrlKey: true }, t)).toBeNull();
      expect(editShortcut({ key: 'Backspace' }, t)).toBeNull();
    }
  });

  it('Delete and Backspace delete, Escape clears; other keys are not shortcuts', () => {
    expect(editShortcut({ key: 'Delete' }, body)).toBe('delete');
    expect(editShortcut({ key: 'Backspace' }, body)).toBe('delete');
    expect(editShortcut({ key: 'Escape' }, body)).toBe('escape');
    expect(editShortcut({ key: 'Delete', ctrlKey: true }, body)).toBeNull();
    expect(editShortcut({ key: 'z', ctrlKey: true, altKey: true }, body)).toBeNull();
    expect(editShortcut({ key: 'k', ctrlKey: true }, body)).toBeNull();
    expect(editShortcut({ key: 'z' }, body)).toBeNull();
  });

  it('copes with a key event that has no key (browser autofill) and with no focused element', () => {
    expect(editShortcut({}, null)).toBeNull();
    expect(editShortcut({ key: 'z', ctrlKey: true }, undefined)).toBe('undo');
  });
});
