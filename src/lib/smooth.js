// パラメータが音の揺らぎで暴れないための平滑化。

/** 指数移動平均。prevがnullなら next をそのまま返す */
export function ema(prev, next, alpha) {
  if (prev == null || !Number.isFinite(prev)) return next;
  return prev + alpha * (next - prev);
}

/**
 * 連続値→整数のヒステリシス付き量子化。
 * 現在の整数から margin 以上はみ出すまで値を変えない。
 */
export function hysteresisInt(prevInt, value, { margin = 0.25 } = {}) {
  if (prevInt == null || !Number.isFinite(prevInt)) return Math.round(value);
  if (Math.abs(value - prevInt) <= 0.5 + margin) return prevInt;
  return Math.round(value);
}

/** min/max へのクランプ */
export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}
