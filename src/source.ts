import { grid, type Grid } from "./engine.ts";
export const rose =
  "M13 12Q17 4 25 5Q30 4 34 10Q30 8 26 9Q20 6 13 12 M9 14Q18 8 24 11Q16 13 20 19Q13 15 9 14 M22 18Q18 13 26 11Q34 9 36 13Q32 13 28 16Q26 12 23 14Q28 15 24 17Z M7 15Q19 18 24 24Q16 24 14 28Q8 25 7 15 M37 15Q42 19 33 29Q28 34 16 29Q18 26 28 25Q25 23 22 21Q32 14 37 15 M23 32Q21 39 25 46L27 45Q23 39 25 32 M21 38Q20 31 5 31Q10 41 18 39L11 34Z M26 35Q28 27 43 26Q39 36 29 36L37 30Z M6 7h2v2h2v2H8v2H6v-2H4V9h2Z M40 38h2v2h2v2h-2v2h-2v-2h-2v-2h2Z M40 7h2v2h-2Z M10 42h2v2h-2Z";
export const motifs: Record<string, string> = {
  장미: rose,
  하트: "M24 42L6 23C-4 6 17 0 24 15C32 0 52 6 42 23Z",
  별: "M24 2L30 17H46L33 28L38 44L24 34L10 44L15 28L2 17H18Z",
  꽃: "M24 14C38 -10 52 20 34 24C54 34 31 52 24 34C13 54 -4 32 14 24C-5 13 16 -6 24 14 M19 24a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
  나비: "M24 21Q-8 -14 9 24Q3 51 23 30L24 41L26 30Q47 52 39 24Q56 -14 24 21",
  리본: "M23 18Q-5 -6 7 31L19 26L8 40L17 43L24 26L31 43L40 40L29 26L41 31Q53 -6 25 18Z",
  고양이:
    "M12 18L11 4L19 10H29L37 4L36 18Q39 25 30 28Q40 42 30 44H10Q0 39 7 29Q6 40 15 39L18 28Q9 25 12 18 M16 17h4v3h-4Z M28 17h4v3h-4Z",
};
export const samples = [
  ...Object.keys(motifs),
  "체크",
  "기하학",
  "레이스",
  "테이블 매트",
  "커튼",
  "한글",
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
];
export const layer = {
  name: "장미",
  src: "",
  text: "",
  font: "Noto Sans KR Variable",
  fontData: "",
  weight: 700,
  spacing: 0,
  leading: 115,
  align: "center",
  curve: 0,
  x: 0,
  y: 0,
  scale: 100,
  angle: 0,
  flipX: false,
  flipY: false,
  crop: 0,
};
export type Source = typeof layer;
export const sample = (name: string) => ({
  ...layer,
  name,
  text: name === "한글" ? "한글" : /^[A-Z0-9]$/.test(name) ? name : "",
});
export const options = {
  mode: 0,
  threshold: 128,
  brightness: 0,
  contrast: 100,
  pad: 0,
  keep: true,
  remove: false,
  blur: 0,
  clean: false,
  bridge: false,
  bold: 0,
  thin: false,
  sym: false,
};
export const modes = [
  "기본 흑백",
  "실루엣",
  "윤곽선",
  "디테일 보존",
  "디더링",
  "흑백 반전",
  "텍스트 최적화",
];
const cache = new Map<string, HTMLImageElement>();
export async function prepare(s: Source) {
  if (s.fontData && !document.fonts.check('20px "' + s.font + '"'))
    await loadFont(s);
  if (!s.src || cache.has(s.src)) return;
  let img = new Image();
  img.src = s.src;
  await img.decode();
  cache.set(s.src, img);
}
export async function loadFont(s: Source) {
  let face = new FontFace(s.font, "url(" + s.fontData + ")");
  document.fonts.add(await face.load());
}
export function canvas(w: number, h: number) {
  let el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}
