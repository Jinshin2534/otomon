// 実数入力の radix-2 FFT。マイクにもデモ音にも同じ解析を通すため自前で持つ。

/** 長さが2の冪かどうか */
export function isPow2(n) {
  return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
}

/**
 * 実数配列の振幅スペクトルを返す(長さ n/2、bin 0 = DC)。
 * ハン窓を掛けてから変換する。
 */
export function magnitudeSpectrum(input) {
  const n = input.length;
  if (!isPow2(n)) throw new Error(`FFT length must be a power of 2, got ${n}`);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / n));
    re[i] = input[i] * w;
  }
  fftInPlace(re, im);
  const half = n / 2;
  const mags = new Float64Array(half);
  // ハン窓のコヒーレントゲイン0.5を補正し、正弦波振幅1→ピーク値≈1になるよう正規化
  const scale = 4 / n;
  mags[0] = (Math.hypot(re[0], im[0]) * scale) / 2;
  for (let k = 1; k < half; k++) {
    mags[k] = Math.hypot(re[k], im[k]) * scale;
  }
  return mags;
}

function fftInPlace(re, im) {
  const n = re.length;
  // ビット反転並べ替え
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const aRe = re[i + k];
        const aIm = im[i + k];
        const bRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const bIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = aRe + bRe;
        im[i + k] = aIm + bIm;
        re[i + k + len / 2] = aRe - bRe;
        im[i + k + len / 2] = aIm - bIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
}
