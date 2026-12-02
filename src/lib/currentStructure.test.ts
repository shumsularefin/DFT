import { describe, expect, it } from 'vitest';
import type { Structure } from './crystal/types';
import { CURRENT_KEY, clearCurrent, loadCurrent, magmomFits, saveCurrent } from './currentStructure';
import type { KV } from './handoff';

const mem = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

const nio: Structure = {
  lattice: [
    [4.17, 0, 0],
    [0, 4.17, 0],
    [0, 0, 4.17],
  ],
  species: ['Ni', 'O'],
  frac: [
    [0, 0, 0],
    [0.5, 0.5, 0.5],
  ],
  comment: 'NiO',
};

describe('current structure store', () => {
  it('round-trips a structure with its label and MAGMOM', () => {
    const kv = mem();
    expect(saveCurrent(nio, { label: 'NiO test', magmom: '2.0 0.0', from: 'builder' }, kv, 5)).toBe(true);
    const c = loadCurrent(kv)!;
    expect(c.structure).toEqual(nio);
    expect(c.label).toBe('NiO test');
    expect(c.magmom).toBe('2.0 0.0');
    expect(c.from).toBe('builder');
    expect(c.savedAt).toBe(5);
    // reading does not clear it, unlike a hand-off
    expect(loadCurrent(kv)).not.toBeNull();
  });

  it('drops a MAGMOM that does not match the atom count, keeps 3N for non-collinear', () => {
    const kv = mem();
    saveCurrent(nio, { magmom: '2.0', from: 'magnetic' }, kv);
    expect(loadCurrent(kv)!.magmom).toBeUndefined();
    saveCurrent(nio, { magmom: '0 0 2 0 0 0', from: 'magnetic' }, kv);
    expect(loadCurrent(kv)!.magmom).toBe('0 0 2 0 0 0');
    expect(magmomFits('2*1.0', nio)).toBe(true);
  });

  it('falls back to the POSCAR comment as the label', () => {
    const kv = mem();
    saveCurrent(nio, { from: 'kpath' }, kv);
    expect(loadCurrent(kv)!.label).toBe('NiO');
  });

  it('rejects malformed stored values and unknown tools', () => {
    const kv = mem();
    kv.setItem(CURRENT_KEY, '{not json');
    expect(loadCurrent(kv)).toBeNull();
    kv.setItem(
      CURRENT_KEY,
      JSON.stringify({ v: 1, structure: { lattice: [] }, label: 'x', from: 'builder', savedAt: 1 }),
    );
    expect(loadCurrent(kv)).toBeNull();
    kv.setItem(
      CURRENT_KEY,
      JSON.stringify({ v: 1, structure: nio, label: 'x', from: 'nowhere', savedAt: 1 }),
    );
    expect(loadCurrent(kv)).toBeNull();
  });

  it('does not store an empty cell and survives a full or missing store', () => {
    const kv = mem();
    expect(saveCurrent({ ...nio, species: [], frac: [] }, { from: 'builder' }, kv)).toBe(false);
    const full: KV = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(saveCurrent(nio, { from: 'builder' }, full)).toBe(false);
    expect(saveCurrent(nio, { from: 'builder' }, null)).toBe(false);
    expect(loadCurrent(null)).toBeNull();
  });

  it('clears', () => {
    const kv = mem();
    saveCurrent(nio, { from: 'builder' }, kv);
    clearCurrent(kv);
    expect(loadCurrent(kv)).toBeNull();
  });
});
