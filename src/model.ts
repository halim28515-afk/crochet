import {
  rule,
  row,
  prefs,
  start,
  type Grid,
  type Progress,
  type Gauge,
} from "./engine";
import { options, sample, render, type Source } from "./source";
export type Version = {
  g: Grid;
  p: Progress;
  b: typeof rule;
  l: Source[];
  o: typeof options;
  gauge: Gauge;
};
export type History = {
  past: Version[];
  future: Version[];
  back: Progress[];
  forward: Progress[];
};
export function project(name = "장미") {
  let l = [sample(name)],
    g = render(l, 48, 48, options).g;
  return {
    id: crypto.randomUUID?.() || Date.now() + "-" + Math.random(),
    name: name === "장미" ? "장미 모티브" : name,
    created: Date.now(),
    updated: Date.now(),
    fav: false,
    g,
    l,
    o: options,
    gauge: { x: 0, y: 0, yarn: "", hook: "" },
    b: rule,
    s: prefs,
    p: start(),
    history: { past: [], future: [], back: [], forward: [] } as History,
    notes: {} as Record<number, string>,
    marks: [] as number[],
    seconds: 0,
    color: "#38463e",
  };
}
export type Project = ReturnType<typeof project>;

// Edit undo stacks live only for the current session.
export function snapshot(a: Project): Project {
  return {
    ...a,
    history: {
      past: [],
      future: [],
      back: a.history.back,
      forward: a.history.forward,
    },
  };
}

export function validate(item: Project) {
  const { g, b, l, p } = item;
  if (
    !Array.isArray(g) ||
    g.length < 1 ||
    g.length > 600 ||
    !g[0].length ||
    g[0].length > 600 ||
    g.some(
      (z) =>
        !Array.isArray(z) ||
        z.length !== g[0].length ||
        z.some((v) => v !== 0 && v !== 1),
    )
  )
    throw Error("grid");
  if (
    ![b.inside, b.chains, b.solid, b.rise].every(
      (n) => Number.isInteger(n) && n >= 1 && n <= 10,
    ) ||
    !["sc", "hdc", "dc", "tr"].includes(b.post)
  )
    throw Error("rule");
  if (
    !Array.isArray(l) ||
    !l.length ||
    !l.every(
      (v) =>
        typeof v.text === "string" &&
        typeof v.src === "string" &&
        (!v.src || v.src.startsWith("data:image/")) &&
        (!v.fontData || v.fontData.startsWith("data:")),
    )
  )
    throw Error("source");
  if (
    !item.history ||
    !Array.isArray(item.history.back) ||
    !Array.isArray(item.history.forward) ||
    !item.o ||
    !item.s?.abbr ||
    !item.gauge ||
    !item.notes ||
    !Array.isArray(item.marks)
  )
    throw Error("metadata");
  if (
    !Number.isInteger(p.r) ||
    p.r < 0 ||
    p.r > g.length ||
    !row(g, b, p.r).commands[p.i]
  )
    throw Error("cursor");
  for (const [r, bits] of Object.entries(p.done)) {
    if (
      !Number.isInteger(+r) ||
      +r < 0 ||
      +r > g.length ||
      !/^[01]*$/.test(bits) ||
      (bits && bits.length !== row(g, b, +r).commands.length)
    )
      throw Error("progress");
  }
}
