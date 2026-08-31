// 配線: 音源(マイク/デモ/外部注入) → 特徴量 → パターン → 描画・数式表示

import { magnitudeSpectrum } from './lib/fft.js';
import { rms as rmsOf, spectralCentroid, findPeaks, estimatePitch, harmonicAmps, phaseAt } from './lib/features.js';
import { ema, hysteresisInt, clamp } from './lib/smooth.js';
import { colorFor, hsl } from './lib/palette.js';
import { mulberry32 } from './lib/rng.js';
import { MODES, pitchToModeIndex, createParticles, stepParticles } from './lib/patterns/chladni.js';
import { ratioFromFreqs, lissajousPoints } from './lib/patterns/lissajous.js';
import { roseLayers } from './lib/patterns/rose.js';
import { tauForPitch, phasePoints } from './lib/patterns/phase.js';
import { createDemoState, demoWaveform } from './lib/demo.js';
import { createMic } from './audio.js';
import { clearBackground, fadeBackground, makeView, drawPlate, drawParticles, drawCurve } from './render/draw.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const el = {
  overlay: document.getElementById('overlay'),
  hint: document.getElementById('hint'),
  formula: document.getElementById('formula'),
  readout: document.getElementById('readout'),
  meterFill: document.getElementById('meter-fill'),
  btnSource: document.getElementById('btn-source'),
  btnPause: document.getElementById('btn-pause'),
  btnSave: document.getElementById('btn-save'),
  modeButtons: [...document.querySelectorAll('#modes button')],
};

const rng = mulberry32(20260831);
const wrapPi = (a) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;

const state = {
  mode: 'chladni',
  source: null, // 'mic' | 'demo' | 'fed'
  paused: false,
  frame: 0,
  smooth: { f0: null, rms: null, centroid: null, harmonics: null },
  chladni: { particles: createParticles(6000, rng), idx: null },
  liss: { ratio: { a: 1, b: 1 }, candidate: null, count: 0, delta: 0, freqs: [0, 0] },
  rose: { rotate: 0, dominantOrder: 1 },
  phase: { tau: 128, points: [] },
  lastWaveform: null,
  lastSampleRate: 44100,
};

let mic = null;
let demoState = null;
let fedFrame = null;
let width = 0;
let height = 0;

// ---- サイズ ----
function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clearBackground(ctx, width, height);
}
window.addEventListener('resize', resize);
resize();

// ---- 1フレームの解析 ----
function processFrame(waveform, sampleRate) {
  const S = state.smooth;
  const spec = magnitudeSpectrum(waveform);
  const level = rmsOf(waveform);
  const pitch = estimatePitch(waveform, sampleRate);
  const centroid = spectralCentroid(spec, sampleRate);
  const peaks = findPeaks(spec, sampleRate, { maxPeaks: 4 });

  S.rms = ema(S.rms, level, 0.3);
  if (pitch.freq > 0) S.f0 = ema(S.f0, pitch.freq, 0.25);
  if (centroid > 0) S.centroid = ema(S.centroid, centroid, 0.2);

  const f0 = pitch.freq > 0 ? pitch.freq : (S.f0 ?? 0);
  const hs = harmonicAmps(spec, sampleRate, f0);
  if (!S.harmonics) S.harmonics = hs;
  else if (hs.some((h) => h > 0)) {
    for (let i = 0; i < hs.length; i++) S.harmonics[i] = ema(S.harmonics[i], hs[i], 0.25);
  }

  // クラドニ: ピッチ→次数(ヒステリシス)、音量→加振
  const C = state.chladni;
  C.idx = hysteresisInt(C.idx, pitchToModeIndex(S.f0 ?? 0), { margin: 0.3 });
  const [m, n] = MODES[clamp(C.idx, 0, MODES.length - 1)];
  const drive = clamp((S.rms ?? 0) * 12, 0.05, 2.5);
  for (let s = 0; s < 2; s++) stepParticles(C.particles, { m, n, drive, rng });

  // リサージュ: 上位2ピーク→整数比(連続5フレームで確定)+実測位相差
  const L = state.liss;
  if (peaks.length >= 2) {
    const fLow = Math.min(peaks[0].freq, peaks[1].freq);
    const fHigh = Math.max(peaks[0].freq, peaks[1].freq);
    const cand = ratioFromFreqs(fLow, fHigh);
    if (L.candidate && cand.a === L.candidate.a && cand.b === L.candidate.b) L.count++;
    else {
      L.candidate = cand;
      L.count = 1;
    }
    if (L.count >= 5) L.ratio = cand;
    const dTarget = phaseAt(waveform, fHigh, sampleRate) - phaseAt(waveform, fLow, sampleRate);
    L.delta += 0.15 * wrapPi(dTarget - L.delta);
    L.freqs = [fLow, fHigh];
  } else if (peaks.length === 1) {
    L.candidate = { a: 1, b: 1 };
    if (++L.count >= 5) L.ratio = { a: 1, b: 1 };
    L.freqs = [peaks[0].freq, peaks[0].freq];
  }

  // バラ曲線: ゆっくり回す(音量で少し加速)
  state.rose.rotate += 0.003 + (S.rms ?? 0) * 0.02;

  // 位相織り: τ=1/4周期
  state.phase.tau = tauForPitch(S.f0 ?? 0, sampleRate);
  state.phase.points = phasePoints(waveform, state.phase.tau, { stride: 1 });

  state.lastWaveform = waveform;
  state.lastSampleRate = sampleRate;
}

