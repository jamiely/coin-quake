import { describe, expect, it } from 'vitest';
import { bannerFor, hotCue } from './hud';

describe('bannerFor', () => {
  it('keeps the QUAKE multiplier visible for the whole fever, even during Last Call', () => {
    expect(bannerFor('lastCall', true, 4, 0)).toBe('QUAKE x4!');
  });

  it('keeps the sudden-death countdown visible during fever', () => {
    expect(bannerFor('suddenDeath', true, 4, 7.2)).toBe('QUAKE x4! · OUT OF COINS 8');
  });

  it('returns the ordinary urgency banners outside fever', () => {
    expect(bannerFor('lastCall', false, 1, 0)).toBe('LAST CALL!');
    expect(bannerFor('playing', false, 1, 0)).toBe('');
  });
});

describe('hotCue', () => {
  it('shows the correct direction, multiplier and rounded-up expiry even before alignment', () => {
    expect(hotCue(0, 2, 10.1, true)).toEqual({ target: 'HOT RIGHT x5', seconds: 11, aligned: false });
    expect(hotCue(2, 2, 0.01, true)).toEqual({ target: 'HOT RIGHT x5', seconds: 1, aligned: true });
    expect(hotCue(1, 1, -0.1, true)).toEqual({ target: 'HOT CENTER x5', seconds: 0, aligned: true });
    expect(hotCue(2, 0, 4, true)?.target).toBe('HOT LEFT x5');
  });
  it('never shows DROP NOW during a blocked or non-playing phase', () => {
    expect(hotCue(0, 0, 10, false)).toBeNull();
  });
});
