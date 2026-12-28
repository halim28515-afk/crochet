import { useState } from "react";
import { snapshot, type Project } from "./model";
import { row, totals, rtl } from "./engine";
import { canvas } from "./source";
export function Export({
  a,
  raw,
  size,
}: {
  a: Project;
  raw: HTMLCanvasElement;
  size: string;
}) {
  const { g, b, p, s } = a,
    w = g[0].length,
    h = g.length,
    t = totals(g, b, p);
  const labels = [
    "작품 제목",
    "원본 이미지",
    "모눈 도안",
    "모눈 범례",
    "기호 범례",
    "행·열 번호",
    "방향",
    "게이지",
    "완성 크기",
    "기초 사슬",
    "단별 설명서",
    "메모",
    "현재 위치",
    "완료 표시",
    "체크박스",
  ];
  const [flags, F] = useState(labels.map((_, j) => ![1, 12, 13].includes(j))),
    [paper, P] = useState("A4"),
    [wide, W] = useState(false),
    [margin, M] = useState(12),
    [mm, C] = useState(4),
    [font, T] = useState(10);
  function text() {
    let out = [
      flags[0] ? a.name : "",
      flags[3] ? "■ 채움　□ 빈 모눈" : "",
      flags[4]
        ? "○ ch 사슬뜨기　× sc 짧은뜨기　⊤ hdc 긴뜨기　Ŧ dc 한길긴뜨기　Ŧ̸ tr 두길긴뜨기"
        : "",
      flags[7]
        ? "게이지 " +
          (a.gauge.x ? a.gauge.x + " × " + a.gauge.y + " cm" : "미설정") +
          " " +
          a.gauge.yarn +
          " " +
          a.gauge.hook
        : "",
      flags[8] ? size : "",
      flags[9] ? "Foundation · " + row(g, b, 0, s).text : "",
      flags[12] ? "R" + p.r + " #" + (p.i + 1) : "",
      flags[13] ? t.percent + "%" : "",
    ];
    for (let n = 1; n <= h; n++) {
      const z = row(g, b, n, s);
      if (flags[10])
        out.push(
          (flags[14]
            ? flags[13] && p.done[n] && !p.done[n].includes("0")
              ? "☑ "
              : "□ "
            : "") +
            "R" +
            n +
            " " +
            (flags[6] ? z.arrow : "") +
            " · " +
            z.text +
            " (" +
            z.made +
            "코)",
        );
      if (flags[11] && a.notes[n]) out.push("R" + n + " " + a.notes[n]);
    }
    return out.filter(Boolean);
  }
  function svg(x = 0, y = 0, m = w, n = h, print = false) {
    const d = 20,
      dx = flags[5] || flags[6] ? 55 : 2,
      dy = flags[5] ? 26 : 2;
    let data =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      (m * d + 2 * dx) +
      '" height="' +
      (n * d + 2 * dy) +
      '" font-size="12" text-anchor="middle"><rect width="100%" height="100%" fill="white"/>';
    const current = row(g, b, p.r).commands[p.i];
    for (let j = 0; j < n; j++) {
      let r = h - y - j,
        Y = j * d + dy;
      if (flags[5])
        data += '<text x="22" y="' + (Y + 14) + '">' + r + "</text>";
      if (flags[6])
        data +=
          '<text x="' +
          (dx + m * d + 24) +
          '" y="' +
          (Y + 14) +
          '">' +
          (rtl(r, b) ? "←" : "→") +
          "</text>";
      for (let i = 0; i < m; i++) {
        let X = i * d + dx;
        if (!j && flags[5])
          data +=
            '<text x="' + (X + 10) + '" y="17">' + (x + i + 1) + "</text>";
        if (g[y + j][x + i])
          data +=
            '<rect x="' +
            X +
            '" y="' +
            Y +
            '" width="20" height="20" fill="' +
            (print
              ? "black"
              : /^#[0-9a-f]{6}$/i.test(a.color)
                ? a.color
                : "#333") +
            '" opacity="' +
            (flags[13] && p.done[r] && !p.done[r].includes("0") ? 0.5 : 1) +
            '"/>';
        if (flags[12] && r === p.r && current.x === x + i)
          data +=
            '<rect x="' +
            (X + 2) +
            '" y="' +
            (Y + 2) +
            '" width="16" height="16" stroke="#ee8022" stroke-width="4" fill="none"/>';
      }
    }
    for (let i = 0; i <= m; i++)
      data +=
        '<path stroke="' +
        ((i + x) % 5 ? "#aaa" : "#555") +
        '" d="M' +
        (dx + i * d) +
        " " +
        dy +
        "v" +
        n * d +
        '"/>';
    for (let j = 0; j <= n; j++)
      data +=
        '<path stroke="' +
        ((h - y - j) % 5 ? "#aaa" : "#555") +
        '" d="M' +
        dx +
        " " +
        (dy + j * d) +
        "h" +
        m * d +
        '"/>';
    return data + "</svg>";
  }
  function download(ext: string) {
    function save(data: Blob | string) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        typeof data === "string"
          ? new Blob([data], {
              type:
                ext === "SVG" ? "image/svg+xml" : "text/plain;charset=utf-8",
            })
          : data,
      );
      link.download = a.name + "." + ext.toLowerCase();
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    }
    if (ext === "JSON") save(JSON.stringify(snapshot(a)));
    if (ext === "CSV") save(g.map((v) => v.join(",")).join("\n"));
    if (ext === "TXT") save(text().join("\n"));
    if (ext === "SVG") save(svg());
    if (ext === "PNG") {
      let img = new Image();
      img.onload = () => {
        const scale = Math.min(2, 6000 / Math.max(img.width, img.height)),
          el = canvas(img.width * scale, img.height * scale);
        el.getContext("2d")!.drawImage(img, 0, 0, el.width, el.height);
        el.toBlob((blob) => blob && save(blob));
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg());
    }
  }
  async function print() {
    let pw = paper === "A4" ? 210 : 297,
      ph = paper === "A4" ? 297 : 420;
    if (wide) [pw, ph] = [ph, pw];
    const pages = document.createElement("div");
    pages.id = "pages";
    let css = document.createElement("style");
    css.textContent =
      "@page {size:" +
      paper +
      " " +
      (wide ? "landscape" : "portrait") +
      ";margin:" +
      margin +
      "mm} #pages{font-size:" +
      font +
      "pt}";
    pages.append(css);
    let cols = Math.max(2, Math.floor((pw - margin * 2) / mm) - 6),
      rows = Math.max(2, Math.floor((ph - margin * 2 - 30) / mm) - 3);
    if (flags[1]) {
      let img = new Image();
      img.src = raw.toDataURL();
      img.style.cssText =
        "max-width:95%;max-height:" +
        (ph - 2 * margin - 30) +
        "mm;break-after:page";
      pages.append(img);
      await img.decode();
    }
    let j = 0;
    if (flags[2])
      for (let y = 0; y < h; y += rows - 1) {
        for (let x = 0; x < w; x += cols - 1) {
          const sheet = document.createElement("div"),
            m = Math.min(w - x, cols),
            n = Math.min(h - y, rows);
          sheet.className = "sheet";
          sheet.innerHTML = svg(x, y, m, n, true);
          sheet.firstElementChild!.setAttribute(
            "style",
            "width:" +
              (m + (flags[5] || flags[6] ? 5.5 : 0.2)) * mm +
              "mm;height:auto",
          );
          sheet.prepend(
            document.createTextNode(
              (flags[0] ? a.name : "") +
                "　p." +
                ++j +
                "　X " +
                (x + 1) +
                "–" +
                (x + m) +
                "　R " +
                (h - y) +
                "–" +
                (h - y - n + 1) +
                "　중첩 1칸",
            ),
          );
          pages.append(sheet);
          if (x + m === w) break;
        }
        if (y + rows >= h) break;
      }
    for (const value of text()) {
      let line = document.createElement("p");
      line.textContent = value;
      pages.append(line);
    }
    document.body.append(pages);
    await document.fonts.ready;
    window.print();
    pages.remove();
  }
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <div className="actions">
        {["PNG", "SVG", "CSV", "JSON", "TXT"].map((x) => (
          <button key={x} className="outline" onClick={() => download(x)}>
            {x}
          </button>
        ))}
      </div>
      <p>PNG · SVG 도안 / CSV 모눈 / JSON 프로젝트 전체 / TXT 설명서</p>
      <h3>인쇄 · PDF로 저장</h3>
      <div className="grid grid-cols-2 gap-3">
        {labels.map((v, j) => (
          <label className="check" key={v}>
            <input
              type="checkbox"
              checked={flags[j]}
              onChange={() => F(flags.map((b, k) => (j === k ? !b : b)))}
            />
            {v}
          </label>
        ))}
      </div>
      <select value={paper} onChange={(e) => P(e.target.value)}>
        <option>A4</option>
        <option>A3</option>
      </select>
      <label className="check">
        <input type="checkbox" checked={wide} onChange={() => W(!wide)} />
        가로 방향
      </label>
      {[margin, mm, font].map((v, j) => (
        <label className="between" key={j}>
          {["여백 mm", "모눈 mm", "글자 pt"][j]}
          <input
            type="number"
            value={v}
            onChange={(e) =>
              [M, C, T][j](
                Math.max(
                  [0, 1, 6][j],
                  Math.min([30, 12, 24][j], +e.target.value),
                ),
              )
            }
          />
        </label>
      ))}
      <button
        className="primary full"
        disabled={!flags.some(Boolean)}
        onClick={print}
      >
        인쇄 / PDF 저장
      </button>
    </form>
  );
}
