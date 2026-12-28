import { stitchColors } from "./stitchColors";
import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSource from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?raw";
import { initialTracker, type Pattern } from "./pattern";
import { canvas } from "./source";

export type SheetSource = {
  pages: number;
  draw: (page: number) => Promise<HTMLCanvasElement>;
  close: () => void;
};
export async function openSheets(data: string): Promise<SheetSource> {
  return decodeSheets(await (await fetch(data)).blob());
}
async function decodeSheets(file: Blob): Promise<SheetSource> {
  if (file.type === "application/pdf") {
    if (!GlobalWorkerOptions.workerSrc)
      GlobalWorkerOptions.workerSrc = URL.createObjectURL(
        new Blob([workerSource], { type: "text/javascript" }),
      );
    const task = getDocument({
      data: await file.arrayBuffer(),
      useWasm: false,
      useSystemFonts: true,
    });
    try {
      const pdf = await task.promise;
      return {
        pages: pdf.numPages,
        close: () => {
          void task.destroy();
        },
        draw: async (n) => {
          const page = await pdf.getPage(n);
          const { width, height } = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(4, 3200 / Math.max(width, height)),
          });
          const el = canvas(
            Math.ceil(viewport.width),
            Math.ceil(viewport.height),
          );
          await page.render({ canvas: el, viewport }).promise;
          page.cleanup();
          return el;
        },
      };
    } catch (e) {
      await task.destroy();
      throw e;
    }
  }
  const image = new Image(),
    url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  return {
    pages: 1,
    close: () => {
      image.removeAttribute("src");
    },
    draw: async () => {
      const scale = Math.min(
        1,
        3600 / Math.max(image.naturalWidth, image.naturalHeight),
      );
      const el = canvas(
        Math.max(1, Math.round(image.naturalWidth * scale)),
        Math.max(1, Math.round(image.naturalHeight * scale)),
      );
      const ctx = el.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, el.width, el.height);
      ctx.drawImage(image, 0, 0, el.width, el.height);
      return el;
    },
  };
}
export async function importPattern(input: File): Promise<Pattern> {
  const file =
    /\.pdf$/i.test(input.name) && input.type !== "application/pdf"
      ? input.slice(0, input.size, "application/pdf")
      : input;
  const source = await decodeSheets(file);
  try {
    const first = await source.draw(1);
    const scale = 420 / Math.max(first.width, first.height);
    const mini = canvas(
      Math.max(1, Math.round(first.width * scale)),
      Math.max(1, Math.round(first.height * scale)),
    );
    mini.getContext("2d")!.drawImage(first, 0, 0, mini.width, mini.height);
    first.width = 0;
    return {
      kind: "pattern",
      id: crypto.randomUUID?.() || Date.now() + "-" + Math.random(),
      name: input.name.replace(/\.[^.]+$/, "") || "기호 도안",
      file: await asDataURL(file),
      thumbnail: mini.toDataURL("image/jpeg", 0.85),
      pages: source.pages,
      created: Date.now(),
      updated: Date.now(),
      fav: false,
      zoom: 100,
      guide: "점",
      progress: initialTracker(),
    };
  } finally {
    source.close();
  }
}
export function asDataURL(file: Blob) {
  return new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(file);
  });
}
export async function restorePattern(value: Pattern) {
  const url = String(value.file);
  if (
    !/^data:(application\/pdf|image\/[\w+.-]+);base64,/.test(url) ||
    !value.thumbnail?.startsWith("data:image/jpeg;base64,") ||
    typeof value.name !== "string"
  )
    throw Error();
  const file = await (await fetch(url)).blob();
  const source = await decodeSheets(file);
  try {
    const t = value.progress;
    if (
      t.colors &&
      (!Array.isArray(t.colors) ||
        t.colors.some(
          (c) =>
            !Object.hasOwn(stitchColors, c.kind) ||
            !Number.isInteger(c.page) ||
            c.page < 1 ||
            c.page > source.pages ||
            ![c.x, c.y, c.radius].every(
              (n) => Number.isFinite(n) && n >= 0 && n <= 1,
            ),
        ))
    )
      throw Error();
    if (
      !Number.isInteger(t.page) ||
      t.page < 1 ||
      t.page > source.pages ||
      !Number.isInteger(t.row) ||
      t.row < 1 ||
      t.row > 9999
    )
      throw Error();
    for (const r of Object.values(t.rounds)) {
      if (
        !Number.isSafeInteger(r.count) ||
        r.count < 0 ||
        typeof r.note !== "string"
      )
        throw Error();
      if (
        r.pin &&
        (!Number.isInteger(r.pin.page) ||
          r.pin.page < 1 ||
          r.pin.page > source.pages ||
          ![r.pin.x, r.pin.y].every((x) => x >= 0 && x <= 1))
      )
        throw Error();
    }
    return {
      ...value,
      zoom: Math.min(500, Math.max(100, Number(value.zoom) || 100)),
      guide: (["점", "가로선", "세로선"].includes(value.guide)
        ? value.guide
        : "점") as Pattern["guide"],
      pages: source.pages,
    };
  } finally {
    source.close();
  }
}
