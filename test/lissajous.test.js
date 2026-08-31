import { describe, it, expect } from 'vitest';
import { ratioFromFreqs, lissajousPoints } from '../src/lib/patterns/lissajous.js';

describe('ratioFromFreqs', () => {
  it('440:660 → 3:2', () => {
    expect(ratioFromFreqs(440, 660)).toEqual({ a: 3, b: 2 });
  });
  it('200:500 → 5:2', () => {
    expect(ratioFromFreqs(200, 500)).toEqual({ a: 5, b: 2 });
  });
  it('同じ周波数は1:1、順序に依存しない', () => {
    expect(ratioFromFreqs(300, 300)).toEqual({ a: 1, b: 1 });
    expect(ratioFromFreqs(660, 440)).toEqual(ratioFromFreqs(440, 660));
  });
  it('不正入力は1:1', () => {
    expect(ratioFromFreqs(0, 500)).toEqual({ a: 1, b: 1 });
  });
});

describe('lissajousPoints', () => {
  it('閉曲線(始点=終点)で[-1,1]に収まる', () => {
    const pts = lissajousPoints({ a: 3, b: 2, delta: Math.PI / 4, steps: 360 });
    expect(pts.length).toBe(361);
    expect(pts[0][0]).toBeCloseTo(pts[360][0], 9);
    expect(pts[0][1]).toBeCloseTo(pts[360][1], 9);
    for (const [x, y] of pts) {
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y)).toBeLessThanOrEqual(1);
    }
  });
});
