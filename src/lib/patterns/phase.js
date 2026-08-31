// 位相織り: 波形の時間遅れ埋め込み (x(t), x(t−τ))。
// 正弦波は円、倍音が入ると軌道が折れ曲がり、声や楽器ごとの「指紋」が出る。

import { clamp } from '../smooth.js';

/** ピッチ周期の1/4を遅延τ(サンプル数)にする。無音時は fallback */
export function tauForPitch(freq, sampleRate, { fallback = 128, maxTau = 512 } = {}) {
  if (freq <= 0) return fallback;
  return clamp(Math.round(sampleRate / freq / 4), 1, maxTau);
}

/**
 * 軌道点列を返す: [[x(t), x(t−τ)], ...]。最大絶対値で[-1,1]に正規化。
 * 無音(最大値がepsilon未満)なら空配列。
 */
export function phasePoints(waveform, tau, { stride = 1, epsilon = 1e-4 } = {}) {
  let maxAbs = 0;
  for (let i = 0; i < waveform.length; i++) {
    const a = Math.abs(waveform[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < epsilon) return [];
  const points = [];
  for (let i = tau; i < waveform.length; i += stride) {
    points.push([waveform[i] / maxAbs, waveform[i - tau] / maxAbs]);
  }
  return points;
}
