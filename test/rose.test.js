import { describe, it, expect } from 'vitest';
import { roseLayers, countPetals } from '../src/lib/patterns/rose.js';

describe('countPetals', () => {
  it('基音のみ(r=cosθ)は2枚', () => {
    expect(countPetals([1])).toBe(2);
  });
  it('3次のみ(r=cos3θ)は6枚', () => {
    expect(countPetals([0, 0, 1])).toBe(6);
  });
});

describe('roseLayers', () => {
  it('しきい値を超える倍音だけがレイヤーになる', () => {
    const { layers } = roseLayers([1, 0.5, 0.01]);
    expect(layers.map((l) => l.order)).toEqual([1, 2]);
    expect(layers[1].weight).toBe(0.5);
  });

  it('レイヤーの最大半径はその倍音の振幅', () => {
    const { layers } = roseLayers([0.7]);
    let rMax = 0;
    for (const [x, y] of layers[0].points) rMax = Math.max(rMax, Math.hypot(x, y));
    expect(rMax).toBeCloseTo(0.7, 6);
  });

  it('最も強い倍音の次数を返す', () => {
    expect(roseLayers([0.2, 1, 0.1]).dominantOrder).toBe(2);
    expect(roseLayers([1]).dominantOrder).toBe(1);
  });

  it('全部0でも基音の花にフォールバックしNaNを出さない', () => {
    const { layers } = roseLayers([0, 0, 0]);
    expect(layers.length).toBe(1);
    for (const [x, y] of layers[0].points) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
    }
  });
});
