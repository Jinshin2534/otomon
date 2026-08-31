import { describe, it, expect } from 'vitest';
import { ema, hysteresisInt, clamp } from '../src/lib/smooth.js';

describe('ema', () => {
  it('初回はそのまま、以後は目標に収束する', () => {
    expect(ema(null, 10, 0.3)).toBe(10);
    let v = 0;
    for (let i = 0; i < 50; i++) v = ema(v, 10, 0.3);
    expect(v).toBeCloseTo(10, 3);
  });
});

describe('hysteresisInt', () => {
  it('境界近くの揺れでは変わらず、大きく越えたら変わる', () => {
    expect(hysteresisInt(null, 3.4)).toBe(3);
    expect(hysteresisInt(3, 3.6)).toBe(3);
    expect(hysteresisInt(3, 3.74)).toBe(3);
    expect(hysteresisInt(3, 3.8)).toBe(4);
    expect(hysteresisInt(3, 1.9)).toBe(2);
  });
});

describe('clamp', () => {
  it('範囲に収める', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});
