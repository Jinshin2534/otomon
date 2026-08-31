import { describe, it, expect } from 'vitest';
import {
  MODES, chladniValue, pitchToModeIndex,
  createParticles, stepParticles, meanAbsDisplacement,
} from '../src/lib/patterns/chladni.js';
import { mulberry32 } from '../src/lib/rng.js';

describe('chladniValue', () => {
  it('xとyを入れ替えると符号が反転する', () => {
    expect(chladniValue(0.3, -0.7, 3, 2)).toBeCloseTo(-chladniValue(-0.7, 0.3, 3, 2), 12);
  });
  it('mとnを入れ替えると符号が反転する', () => {
    expect(chladniValue(0.3, -0.7, 3, 2)).toBeCloseTo(-chladniValue(0.3, -0.7, 2, 3), 12);
  });
  it('m=nでは恒等的に0', () => {
    expect(chladniValue(0.13, 0.87, 4, 4)).toBeCloseTo(0, 12);
  });
});

describe('pitchToModeIndex', () => {
  it('端でクランプされ、間は単調増加', () => {
    expect(pitchToModeIndex(10)).toBe(0);
    expect(pitchToModeIndex(5000)).toBe(MODES.length - 1);
    expect(pitchToModeIndex(400)).toBeGreaterThan(pitchToModeIndex(200));
  });
  it('無音(0Hz)は0', () => {
    expect(pitchToModeIndex(0)).toBe(0);
  });
});

describe('particles', () => {
  it('勾配降下で節線に集まる(平均|u|が大きく減る)', () => {
    const rng = mulberry32(42);
    const p = createParticles(500, rng);
    const before = meanAbsDisplacement(p, 3, 2);
    for (let s = 0; s < 200; s++) stepParticles(p, { m: 3, n: 2, drive: 0, rng });
    const after = meanAbsDisplacement(p, 3, 2);
    expect(after).toBeLessThan(before / 5);
  });

  it('強い加振でも板の外に出ない', () => {
    const rng = mulberry32(7);
    const p = createParticles(200, rng);
    for (let s = 0; s < 100; s++) stepParticles(p, { m: 5, n: 2, drive: 3, rng });
    for (let i = 0; i < p.length; i++) {
      expect(Math.abs(p[i])).toBeLessThanOrEqual(1);
    }
  });
});