// ---- 描画 ----
function render() {
  const S = state.smooth;
  const view = makeView(width, height);
  const color = colorFor(S.centroid ?? 0, S.rms ?? 0);
  const css = hsl(color);

  if (state.mode === 'chladni') {
    fadeBackground(ctx, width, height, 0.16);
    drawPlate(ctx, view);
    drawParticles(ctx, view, state.chladni.particles, hsl(color, 0.85));
  } else if (state.mode === 'lissajous') {
    clearBackground(ctx, width, height);
    const { a, b } = state.liss.ratio;
    const pts = lissajousPoints({ a, b, delta: state.liss.delta, steps: 1000 });
    drawCurve(ctx, view, pts, css, { lineWidth: 1.8 });
  } else if (state.mode === 'rose') {
    clearBackground(ctx, width, height);
    const { layers, dominantOrder } = roseLayers(S.harmonics ?? [1], { rotate: state.rose.rotate });
    state.rose.dominantOrder = dominantOrder;
    for (const layer of layers) {
      drawCurve(ctx, view, layer.points, css, {
        lineWidth: 1 + layer.weight * 1.2,
        alpha: 0.3 + layer.weight * 0.7,
      });
    }
  } else if (state.mode === 'phase') {
    fadeBackground(ctx, width, height, 0.22);
    drawCurve(ctx, view, state.phase.points, hsl(color, 0.8), { lineWidth: 1.1, glow: false });
  }
}

// ---- 数式・数値の正直な表示 ----
const fmt = (v, d = 0) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d));

