import { describe, it, expect } from 'vitest';
import { createDemoState, demoWaveform, demoF0 } from '../src/lib/demo.js';
import { estimatePitch, rms } from '../src/lib/features.js';

const SR = 44100;

describe('demoWaveform', () => {
  it('フレーム間で波形が連続する(クリックノイズなし)', () => {
    const state = createDemoState();
    const a = demoWaveform(state, { length: 2048, sampleRate: SR });
    const b = demoWaveform(state, { length: 2048, sampleRate: SR });
    const step = Math.abs(b[0] - a[2047]);
    // 隣接サンプルの典型的な差と同程度であること
    let typical = 0;
    for (let i = 1; i < 2048; i++) typical = Math.max(typical, Math.abs(a[i] - a[i - 1]));
    expect(step).toBeLessThanOrEqual(typical * 1.5);
  });

  it('ピッチ推定できる周期信号になっている', () => {
    const state = createDemoState();
    demoWaveform(state, { length: 2048, sampleRate: SR });
    const w = demoWaveform(state, { length: 2048, sampleRate: SR });
    const { freq, clarity } = estimatePitch(w, SR);
    expect(clarity).toBeGreaterThan(0.8);
    // 生成時のf0(フレーム中央時刻)と大きくズレない
    const expected = demoF0(state.t - 1024 / SR);
    expect(Math.abs(freq - expected) / expected).toBeLessThan(0.08);
    expect(rms(w)).toBeGreaterThan(0.05);
  });
});
