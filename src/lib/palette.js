import { clamp } from './smooth.js';

// 音色→色。スペクトル重心(明るい音ほど高い)を対数スケールで色相に写す。

/**
 * centroid[Hz] と rms から HSL を決める。
 * 低い音=深い藍(hue 250°)、高い音=金色(hue 40°)。
 */
export function colorFor(centroid, rmsVal, { fLo = 150, fHi = 4000 } = {}) {
  const c = clamp(centroid, fLo, fHi);
  const t = Math.log(c / fLo) / Math.log(fHi / fLo);
  const h = 250 - t * 210;
  const l = clamp(48 + rmsVal * 120, 48, 78);
  return { h: Math.round(h), s: 85, l: Math.round(l) };
}

export function hsl({ h, s, l }, alpha = 1) {
  return alpha >= 1 ? `hsl(${h} ${s}% ${l}%)` : `hsl(${h} ${s}% ${l}% / ${alpha})`;
}
