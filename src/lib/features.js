// 波形・スペクトルから特徴量を取り出す純粋関数群。

/** 実効値(音量) */
export function rms(waveform) {
  let sum = 0;
  for (let i = 0; i < waveform.length; i++) sum += waveform[i] * waveform[i];
  return Math.sqrt(sum / waveform.length);
}

/** スペクトル重心[Hz]。無音なら0 */
export function spectralCentroid(spectrum, sampleRate) {
  const fftSize = spectrum.length * 2;
  let num = 0;
  let den = 0;
  for (let k = 1; k < spectrum.length; k++) {
    const f = (k * sampleRate) / fftSize;
    num += f * spectrum[k];
    den += spectrum[k];
  }
  return den > 0 ? num / den : 0;
}

/**
 * スペクトルの極大をピークとして拾い、放物線補間で周波数を精密化する。
 * 大きい順に maxPeaks 個返す: [{freq, mag}]
 */
export function findPeaks(spectrum, sampleRate, { maxPeaks = 5, minRatio = 0.05 } = {}) {
  const fftSize = spectrum.length * 2;
  let maxMag = 0;
  for (let k = 0; k < spectrum.length; k++) if (spectrum[k] > maxMag) maxMag = spectrum[k];
  if (maxMag <= 0) return [];
  const threshold = maxMag * minRatio;
  const peaks = [];
  for (let k = 2; k < spectrum.length - 1; k++) {
    const m = spectrum[k];
    if (m < threshold) continue;
    if (m <= spectrum[k - 1] || m < spectrum[k + 1]) continue;
    const alpha = spectrum[k - 1];
    const gamma = spectrum[k + 1];
    const denom = alpha - 2 * m + gamma;
    const delta = denom !== 0 ? (0.5 * (alpha - gamma)) / denom : 0;
    peaks.push({ freq: ((k + delta) * sampleRate) / fftSize, mag: m });
  }
  peaks.sort((a, b) => b.mag - a.mag);
  return peaks.slice(0, maxPeaks);
}

/**
 * 正規化自己相関による基本周波数推定。
 * 返り値 {freq, clarity}。clarity∈[0,1] は周期性の強さ。無音・非周期は freq=0。
 */
export function estimatePitch(waveform, sampleRate, { fMin = 60, fMax = 1200, minClarity = 0.5 } = {}) {
  const n = waveform.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += waveform[i];
  mean /= n;
  const x = new Float64Array(n);
  let energy = 0;
  for (let i = 0; i < n; i++) {
    x[i] = waveform[i] - mean;
    energy += x[i] * x[i];
  }
  if (energy < 1e-9) return { freq: 0, clarity: 0 };

  const minLag = Math.max(2, Math.floor(sampleRate / fMax));
  const maxLag = Math.min(Math.floor(sampleRate / fMin), n - 2);
  if (minLag >= maxLag) return { freq: 0, clarity: 0 };

  const corr = new Float64Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let num = 0;
    let e1 = 0;
    let e2 = 0;
    for (let i = 0; i + lag < n; i++) {
      num += x[i] * x[i + lag];
      e1 += x[i] * x[i];
      e2 += x[i + lag] * x[i + lag];
    }
    corr[lag] = e1 > 0 && e2 > 0 ? num / Math.sqrt(e1 * e2) : 0;
  }

  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) if (corr[lag] > best) best = corr[lag];
  if (best < minClarity) return { freq: 0, clarity: best };

  // オクターブ下がり誤りを避けるため「最大値の95%を超える最初の極大」を採用
  const accept = best * 0.95;
  let chosen = -1;
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (corr[lag] >= accept && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
      chosen = lag;
      break;
    }
  }
  if (chosen < 0) return { freq: 0, clarity: best };

  // 放物線補間でラグを精密化
  const alpha = corr[chosen - 1];
  const beta = corr[chosen];
  const gamma = corr[chosen + 1];
  const denom = alpha - 2 * beta + gamma;
  const delta = denom !== 0 ? (0.5 * (alpha - gamma)) / denom : 0;
  const lag = chosen + delta;
  return { freq: sampleRate / lag, clarity: beta };
}

/**
 * 単一周波数のDFT(Goertzel相当)で位相を測る。
 * x[i]=sin(ωi+φ) に対して φ を返す。
 */
export function phaseAt(waveform, freq, sampleRate) {
  const w = (2 * Math.PI * freq) / sampleRate;
  let c = 0;
  let s = 0;
  for (let i = 0; i < waveform.length; i++) {
    c += waveform[i] * Math.cos(w * i);
    s += waveform[i] * Math.sin(w * i);
  }
  return Math.atan2(c, s);
}

/**
 * 基本周波数 f0 の整数倍近傍のピーク振幅を拾い、倍音列を返す。
 * 返り値: 長さ maxOrder の配列(最大値で正規化)。amps[0]=基音。
 */
export function harmonicAmps(spectrum, sampleRate, f0, { maxOrder = 6, tolerance = 0.06 } = {}) {
  const amps = new Array(maxOrder).fill(0);
  if (f0 <= 0) return amps;
  const fftSize = spectrum.length * 2;
  const nyquist = sampleRate / 2;
  for (let order = 1; order <= maxOrder; order++) {
    const target = f0 * order;
    if (target >= nyquist) break;
    const kLo = Math.max(1, Math.floor(((target * (1 - tolerance)) / sampleRate) * fftSize));
    const kHi = Math.min(spectrum.length - 1, Math.ceil(((target * (1 + tolerance)) / sampleRate) * fftSize));
    let peak = 0;
    for (let k = kLo; k <= kHi; k++) if (spectrum[k] > peak) peak = spectrum[k];
    amps[order - 1] = peak;
  }
  const maxAmp = Math.max(...amps);
  if (maxAmp > 0) for (let i = 0; i < amps.length; i++) amps[i] /= maxAmp;
  return amps;
}
