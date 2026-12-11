import { describe, expect, it } from 'vitest';
import { comboLadder, peakOverlap } from './sound';

describe('comboLadder', () => {
  it('gives finite notes for every combo, including 0 (a coin paid after the run ended)', () => {
    for (const combo of [0, 1, 2, 5, 25, 100]) {
      const { climb, f } = comboLadder(combo);
      expect(Number.isFinite(climb) && Number.isFinite(f)).toBe(true);
    }
    expect(comboLadder(0)).toEqual(comboLadder(1));
    expect(comboLadder(6).f).toBeGreaterThan(comboLadder(5).f);
  });
});

describe('peakOverlap', () => {
  it('counts voices sounding at once, not every voice touching the interval', () => {
    // Ten back-to-back notes under one long cymbal: only one note sounds at any instant.
    const notes: [number, number][] = Array.from({ length: 10 }, (_, i) => [i, i + 1]);
    expect(peakOverlap(notes, 0, 10)).toBe(1);
    expect(peakOverlap([...notes, [2, 3]], 0, 10)).toBe(2);
    expect(peakOverlap(notes, 20, 21)).toBe(0);
  });
});
