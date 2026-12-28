import { useState } from "react";
import { PDFDocument, PageSizes } from "pdf-lib";
import { Grid3X3, FileImage, FileText, Printer, BookOpen } from "lucide-react";
import type { Project } from "./model";
import { rtl } from "./engine";
import { canvas } from "./source";
import { meshSymbol } from "./symbols";

export function saveFile(name: string, data: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

type Tile = { x: number; y: number; w: number; h: number };
function tiles(width: number, height: number, symbols: boolean) {
  const cols = symbols ? 28 : 40,
    rows = symbols ? 39 : 56;
  const pages: Tile[] = [];
  for (let y = 0; y < height; y += rows - 1) {
    for (let x = 0; x < width; x += cols - 1) {
      pages.push({
        x,
        y,
        w: Math.min(cols, width - x),
        h: Math.min(rows, height - y),
      });
      if (x + cols >= width) break;
    }
    if (y + rows >= height) break;
  }
  return pages;
}

function draw(a: Project, symbols: boolean, tile: Tile, page = 0, count = 1) {
  const { x, y, w, h } = tile;
  const step = page
    ? symbols
      ? 60
      : 42
    : Math.min(60, Math.floor(3920 / Math.max(w, h)));
  const pad = page ? 82 : Math.max(32, step * 2);
  const top = page ? 158 : pad;
  const el = canvas(w * step + pad * 2, h * step + top + pad);
  const ctx = el.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, el.width, el.height);
  ctx.fillStyle = "#222";
  ctx.textBaseline = "middle";
  if (page) {
    ctx.font = '600 36px "Noto Sans KR Variable", sans-serif';
    ctx.fillText(a.name, pad, 38, el.width - 2 * pad);
    ctx.font = '26px "Noto Sans KR Variable", sans-serif';
    ctx.fillText(
      (symbols ? "기호 도안" : "모눈 도안") +
        "   ·   " +
        page +
        " / " +
        count +
        "   ·   X " +
        (x + 1) +
        "–" +
        (x + w) +
        "   ·   R " +
        (a.g.length - y) +
        "–" +
        (a.g.length - y - h + 1) +
        (count > 1 ? "   ·   중첩 1칸" : ""),
      pad,
      86,
      el.width - 2 * pad,
    );
  }
  ctx.textAlign = "center";
  ctx.font = Math.max(10, step * 0.5) + "px sans-serif";
  const color = page ? "#111" : a.color;
  const stride = step < 20 ? 5 : 1;
  for (let i = 0; i < w; i++)
    if (!i || (x + i + 1) % stride === 0)
      ctx.fillText(
        String(x + i + 1),
        pad + (i + 0.5) * step,
        top - step * 0.65,
      );
  for (let j = 0; j < h; j++) {
    const r = a.g.length - y - j,
      reverse = rtl(r, a.b),
      Y = top + j * step;
    ctx.fillStyle = "#222";
    if (!j || r % stride === 0) {
      ctx.fillText(String(r), pad / 2, Y + step / 2);
      ctx.fillText(reverse ? "←" : "→", el.width - pad / 2, Y + step / 2);
    }
    for (let i = 0; i < w; i++) {
      const X = pad + i * step,
        filled = !!a.g[y + j][x + i];
      if (symbols)
        meshSymbol(
          ctx,
          a.b,
          filled,
          reverse,
          x + i === (reverse ? a.g[0].length - 1 : 0),
          X,
          Y,
          step,
          step,
          color,
        );
      else if (filled) {
        ctx.fillStyle = color;
        ctx.fillRect(X, Y, step, step);
      }
    }
  }
  function line(X: number, Y: number, dx: number, dy: number, major: boolean) {
    ctx.beginPath();
    ctx.strokeStyle = symbols
      ? major
        ? "#c3c3c3"
        : "#ededed"
      : major
        ? "#888"
        : "#bbb";
    ctx.lineWidth = Math.max(0.5, step * (major ? 0.034 : 0.018));
    ctx.moveTo(X, Y);
    ctx.lineTo(X + dx, Y + dy);
    ctx.stroke();
  }
  for (let i = 0; i <= w; i++)
    line(pad + i * step, top, 0, h * step, (x + i) % 5 === 0);
  for (let j = 0; j <= h; j++)
    line(pad, top + j * step, w * step, 0, (a.g.length - y - j) % 5 === 0);
  return el;
}
function png(el: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    el.toBlob((v) => (v ? resolve(v) : reject(Error()))),
  );
}