function updateReadout() {
  const S = state.smooth;
  const [m, n] = MODES[clamp(state.chladni.idx ?? 0, 0, MODES.length - 1)];
  if (state.mode === 'chladni') {
    el.formula.textContent = `u(x,y) = cos ${n}πx·cos ${m}πy − cos ${m}πx·cos ${n}πy`;
    el.readout.textContent = `f₀=${fmt(S.f0)}Hz → (m,n)=(${m},${n})  音量→加振`;
  } else if (state.mode === 'lissajous') {
    const { a, b } = state.liss.ratio;
    const [f1, f2] = state.liss.freqs;
    el.formula.textContent = `x = sin(${a}t + δ),  y = sin(${b}t)`;
    el.readout.textContent = `ピーク ${fmt(f1)}Hz : ${fmt(f2)}Hz ≈ ${a}:${b}  δ=${fmt(state.liss.delta, 2)}rad(実測)`;
  } else if (state.mode === 'rose') {
    const hs = (S.harmonics ?? []).map((h) => h.toFixed(2)).join(', ');
    el.formula.textContent = 'rᵢ(θ) = hᵢ·cos(iθ)   (倍音ごとに1枚、hᵢ = 実測振幅)';
    el.readout.textContent = `h=[${hs}]  主倍音 ${state.rose.dominantOrder}次`;
  } else if (state.mode === 'phase') {
    el.formula.textContent = '(x(t), x(t−τ))   時間遅れ埋め込み';
    el.readout.textContent = `τ=${state.phase.tau}サンプル (≈1/4周期, f₀=${fmt(S.f0)}Hz)`;
  }
  el.meterFill.style.width = `${clamp((S.rms ?? 0) * 350, 0, 100)}%`;
  const quiet = state.source === 'mic' && (S.rms ?? 0) < 0.004;
  el.hint.hidden = !quiet;
}

// ---- メインループ ----
function tick(force = false) {
  if (state.paused && !force) return;
  let waveform = null;
  let sampleRate = state.lastSampleRate;
  if (state.source === 'mic' && mic) {
    waveform = mic.getWaveform();
    sampleRate = mic.sampleRate;
  } else if (state.source === 'demo' && demoState) {
    waveform = demoWaveform(demoState, { length: 2048, sampleRate: 44100 });
    sampleRate = 44100;
  } else if (state.source === 'fed' && fedFrame) {
    waveform = fedFrame.waveform;
    sampleRate = fedFrame.sampleRate;
  }
  if (!waveform) return;
  processFrame(waveform, sampleRate);
  render();
  if (state.frame % 5 === 0) updateReadout();
  state.frame++;
}

function loop() {
  tick();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---- UI ----
function setMode(mode) {
  state.mode = mode;
  el.modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  clearBackground(ctx, width, height);
  updateReadout();
}
el.modeButtons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

async function startMic() {
  try {
    mic = await createMic();
    state.source = 'mic';
    el.overlay.hidden = true;
    el.btnSource.hidden = false;
    el.btnSource.textContent = '🎤';
  } catch (err) {
    const note = document.querySelector('.note');
    note.textContent = `マイクが使えませんでした(${err.name})。デモ音でお試しください。`;
  }
}

function startDemo() {
  if (mic) {
    mic.stop();
    mic = null;
  }
  demoState = createDemoState();
  state.source = 'demo';
  el.overlay.hidden = true;
  el.btnSource.hidden = false;
  el.btnSource.textContent = '▶';
}

document.getElementById('btn-start-mic').addEventListener('click', startMic);
document.getElementById('btn-start-demo').addEventListener('click', startDemo);

el.btnSource.addEventListener('click', () => {
  if (state.source === 'demo') startMic();
  else startDemo();
});

el.btnPause.addEventListener('click', () => {
  state.paused = !state.paused;
  el.btnPause.textContent = state.paused ? '▶' : '⏸';
});

el.btnSave.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `otomon-${state.mode}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
});

// ---- ヘッドレス検証用API(マイク無しで駆動できる) ----
window.__app = {
  feedFrame({ waveform, sampleRate = 44100 }) {
    fedFrame = { waveform: Float64Array.from(waveform), sampleRate };
    state.source = 'fed';
    el.overlay.hidden = true;
  },
  step() {
    tick(true);
  },
  setMode,
  startDemo,
  getState() {
    const S = state.smooth;
    return {
      mode: state.mode,
      source: state.source,
      frame: state.frame,
      f0: S.f0,
      rms: S.rms,
      centroid: S.centroid,
      chladniMode: MODES[clamp(state.chladni.idx ?? 0, 0, MODES.length - 1)],
      ratio: { ...state.liss.ratio },
      delta: state.liss.delta,
      tau: state.phase.tau,
      phasePointCount: state.phase.points.length,
      harmonics: S.harmonics ? [...S.harmonics] : null,
    };
  },
};
