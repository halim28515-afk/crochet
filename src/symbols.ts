import { stitchColors } from "./stitchColors.ts";
import type { CrochetRule } from "./engine";

// Each mesh owns its outgoing post. Only the starting mesh draws the leading boundary.
export function meshSymbol(
  ctx: CanvasRenderingContext2D,
  b: CrochetRule,
  filled: boolean,
  reverse: boolean,
  first: boolean,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const sign = reverse ? -1 : 1,
    begin = reverse ? x + w : x,
    span = w * sign;
  ctx.strokeStyle = stitchColors.ch;
  ctx.lineWidth = Math.max(
    0.85,
    Math.min((w / (Math.max(b.solid, b.chains) + 1)) * 0.13, h * 0.055),
  );
  ctx.beginPath();
  function line(x1: number, y1: number, x2: number, y2: number) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  function chain(cx: number, cy: number, rx: number, ry: number) {
    ctx.moveTo(cx + rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  function post(cx: number) {
    const d = (w / (b.solid + 1)) * 0.33;
    line(cx, y + h * 0.05, cx, y + h * 0.95);
    if (b.post === "sc") {
      line(cx - d, y + h * 0.5, cx + d, y + h * 0.5);
      return;
    }
    line(cx - d, y + h * 0.06, cx + d, y + h * 0.06);
    const bars = b.post === "tr" ? 2 : b.post === "dc" ? 1 : 0;
    for (let i = 0; i < bars; i++) {
      const a = y + h * (0.41 + 0.18 * i);
      line(cx - d, a + h * 0.06, cx + d, a - h * 0.06);
    }
  }
  if (first) {
    for (let j = 0; j < b.rise; j++)
      chain(
        begin + (b.counts ? 0 : -sign * w * 0.22),
        y + ((j + 0.5) * h) / b.rise,
        w * 0.05,
        (h * 0.41) / b.rise,
      );
  }
  if (!filled) {
    for (let j = 0; j < b.chains; j++)
      chain(
        begin + (span * (j + 0.5)) / b.chains,
        y + h * 0.12,
        (w * 0.34) / b.chains,
        h * 0.075,
      );
  }
  if (first || !filled) ctx.stroke();
  ctx.beginPath();
  ctx.strokeStyle = stitchColors[b.post] ?? stitchColors.dc;
  if (first && !b.counts) post(begin);
  if (filled)
    for (let j = 1; j <= b.solid; j++) post(begin + (span * j) / (b.solid + 1));
  post(begin + span);
  ctx.stroke();
}