export function render(
  layers: Source[],
  w: number,
  h: number,
  o: typeof options,
  ratio = 1,
) {
  const z = Math.max(2, Math.min(16, Math.floor(1600 / Math.max(w, h)))),
    W = w * z,
    H = h * z;
  const raw = canvas(W, H),
    c = raw.getContext("2d")!;
  for (const s of layers) {
    c.save();
    c.translate(W * (0.5 + s.x / 100), H * (0.5 + s.y / 100));
    c.scale(1, 1 / ratio);
    c.rotate((s.angle * Math.PI) / 180);
    const img = cache.get(s.src),
      a = img?.naturalWidth || 48,
      b = img?.naturalHeight || 48;
    let sx = Math.max(z, W - 2 * z * o.pad) / a,
      sy = (Math.max(z, H - 2 * z * o.pad) * ratio) / b;
    if (o.keep) sx = sy = Math.min(sx, sy);
    c.scale(
      ((sx * s.scale) / 100) * (s.flipX ? -1 : 1),
      ((sy * s.scale) / 100) * (s.flipY ? -1 : 1),
    );
    c.translate(-a / 2, -b / 2);
    c.fillStyle = "#242924";
    if (img) {
      const t = s.crop / 100;
      c.drawImage(
        img,
        t * a,
        t * b,
        a * (1 - 2 * t),
        b * (1 - 2 * t),
        0,
        0,
        a,
        b,
      );
    } else if (s.text) {
      const lines = s.text.split("\n");
      c.font = s.weight + ' 34px "' + s.font + '",sans-serif';
      c.textBaseline = "middle";
      c.letterSpacing = s.spacing + "px";
      const factor =
        44 /
        Math.max(
          ...lines.map((l) => c.measureText(l).width),
          (lines.length * 34 * s.leading) / 100,
        );
      c.translate(24, 24);
      c.scale(factor, factor);
      lines.forEach((line, i) => {
        let width = c.measureText(line).width,
          x =
            s.align === "left"
              ? -22 / factor
              : s.align === "right"
                ? 22 / factor - width
                : -width / 2;
        for (const ch of line) {
          const size = c.measureText(ch).width;
          c.fillText(
            ch,
            x,
            ((i - (lines.length - 1) / 2) * 34 * s.leading) / 100 +
              s.curve * ((x + size / 2) / Math.max(width, 1)) ** 2,
          );
          x += size;
        }
      });
    } else if (motifs[s.name]) c.fill(new Path2D(motifs[s.name]), "evenodd");
    else if (s.name !== "빈 도안")
      for (let i = 0; i < 48; i++)
        for (let j = 0; j < 48; j++) {
          const edge = Math.min(i, j, 47 - i, 47 - j),
            d = Math.abs((i % 12) - 6) + Math.abs((j % 12) - 6);
          if (
            (
              {
                체크: ((i >> 2) + (j >> 2)) & 1,
                기하학: d === 5,
                레이스: edge < 7 && d < 6,
                "테이블 매트": edge === 2 || edge === 6 || d < 3,
                커튼: j > 39 || i % 8 === 0 || d < 2,
              } as Record<string, unknown>
            )[s.name]
          )
            c.fillRect(i, j, 1, 1);
        }
    c.restore();
  }
  const temp = canvas(W, H),
    ctx = temp.getContext("2d")!;
  ctx.filter =
    "brightness(" +
    (100 + o.brightness) +
    "%) contrast(" +
    o.contrast +
    "%) blur(" +
    (o.blur * z) / 3 +
    "px)";
  ctx.drawImage(raw, 0, 0);
  const data = ctx.getImageData(0, 0, W, H).data;
  const empty = grid(w, h);
  let vals = grid(w, h, (x, y) => {
    let sum = 0,
      min = 255,
      alpha = 0;
    for (let i = 0; i < z; i++)
      for (let j = 0; j < z; j++) {
        let p = 4 * ((y * z + i) * W + x * z + j),
          a = data[p + 3] / 255,
          v = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
        if (o.remove && v > 225) a = 0;
        alpha += a;
        v = 255 - (255 - v) * a;
        sum += v;
        min = Math.min(min, v);
      }
    empty[y][x] = +!alpha;
    return o.mode === 1
      ? 255 - (alpha / z / z) * 255
      : (sum / z / z) * (o.thin || o.mode === 6 ? 0.68 : 1) +
          min * (o.thin || o.mode === 6 ? 0.32 : 0);
  });
  let g = grid(w, h, (x, y) => {
    let v = vals[y][x],
      around = [
        vals[y][x - 1],
        vals[y][x + 1],
        vals[y - 1]?.[x],
        vals[y + 1]?.[x],
      ].map((a) => a ?? 255);
    if (empty[y][x]) return 0;
    if (o.mode === 2) return +(Math.max(...around) - v > o.threshold * 0.45);
    if (o.mode === 3) v += v - around.reduce((a, b) => a + b) / 4;
    if (o.mode === 4) v += ([0, 2, 3, 1][(x % 2) + 2 * (y % 2)] - 1.5) * 36;
    return +(o.mode === 5 ? v >= o.threshold : v < o.threshold);
  });
  if (o.clean || o.bridge || o.sym)
    g = grid(w, h, (x, y) => {
      let a = g[y][x - 1],
        b = g[y][x + 1],
        c = g[y - 1]?.[x],
        d = g[y + 1]?.[x];
      return o.sym && x >= w / 2
        ? g[y][w - x - 1]
        : o.bridge && ((a && b) || (c && d))
          ? 1
          : o.clean && !a && !b && !c && !d
            ? 0
            : g[y][x];
    });
  for (let i = 0; i < o.bold; i++)
    g = grid(
      w,
      h,
      (x, y) =>
        g[y][x] ||
        g[y][x - 1] ||
        g[y][x + 1] ||
        g[y - 1]?.[x] ||
        g[y + 1]?.[x] ||
        0,
    );
  function binary() {
    const img = ctx.getImageData(0, 0, W, H);
    for (let k = 0; k < data.length; k += 4) {
      const v = data[k] * 0.299 + data[k + 1] * 0.587 + data[k + 2] * 0.114;
      const ink =
        data[k + 3] > 0 &&
        !(o.remove && v > 225) &&
        (o.mode === 5 ? v >= o.threshold : v < o.threshold);
      img.data[k] = img.data[k + 1] = img.data[k + 2] = ink ? 0 : 255;
      img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return temp;
  }
  return { raw, g, binary };
}
export function thumb(g: Grid) {
  const c = canvas(g[0].length, g.length),
    ctx = c.getContext("2d")!;
  ctx.fillStyle = "#444c42";
  g.forEach((a, y) => a.forEach((v, x) => v && ctx.fillRect(x, y, 1, 1)));
  return c.toDataURL();
}
