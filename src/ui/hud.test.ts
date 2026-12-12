import { describe, expect, it } from 'vitest';
import { bannerFor } from './hud';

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
