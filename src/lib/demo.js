// デモ音: マイクが使えない時のための合成信号(歌声風)。
// フレーム間で位相を引き継ぐので、続けて呼んでもクリックノイズが出ない。

export function createDemoState() {
  return { phase: 0, t: 0 };
}

/** 現在時刻 t[秒] の基本周波数。半オクターブ幅でゆっくり漂う+ビブラート */
export function demoF0(t) {
  const drift = Math.pow(2, 0.45 * Math.sin(2 * Math.PI * 0.055 * t));
  const vibrato = 1 + 0.008 * Math.sin(2 * Math.PI * 5.3 * t);
  return 220 * drift * vibrato;
}

/** 現在時刻 t[秒] の倍音振幅(1..6次) */
export function demoHarmonics(t) {
  return [
    1,
    0.55 + 0.4 * Math.sin(2 * Math.PI * 0.07 * t),
    0.35,
    0.22 + 0.18 * Math.sin(2 * Math.PI * 0.05 * t + 1.3),
    0.14,
    0.08,
  ];
}

/**
 * 次のフレームの波形を生成して返す(stateを進める)。
 */
export function demoWaveform(state, { length = 2048, sampleRate = 44100 } = {}) {
  const out = new Float32Array(length);
  const dt = 1 / sampleRate;
  for (let i = 0; i < length; i++) {
    const t = state.t + i * dt;
    state.phase += 2 * Math.PI * demoF0(t) * dt;
    const h = demoHarmonics(t);
    let v = 0;
    for (let k = 0; k < h.length; k++) {
      v += h[k] * Math.sin((k + 1) * state.phase + k * k * 0.4);
    }
    const env = 0.22 * (1 + 0.25 * Math.sin(2 * Math.PI * 0.09 * t));
    out[i] = v * env;
  }
  state.t += length * dt;
  state.phase %= 2 * Math.PI * 1e6;
  return out;
}
