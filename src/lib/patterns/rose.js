// バラ曲線の花束: 倍音 i 次(実測振幅 hᵢ)ごとに古典的なバラ曲線
//   rᵢ(θ) = hᵢ·cos(iθ)
// を1枚ずつ重ねる。各倍音が自分の花を持ち、花の大きさ=その倍音の強さ。

/**
 * 倍音振幅列(amps[0]=基音、最大1に正規化済み想定)からレイヤー一覧を返す。
 * 返り値: {layers: [{order, weight, points}], dominantOrder}
 */
export function roseLayers(amps, { steps = 720, rotate = 0, minAmp = 0.03 } = {}) {
  const active = amps.some((a) => a > minAmp) ? amps : [1];
  const layers = [];
  let dominantOrder = 1;
  let hMax = -Infinity;
  for (let k = 0; k < active.length; k++) {
    const h = active[k];
    if (h > hMax) {
      hMax = h;
      dominantOrder = k + 1;
    }
    if (h < minAmp) continue;
    const order = k + 1;
    const points = new Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * 2 * Math.PI;
      const r = h * Math.cos(order * theta);
      points[i] = [r * Math.cos(theta + rotate), r * Math.sin(theta + rotate)];
    }
    layers.push({ order, weight: h, points });
  }
  return { layers, dominantOrder };
}

/** |r(θ)| の極大の個数(=花弁数の指標、テスト用)。 */
export function countPetals(amps, { steps = 2880 } = {}) {
  const r = (theta) => {
    let v = 0;
    for (let k = 0; k < amps.length; k++) v += amps[k] * Math.cos((k + 1) * theta);
    return Math.abs(v);
  };
  let count = 0;
  for (let i = 0; i < steps; i++) {
    const t0 = ((i - 1) / steps) * 2 * Math.PI;
    const t1 = (i / steps) * 2 * Math.PI;
    const t2 = ((i + 1) / steps) * 2 * Math.PI;
    const v = r(t1);
    if (v > 1e-6 && v > r(t0) && v >= r(t2)) count++;
  }
  return count;
}
