import { row, reconcile, totals, start, grid, type Gauge } from "./engine.ts";
import type { Version } from "./model.ts";

export function correctedRows(height: number, before: Gauge, after: Gauge) {
  const previous = before.x && before.y ? before.x / before.y : 1;
  return Math.max(
    1,
    Math.min(600, Math.round((height * after.x) / after.y / previous)),
  );
}

export function compare(old: Version, next: Version) {
  const { g, p, b } = old,
    ruleChange = b !== next.b;
  const height = Math.max(g.length, next.g.length),
    width = Math.max(g[0].length, next.g[0].length);
  let changes = 0,
    conflicts = 0;
  const rows = new Set<number>();
  // Compare from the foundation upward so that inserting a top row preserves lower coordinates.
  const mask = grid(width, height);
  for (let r = 1; r <= height; r++) {
    const bits = p.done[r],
      above = p.done[r + 1];
    const worked = new Set<number>();
    if (bits)
      for (const c of row(g, b, r, undefined, bits).commands)
        if (c.done) worked.add(c.x);
    if (above)
      for (const c of row(g, b, r + 1, undefined, above).commands)
        if (c.done && c.into) worked.add(c.x);
    for (let x = 0; x < width; x++) {
      const from = g[g.length - r]?.[x],
        to = next.g[next.g.length - r]?.[x];
      if (from === undefined && to === undefined) continue;
      if (from !== to || ruleChange) {
        changes++;
        rows.add(r);
        if (r < height) rows.add(r + 1);
        const conflict = worked.has(x);
        if (conflict) conflicts++;
        mask[height - r][x] = conflict ? 3 : 2;
      } else mask[height - r][x] = to;
    }
  }
  const keep =
    ruleChange || g[0].length !== next.g[0].length
      ? null
      : reconcile(g, next.g, b, p);
  const retained = totals(next.g, next.b, keep ?? start()).done;
  return { mask, changes, conflicts, rows: [...rows], keep, retained };
}
