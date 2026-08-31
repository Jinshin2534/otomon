import { describe, it, expect } from 'vitest';
import { tauForPitch, phasePoints } from '../src/lib/patterns/phase.js';

describe('tauForPitch', () => {
  it('ピッチ周期の1/4(サンプル数)を返す', () => {
    expect(tauForPitch(220, 44100)).toBe(Math.round(44100 / 220 / 4));
  });
  it('無音はfallback、極端な低音はクランプ', () => {
    expect(tauForPitch(0, 44100)).toBe(128);
    expect(tauForPitch(1, 44100, { maxTau: 512 })).toBe(512);
  });
});

describe('phasePoints', () => {
  it('正弦波+τ=1/4周期は単位円になる', () => {
    const period = 200;
    const n = 2048;
    const w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = Math.sin((2 * Math.PI * i) / period);
    const pts = phasePoints(w, period / 4);
    expect(pts.length).toBeGreaterThan(1000);
    for (const [x, y] of pts) {
      expect(Math.abs(Math.hypot(x, y) - 1)).toBeLessThan(0.05);
    }
  });
  it('無音は空配列', () => {
    expect(phasePoints(new Float64Array(1024), 50)).toEqual([]);
  });
});