export function Export({
  a,
  initialSymbols,
}: {
  a: Project;
  initialSymbols: boolean;
}) {
  const [symbols, choose] = useState(initialSymbols),
    [busy, status] = useState(""),
    [error, warn] = useState("");
  const w = a.g[0].length,
    h = a.g.length;
  const pages = tiles(w, h, symbols);
  async function output(kind: string) {
    warn("");
    status("준비 중…");
    const name = a.name + "_" + (symbols ? "기호도안" : "모눈도안");
    let container: HTMLDivElement | undefined;
    try {
      if (kind === "PNG") {
        const el = draw(a, symbols, { x: 0, y: 0, w, h });
        saveFile(name + ".png", await png(el));
        el.width = 0;
        return;
      }
      await document.fonts.ready;
      const pdf = await PDFDocument.create();
      pdf.setTitle(name);
      const [pw, ph] = PageSizes.A4;
      if (kind === "인쇄") {
        container = document.createElement("div");
        container.id = "pages";
        const css = document.createElement("style");
        css.textContent = "@page{size:A4 portrait;margin:12mm}";
        container.append(css);
      }
      for (let j = 0; j < pages.length; j++) {
        status(j + 1 + " / " + pages.length + " 페이지");
        const el = draw(a, symbols, pages[j], j + 1, pages.length);
        const scale = Math.min((pw - 70) / 1844, (ph - 70) / 2600);
        if (container) {
          const sheet = document.createElement("div");
          sheet.className = "sheet";
          const img = new Image();
          img.style.cssText =
            "display:block;width:" + el.width * scale + "pt;height:auto";
          img.src = el.toDataURL("image/png");
          sheet.append(img);
          container.append(sheet);
          await img.decode();
        } else {
          const image = await pdf.embedPng(await (await png(el)).arrayBuffer());
          const width = el.width * scale,
            height = el.height * scale;
          pdf
            .addPage(PageSizes.A4)
            .drawImage(image, {
              x: (pw - width) / 2,
              y: ph - 35 - height,
              width,
              height,
            });
          await pdf.flush();
        }
        el.width = 0;
      }
      if (container) {
        document.body.append(container);
        window.print();
      } else
        saveFile(
          name + ".pdf",
          new Blob([new Uint8Array(await pdf.save())], {
            type: "application/pdf",
          }),
        );
    } catch {
      warn("출력하지 못했습니다. 도안 크기와 기기 저장 공간을 확인해 주세요.");
    } finally {
      container?.remove();
      status("");
    }
  }
  return (
    <div className="exportPanel">
      <div className="tabs">
        {[false, true].map((v) => (
          <button
            key={String(v)}
            aria-pressed={symbols === v}
            className={symbols === v ? "active" : ""}
            disabled={!!busy}
            onClick={() => choose(v)}
          >
            {v ? <BookOpen /> : <Grid3X3 />}
            {v ? "기호 도안" : "모눈 도안"}
          </button>
        ))}
      </div>
      <div className="exportFiles">
        <button
          disabled={!!busy}
          className="primary"
          onClick={() => output("PNG")}
        >
          <FileImage />
          PNG
        </button>
        <button
          disabled={!!busy}
          className="primary"
          onClick={() => output("PDF")}
        >
          <FileText />
          PDF
        </button>
      </div>
      <button
        className="outline full"
        disabled={!!busy}
        onClick={() => output("인쇄")}
      >
        <Printer />
        인쇄
      </button>
      <p role="status">
        {error || busy || "PDF · 인쇄　A4 " + pages.length + "페이지"}
      </p>
    </div>
  );
}
