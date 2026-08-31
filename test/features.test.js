import { describe, it, expect } from 'vitest';
import { magnitudeSpectrum } from '../src/lib/fft.js';
import { rms, spectralCentroid, findPeaks, estimatePitch, harmonicAmps, phaseAt } from '../src/lib/features.js';
import { mulberry32 } from '../src/lib/rng.js';

const SR = 44100;
const N = 2048;

function tone(partials, { n = N, sr = SR } = {}) {
  const out = new Float64Array(n);
  for (const { freq, amp } of partials) {
    for (let i = 0; i < n; i++) out[i] += amp * Math.sin((2 * Math.PI * freq * i) / sr);
  }
  return out;
}

describe('rms', () => {
  it('振幅Aの正弦波はA/√2', () => {
    const w = tone([{ freq: 441, amp: 0.8 }]);
    expect(rms(w)).toBeCloseTo(0.8 / Math.SQRT2, 2);
  });
});

describe('spectralCentroid', () => {
  it('単一binのスペクトルはそのbinの周波数を返す', () => {
    const spec = new Float64Array(N / 2);
    spec[100] = 1;
    expect(spectralCentroid(spec, SR)).toBeCloseTo((100 * SR) / N, 6);
  });
  it('無音は0', () => {
    expect(spectralCentroid(new Float64Array(N / 2), SR)).toBe(0);
  });
});

describe('findPeaks', () => {
  it('2音のピークを大きい順に周波数つきで返す', () => {
    const spec = magnitudeSpectrum(tone([{ freq: 440, amp: 1 }, { freq: 880, amp: 0.5 }]));
    const peaks = findPeaks(spec, SR);
    expect(peaks.length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(peaks[0].freq - 440)).toBeLessThan(3);
    expect(Math.abs(peaks[1].freq - 880)).toBeLessThan(3);
    expect(peaks[0].mag).toBeGreaterThan(peaks[1].mag);
  });
  it('無音は空配列', () => {
    expect(findPeaks(new Float64Array(N / 2), SR)).toEqual([]);
  });
});

describe('estimatePitch', () => {
  it('220Hz正弦波を1%以内で当てる', () => {
    const { freq, clarity } = estimatePitch(tone([{ freq: 220, amp: 0.5 }]), SR);
    expect(Math.abs(freq - 220) / 220).toBeLessThan(0.01);
    expect(clarity).toBeGreaterThan(0.9);
  });

  it('倍音が強くてもオクターブを間違えない', () => {
    const w = tone([
      { freq: 150, amp: 0.6 },
      { freq: 300, amp: 1 },
      { freq: 450, amp: 0.7 },
      { freq: 600, amp: 0.4 },
    ]);
    const { freq } = estimatePitch(w, SR);
    expect(Math.abs(freq - 150) / 150).toBeLessThan(0.02);
  });

  it('ホワイトノイズと無音は freq=0', () => {
    const rng = mulberry32(7);
    const noise = new Float64Array(N);
    for (let i = 0; i < N; i++) noise[i] = rng() * 2 - 1;
    expect(estimatePitch(noise, SR).freq).toBe(0);
    expect(estimatePitch(new Float64Array(N), SR).freq).toBe(0);
  });
});

describe('phaseAt', () => {
  it('既知の位相を回復する(整数周期)', () => {
    const n = N;
    const cycles = 32;
    const freq = (cycles * SR) / n;
    const phi = 0.7;
    const w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = Math.sin((2 * Math.PI * freq * i) / SR + phi);
    expect(phaseAt(w, freq, SR)).toBeCloseTo(phi, 2);
  });
});

describe('harmonicAmps', () => {
  it('倍音構成を最大1で正規化して拾う', () => {
    const spec = magnitudeSpectrum(tone([
      { freq: 200, amp: 1 },
      { freq: 400, amp: 0.5 },
      { freq: 600, amp: 0.25 },
    ]));
    const amps = harmonicAmps(spec, SR, 200, { maxOrder: 4 });
    expect(amps[0]).toBeCloseTo(1, 1);
    expect(amps[1]).toBeCloseTo(0.5, 1);
    expect(amps[2]).toBeCloseTo(0.25, 1);
    expect(amps[3]).toBeLessThan(0.1);
  });
  it('f0=0なら全部0', () => {
    expect(harmonicAmps(new Float64Array(N / 2), SR, 0)).toEqual([0, 0, 0, 0, 0, 0]);
  });
});
