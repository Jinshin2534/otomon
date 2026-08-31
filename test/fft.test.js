import { describe, it, expect } from 'vitest';
import { isPow2, magnitudeSpectrum } from '../src/lib/fft.js';

const SR = 44100;
const N = 2048;

function sine(freq, { n = N, sr = SR, amp = 1 } = {}) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return out;
}

describe('isPow2', () => {
  it('2の冪を判定する', () => {
    expect(isPow2(2048)).toBe(true);
    expect(isPow2(1000)).toBe(false);
    expect(isPow2(0)).toBe(false);
  });
});

describe('magnitudeSpectrum', () => {
  it('長さが2の冪でないと投げる', () => {
    expect(() => magnitudeSpectrum(new Float64Array(1000))).toThrow();
  });

  it('正弦波は対応するbinにピークを作り、振幅はほぼ1', () => {
    const spec = magnitudeSpectrum(sine(440));
    let kMax = 0;
    for (let k = 1; k < spec.length; k++) if (spec[k] > spec[kMax]) kMax = k;
    const freq = (kMax * SR) / N;
    expect(Math.abs(freq - 440)).toBeLessThan(SR / N);
    expect(spec[kMax]).toBeGreaterThan(0.7);
    expect(spec[kMax]).toBeLessThan(1.1);
  });

  it('遠く離れたbinはほぼ0', () => {
    const spec = magnitudeSpectrum(sine(440));
    const far = Math.round((4000 / SR) * N);
    expect(spec[far]).toBeLessThan(0.01);
  });
});
