// リサージュ曲線: x = sin(a·t + δ), y = sin(b·t)
// a:b はスペクトル上位2ピークの周波数比を小さな整数比に丸めて決める。

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

/**
 * 周波数比 fHigh/fLow ≥ 1 を最も近い既約整数比 {a, b} (a≥b) にする。
 * 分母分子とも maxN 以下で誤差最小のものを選ぶ。
 */
export function ratioFromFreqs(f1, f2, { maxN = 9 } = {}) {
  if (f1 <= 0 || f2 <= 0) return { a: 1, b: 1 };
  const r = Math.max(f1, f2) / Math.min(f1, f2);
  let best = { a: 1, b: 1 };
  let bestErr = Infinity;
  for (let b = 1; b <= maxN; b++) {
    for (let a = b; a <= maxN; a++) {
      if (gcd(a, b) !== 1) continue;
      const err = Math.abs(a / b - r);
      if (err < bestErr) {
        bestErr = err;
        best = { a, b };
      }
    }
  }
  return best;
}

/**
 * 曲線の点列を返す: [[x,y], ...]。a,bが整数なので t∈[0,2π] で閉じる。
 */
export function lissajousPoints({ a, b, delta = 0, steps = 720 }) {
  const pts = new Array(steps + 1);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    pts[i] = [Math.sin(a * t + delta), Math.sin(b * t)];
  }
  return pts;
}
