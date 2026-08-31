// クラドニ図形: 正方形板の定在波 u(x,y) = cos(nπx)cos(mπy) − cos(mπx)cos(nπy)
// 粒子は振動の弱い場所(節線 u=0)に向かって流れ、砂絵のような模様を作る。
// 座標系は x,y ∈ [-1, 1]。

import { clamp } from '../smooth.js';

/** 見た目がはっきり異なるモード次数 (m,n) の一覧(低い音→前、 高い音→後) */
export const MODES = [
  [2, 1], [3, 1], [3, 2], [4, 1], [4, 3], [5, 2],
  [5, 4], [6, 1], [6, 5], [7, 2], [7, 4], [8, 3],
];

/** 定在波の変位 */
export function chladniValue(x, y, m, n) {
  return (
    Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) -
    Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y)
  );
}

/**
 * 基本周波数→モード番号(MODESのインデックスに対応する連続値)。
 * 対数スケールで fMin..fMax を 0..MODES.length-1 に写す。
 */
export function pitchToModeIndex(freq, { fMin = 80, fMax = 1500 } = {}) {
  if (freq <= 0) return 0;
  const f = clamp(freq, fMin, fMax);
  const t = Math.log(f / fMin) / Math.log(fMax / fMin);
  return t * (MODES.length - 1);
}

/** 粒子を一様乱数で初期化。Float64Array [x0,y0,x1,y1,...] */
export function createParticles(count, rng) {
  const p = new Float64Array(count * 2);
  for (let i = 0; i < count * 2; i++) p[i] = rng() * 2 - 1;
  return p;
}

/**
 * 粒子を1ステップ進める(破壊的)。
 * u² の勾配を降りて節線へ + 音量に応じたランダム加振。
 * ∂u/∂x = −nπ sin(nπx)cos(mπy) + mπ sin(mπx)cos(nπy)
 * ∂u/∂y = −mπ cos(nπx)sin(mπy) + nπ cos(mπx)sin(nπy)
 */
export function stepParticles(particles, { m, n, drive = 0, rng, eta = 0.02, jitter = 0.05 }) {
  const pi = Math.PI;
  for (let i = 0; i < particles.length; i += 2) {
    const x = particles[i];
    const y = particles[i + 1];
    const u = chladniValue(x, y, m, n);
    const dudx = -n * pi * Math.sin(n * pi * x) * Math.cos(m * pi * y) + m * pi * Math.sin(m * pi * x) * Math.cos(n * pi * y);
    const dudy = -m * pi * Math.cos(n * pi * x) * Math.sin(m * pi * y) + n * pi * Math.cos(m * pi * x) * Math.sin(n * pi * y);
    // 加振は振動の強い場所ほど強い(節線上の砂は跳ねない)ので |u| でスケール
    const shake = jitter * drive * Math.min(1, Math.abs(u));
    let nx = x - eta * u * dudx + (rng() - 0.5) * shake;
    let ny = y - eta * u * dudy + (rng() - 0.5) * shake;
    // 板の外へは出ない(反射)
    if (nx > 1) nx = 2 - nx;
    else if (nx < -1) nx = -2 - nx;
    if (ny > 1) ny = 2 - ny;
    else if (ny < -1) ny = -2 - ny;
    particles[i] = clamp(nx, -1, 1);
    particles[i + 1] = clamp(ny, -1, 1);
  }
  return particles;
}

/** 粒子の平均|u|。節線への収束度合いの指標(テスト用) */
export function meanAbsDisplacement(particles, m, n) {
  let sum = 0;
  const count = particles.length / 2;
  for (let i = 0; i < particles.length; i += 2) {
    sum += Math.abs(chladniValue(particles[i], particles[i + 1], m, n));
  }
  return sum / count;
}
