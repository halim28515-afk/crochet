import { stitchColors } from "./stitchColors";
import { dictionary } from "./engine";
import { meshSymbol } from "./symbols";
import { useLayoutEffect, useRef, useState } from "react";
import {
  Pencil,
  Eraser,
  PaintBucket,
  Minus,
  Square,
  Circle,
  BoxSelect,
  Hand,
  MousePointer2,
  Contrast,
  Plus,
  Maximize,
  Grid3X3,
  Ellipsis,
  Move,
} from "lucide-react";
import { grid, rtl, row, type Grid } from "./engine";
import type { Project } from "./model";
export const tools = [
  "연필",
  "지우개",
  "채우기",
  "직선",
  "사각형",
  "원",
  "선택",
  "이동",
  "위치 확인",
  "반전",
  "영역 이동",
];
const icons = [
  Pencil,
  Eraser,
  PaintBucket,
  Minus,
  Square,
  Circle,
  BoxSelect,
  Hand,
  MousePointer2,
  Contrast,
  Move,
];
export type Point = [number, number];
export type Box = [number, number, number, number];
export function crop(g: Grid, [x, y, w, h]: Box) {
  return grid(w, h, (i, j) => g[y + j]?.[x + i] || 0);
}
export function paste(g: Grid, b: Grid, x: number, y: number) {
  return g.map((a, j) => a.map((v, i) => b[j - y]?.[i - x] ?? v));
}
export function Board({
  p,
  raw,
  edit,
  jump,
  focus,
  view,
  more,
  coord,
  sel,
  select,
  actual,
  span,
  zoom,
  setZoom,
  tool,
  setTool,
}: {
  p: Project;
  raw: HTMLCanvasElement;
  edit: (g: Grid) => void;
  jump: (r: number, x: number) => void;
  focus: boolean;
  view: string;
  more: () => void;
  coord: (a: Point) => void;
  sel: Box | null;
  select: (b: Box | null) => void;
  actual: boolean;
  span: number;
  zoom: number;
  setZoom: (v: number) => void;
  tool: number;
  setTool: (v: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [size, resize] = useState([0, 0]),
    [pan, move] = useState([0, 0]),
    [lines, toggle] = useState(true),
    [draft, draw] = useState<Grid | null>(null);
  const drag = useRef<{
      a: Point;
      last: Point;
      g: Grid;
      seen: Set<number>;
      pan: number[];
      client: number[];
      mode: number;
    } | null>(null),
    points = useRef(new Map<number, Point>()),
    pinch = useRef(0);
  const g = draft || p.g,
    w = g[0].length,
    h = g.length,
    [W, H] = size,
    { r, i, done } = p.p,
    cr = row(p.g, p.b, r),
    cmd = cr.commands[i],
    cx = Math.max(0, cmd?.x ?? 0),
    cy = h - r;
  const ratio = actual && p.gauge.x ? p.gauge.y / p.gauge.x : 1;
  let u =
    (Math.max(0.1, Math.min((W - 80) / w, (H - 60) / h / ratio)) * zoom) / 100;
  if (view === "기호 도안") u = Math.max(4, u);
  if (focus) u = Math.max(28, Math.min(56, W / w));
  const v = u * ratio,
    X = focus ? W / 2 - (cx + 0.5) * u : (W - w * u) / 2 + pan[0],
    Y = focus
      ? H / 2 - (Math.min(h - 1, cy) + 0.5) * v
      : (H - h * v) / 2 + pan[1];
  useLayoutEffect(() => {
    move([0, 0]);
  }, [view]);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([a]) =>
      resize([a.contentRect.width, a.contentRect.height]),
    );
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current!,
      c = el.getContext("2d")!,
      d = devicePixelRatio;
    el.width = W * d;
    el.height = H * d;
    c.scale(d, d);
    if (W < 1) return;
    c.fillStyle = "#fff";
    c.fillRect(X - 32, Y - 25, w * u + 64, h * v + 50);
    if (view === "원본" || view === "흑백") {
      c.drawImage(raw, X, Y, w * u, h * v);
      return;
    }
    c.font = "11px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (
      let y = Math.max(0, Math.floor(-Y / v));
      y < Math.min(h, (H - Y) / v);
      y++
    ) {
      const b = Y + y * v,
        n = h - y,
        dir = rtl(n, p.b),
        active = r === n,
        finished = done[n] && !done[n].includes("0");
      const cells = new Set<number>();
      if (done[n] && !finished) {
        const a = row(p.g, p.b, n, p.s, done[n]);
        for (const t of a.commands) if (!t.done) cells.add(t.x);
      }
      if (active) {
        c.fillStyle = "#fff1d9";
        c.fillRect(X - 29, b, w * u + 58, v);
      }
      for (
        let x = Math.max(0, Math.floor(-X / u));
        x < Math.min(w, (W - X) / u);
        x++
      ) {
        const a = X + x * u;
        c.globalAlpha = finished || (done[n] && !cells.has(x)) ? 0.38 : 1;
        if (view === "기호 도안")
          meshSymbol(
            c,
            p.b,
            !!g[y][x],
            dir,
            x === (dir ? w - 1 : 0),
            a,
            b,
            u,
            v,
          );
        else if (g[y][x]) {
          c.fillStyle = p.color;
          c.fillRect(a, b, u + 0.2, v + 0.2);
        }
        c.globalAlpha = 1;
      }
      if (lines) {
        c.fillStyle = active ? "#bb650e" : "#72776e";
        if (v > 13 || n % span === 0 || n === 1 || active) {
          c.fillText(String(n), X - 17, b + v / 2);
          c.fillText(dir ? "←" : "→", X + w * u + 16, b + v / 2);
        }
      }
    }
    if (lines) {
      function line(
        a: number,
        b: number,
        x: number,
        y: number,
        major: boolean,
      ) {
        c.strokeStyle = major ? "#93998da8" : "#b4b6af99";
        c.lineWidth = major ? 1 : 0.65;
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(x, y);
        c.stroke();
      }
      for (let x = 0; x <= w; x++) {
        let a = X + x * u;
        line(a, Y, a, Y + h * v, x % span === 0 || x === w);
        if (x < w && (u > 15 || (x + 1) % span === 0 || !x)) {
          c.fillStyle = "#72776e";
          c.fillText(String(x + 1), a + u / 2, Y - 13);
        }
      }
      for (let y = 0; y <= h; y++)
        line(X, Y + y * v, X + w * u, Y + y * v, (h - y) % span === 0 || !y);
    }
    if (r) {
      const q = cr.groups[cmd.group];
      c.fillStyle = "#eeb55538";
      c.fillRect(
        X + Math.min(q.x, q.last) * u,
        Y + cy * v,
        (1 + Math.abs(q.x - q.last)) * u,
        v,
      );
      c.strokeStyle = "#e68321";
      c.lineWidth = 2;
      c.strokeRect(X + cx * u, Y + cy * v, u, v);
      c.setLineDash([3, 2]);
      let nx = cx + (rtl(r, p.b) ? -1 : 1);
      if (nx >= 0 && nx < w) c.strokeRect(X + nx * u, Y + cy * v, u, v);
    }
    if (focus && r) {
      c.setLineDash([]);
      c.fillStyle = "#b56619";
      c.font = "bold 16px sans-serif";
      c.fillText("R" + r + " " + cr.arrow, W / 2, H / 2 + v);
    }
    if (sel) {
      let [x, y, a, b] = sel;
      c.setLineDash([5, 3]);
      c.strokeStyle = "#5289b0";
      c.fillStyle = "#80b4ee33";
      c.fillRect(X + x * u, Y + y * v, a * u, b * v);
      c.strokeRect(X + x * u, Y + y * v, a * u, b * v);
    }
  }, [p, size, pan, draft, lines, zoom, view, raw, sel, actual, span, focus]);
  function at(e: React.PointerEvent): Point {
    let z = ref.current!.getBoundingClientRect();
    return [
      Math.floor((e.clientX - z.left - X) / u),
      Math.floor((e.clientY - z.top - Y) / v),
    ];
  }
  function stroke(e: React.PointerEvent) {
    let [x, y] = at(e),
      d = drag.current;
    if (x >= 0 && y >= 0 && x < w && y < h) coord([x, y]);
    if (!d) return;
    if (d.mode === 7) {
      move([
        d.pan[0] + e.clientX - d.client[0],
        d.pan[1] + e.clientY - d.client[1],
      ]);
      return;
    }
    x = Math.max(0, Math.min(w - 1, x));
    y = Math.max(0, Math.min(h - 1, y));
    let [a, b] = d.a,
      l = Math.min(x, a),
      t = Math.min(y, b),
      dx = Math.abs(x - a),
      dy = Math.abs(y - b);
    if (d.mode === 6) {
      select([l, t, dx + 1, dy + 1]);
      return;
    }
    if (d.mode === 10 && sel) {
      let [i, j, m, n] = sel;
      d.g = paste(
        paste(p.g, grid(m, n), i, j),
        crop(p.g, sel),
        i + x - a,
        j + y - b,
      );
    }
    if ([3, 4, 5].includes(d.mode)) d.g = p.g.map((z) => z.slice());
    function set(i: number, j: number) {
      if (d!.mode === 9 && d!.seen.has(j * w + i)) return;
      d!.seen.add(j * w + i);
      d!.g[j][i] = d!.mode === 1 ? 0 : d!.mode === 9 ? 1 - p.g[j][i] : 1;
    }
    if (d.mode === 2) {
      const stack = [[x, y]];
      while (stack.length) {
        let [i, j] = stack.pop()!;
        if (d.g[j]?.[i] === 0) {
          set(i, j);
          stack.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
        }
      }
    } else if (d.mode === 4) {
      for (let i = l; i <= l + dx; i++) {
        set(i, b);
        set(i, y);
      }
      for (let j = t; j <= t + dy; j++) {
        set(a, j);
        set(x, j);
      }
    } else if (d.mode === 5) {
      for (let i = 0; i < Math.PI * 2; i += 0.5 / (dx + dy + 1))
        set(
          l + Math.round((dx * (1 + Math.cos(i))) / 2),
          t + Math.round((dy * (1 + Math.sin(i))) / 2),
        );
    } else if (d.mode !== 10) {
      let [i, j] = d.mode === 3 ? d.a : d.last,
        n = Math.max(1, Math.abs(i - x), Math.abs(j - y));
      for (let k = 0; k <= n; k++)
        set(
          Math.round(i + ((x - i) * k) / n),
          Math.round(j + ((y - j) * k) / n),
        );
    }
    d.last = [x, y];
    draw(d.g.slice());
  }
  const scale = (z: number) =>
    setZoom(Math.max(15, Math.min(3000, Math.round(z))));
  return (
    <div className="board">
      {view === "기호 도안" && (
        <div className="symbolLegend">
          {["ch", p.b.post].map((k) => (
            <span key={k} style={{ color: stitchColors[k] }}>
              ● {dictionary[k]} ({k})
            </span>
          ))}
        </div>
      )}
      {!focus && view === "모눈 도안" && (
        <div className="toolbar">
          {tools.slice(0, 9).map((name, i) => {
            const I = icons[i];
            return (
              <button
                key={i}
                title={name}
                className={tool === i ? "on" : ""}
                onClick={() => setTool(i)}
              >
                <I />
              </button>
            );
          })}
          <button title="추가 편집" onClick={more}>
            <Ellipsis />
          </button>
        </div>
      )}
      <canvas
        ref={ref}
        style={{
          cursor: tool === 7 || view !== "모눈 도안" ? "grab" : "crosshair",
        }}
        onWheel={(e) => scale(zoom * (e.deltaY > 0 ? 0.9 : 1.1))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          points.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (points.current.size > 1) {
            drag.current = null;
            draw(null);
            pinch.current = 0;
            return;
          }
          let a = at(e),
            [x, y] = a,
            mode = e.button === 2 ? 1 : tool;
          if (
            view === "모눈 도안" &&
            mode !== 7 &&
            (x < 0 || x >= w || y < 0 || y >= h)
          )
            return;
          if (focus || (mode === 8 && view === "모눈 도안")) {
            jump(h - y, x);
            return;
          }
          if (view !== "모눈 도안") mode = 7;
          drag.current = {
            a,
            last: a,
            g: p.g.map((z) => z.slice()),
            pan,
            client: [e.clientX, e.clientY],
            seen: new Set(),
            mode,
          };
          stroke(e);
        }}
        onPointerMove={(e) => {
          if (points.current.has(e.pointerId))
            points.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (points.current.size === 2) {
            let [a, b] = [...points.current.values()],
              d = Math.hypot(a[0] - b[0], a[1] - b[1]);
            if (pinch.current) scale((zoom * d) / pinch.current);
            pinch.current = d;
          } else stroke(e);
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerCancel={(e) => {
          drag.current = null;
          draw(null);
          points.current.delete(e.pointerId);
        }}
        onPointerUp={(e) => {
          points.current.delete(e.pointerId);
          let d = drag.current;
          drag.current = null;
          draw(null);
          if (
            d &&
            d.mode === 7 &&
            view === "기호 도안" &&
            Math.hypot(e.clientX - d.client[0], e.clientY - d.client[1]) < 4
          )
            jump(h - d.a[1], d.a[0]);
          if (d && ![6, 7].includes(d.mode)) edit(d.g);
        }}
      />
      {!focus && (
        <div className="zoom">
          <button onClick={() => scale(zoom / 1.2)}>
            <Minus />
          </button>
          {zoom}%
          <button onClick={() => scale(zoom * 1.2)}>
            <Plus />
          </button>
          <button
            title="화면에 맞추기"
            onClick={() => {
              setZoom(100);
              move([0, 0]);
            }}
          >
            <Maximize />
          </button>
          {!["흑백", "원본"].includes(view) && (
            <button
              className={lines ? "active" : ""}
              title="격자"
              onClick={() => toggle(!lines)}
            >
              <Grid3X3 />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
