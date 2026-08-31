// Canvas2D描画。libが返す点列・粒子配列を描くだけで、模様の中身は決めない。

const BG = '#0b0e14';

/** 完全クリア */
export function clearBackground(ctx, w, h) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);
}

/** 残像を残しつつ薄く塗る(クラドニの砂の軌跡用) */
export function fadeBackground(ctx, w, h, alpha = 0.1) {
  ctx.fillStyle = `rgba(11, 14, 20, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

/** [-1,1]²の正方形ビュー。中央寄せで一辺 = min(w,h)*0.86 */
export function makeView(w, h) {
  const half = (Math.min(w, h) * 0.86) / 2;
  return { cx: w / 2, cy: h / 2, half };
}

/** クラドニ板の枠 */
export function drawPlate(ctx, view) {
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(view.cx - view.half, view.cy - view.half, view.half * 2, view.half * 2);
}

/** 粒子([x0,y0,x1,y1,...] ∈ [-1,1])を点で描く */
export function drawParticles(ctx, view, particles, colorCss) {
  ctx.fillStyle = colorCss;
  const size = Math.max(1, view.half / 260);
  for (let i = 0; i < particles.length; i += 2) {
    const x = view.cx + particles[i] * view.half;
    const y = view.cy + particles[i + 1] * view.half;
    ctx.fillRect(x, y, size, size);
  }
}

/** 点列([[x,y],...] ∈ [-1,1])をグロー付き曲線で描く */
export function drawCurve(ctx, view, points, colorCss, { lineWidth = 1.6, glow = true, alpha = 1 } = {}) {
  if (points.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(view.cx + points[0][0] * view.half, view.cy + points[0][1] * view.half);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(view.cx + points[i][0] * view.half, view.cy + points[i][1] * view.half);
    }
    ctx.stroke();
  };
  if (glow) {
    ctx.strokeStyle = colorCss;
    ctx.lineWidth = lineWidth * 5;
    ctx.globalAlpha = alpha * 0.12;
    trace();
    ctx.globalAlpha = alpha;
  }
  ctx.strokeStyle = colorCss;
  ctx.lineWidth = lineWidth;
  trace();
  ctx.restore();
}
