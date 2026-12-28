import { test } from "node:test";
import assert from "node:assert/strict";
import {
  row,
  rule,
  grid,
  start,
  advance,
  totals,
  foundation,
  reconcile,
} from "../src/engine.ts";
for (const [name, g] of Object.entries({
  singleOpen: [[0]],
  singleFilled: [[1]],
  empty: grid(10, 4),
  filled: grid(10, 4, () => 1),
  alternating: grid(7, 6, (x, y) => (x + y) % 2),
  asymmetric: [
    [1, 1, 0, 0],
    [1, 0, 1, 1],
    [0, 1, 0, 0],
  ],
  spaces: [
    [1, 1],
    [0, 0],
  ],
  different: [
    [0, 0, 1],
    [0, 1, 1],
  ],
})) {
  test(name, () => {
    let all = 0,
      made = 0;
    for (let r = 0; r <= g.length; r++) {
      let z = row(g, rule, r);
      all += z.commands.length;
      made += z.made;
      if (r) {
        assert.equal(z.made, 3 + 3 * g[0].length);
        const xs = z.commands
          .filter((c) => c.k === "dc" && c.at[0] % 3 === 0)
          .map((c) => c.x);
        assert.deepEqual(
          xs,
          g[0].map((_, x) => (r % 2 ? g[0].length - 1 - x : x)),
        );
        assert.deepEqual(
          z.commands.filter((c) => c.k === "sk").map((c) => c.x),
          xs.filter((x) => !g[g.length - r][x]),
        );
      }
      assert.deepEqual(
        z.groups.flatMap((q) =>
          Array(q.count)
            .fill(z.commands.slice(q.first, q.first + q.unit).map((c) => c.k))
            .flat(),
        ),
        z.commands.map((c) => c.k),
      );
    }
    assert.equal(totals(g, rule, start()).made, made);
    assert.equal(totals(g, rule, start()).all, all);
  });
}
test("foundation, first open and filled", () => {
  assert.equal(foundation(1, rule), 3);
  assert.equal(row([[0]], rule, 1).text, "ch3 - ch2 sk2 dc");
  assert.equal(row([[1]], rule, 1).text, "ch3 - dc*3");
  assert.equal(row([[1], [0]], rule, 2).commands[3].into, "sp");
  assert.equal(
    row([[1], [0]], { ...rule, space: false }, 2).commands[3].into,
    "ch",
  );
});
test("left-handed asymmetric traversal", () => {
  let g = [
      [1, 1, 0],
      [0, 1, 1],
    ],
    b = { ...rule, left: true };
  assert.equal(row(g, b, 1).commands[3].x, 0);
  assert.equal(row(g, b, 2).commands[3].x, 2);
  assert.equal(row(g, b, 2).arrow, "←");
});
test("turning chain not counted", () => {
  let b = { ...rule, counts: false, rise: 2 };
  assert.equal(foundation(1, b), 4);
  assert.equal(row([[1]], b, 1).made, 6);
});
test("abbreviations and prefix", () =>
  assert.equal(
    row([[1]], rule, 1, { abbr: { dc: "D" }, prefix: true }).text,
    "3ch - 3D",
  ));
test("advance each command and reach completion", () => {
  let g = [
      [1, 0],
      [1, 1],
    ],
    p = start(),
    a = totals(g, rule, p);
  for (let j = 0; j < a.made; j++) {
    p = advance(g, rule, p, "one");
    assert.equal(totals(g, rule, p).done >= j + 1, true);
  }
  assert.equal(totals(g, rule, p).percent, 100);
});
test("skip rows without completing them", () => {
  let p = advance([[1], [0]], rule, { ...start(), r: 2 }, "row");
  assert.equal(p.r, 0);
  assert.equal(p.done[1], undefined);
});
test("repeat then cell", () => {
  let g = [[0, 0, 0]],
    p = advance(g, rule, { ...start(), r: 1 }, "cell");
  assert.equal(p.i, 7);
  p = advance(g, rule, p, "repeat");
  assert.equal(p.i, 11);
});
test("keep matching commands on edit", () => {
  let g = [[1, 1]],
    p = advance(g, rule, { ...start(), r: 1 }, "row");
  const q = reconcile(g, [[0, 1]], rule, p);
  assert.equal(q.done[1].slice(0, 6), "111111");
  assert.ok(q.done[1].includes("0"));
});
import { correctedRows, compare } from "../src/revision.ts";
test("non-square gauge preserves physical ratio without compounding correction", () => {
  const a = { x: 0, y: 0, yarn: "", hook: "" },
    b = { ...a, x: 1, y: 0.7 };
  assert.equal(correctedRows(70, a, b), 100);
  assert.equal(correctedRows(100, b, b), 100);
  assert.equal(correctedRows(100, b, { ...a, x: 1, y: 1 }), 70);
});
test("detect changes to completed cells, retain unaffected commands", () => {
  const g = [
      [1, 1],
      [1, 1],
    ],
    p = advance(g, rule, { ...start(), r: 1 }, "row");
  const old = { g, b: rule, p } as any;
  const result = compare(old, {
    ...old,
    g: [
      [1, 1],
      [1, 0],
    ],
  });
  assert.equal(result.conflicts, 1);
  assert.equal(result.mask[1][1], 3);
  assert.deepEqual(result.rows, [1, 2]);
  assert.ok(result.retained > 0);
});
test("variable width consumes actual preceding row in both directions", () => {
  for (const left of [true, false])
    for (const space of [true, false])
      for (const chains of [1, 3]) {
        const b = { ...rule, inside: 4, chains, solid: 2, left, space },
          g = [
            [0, 1, 1],
            [1, 0, 0],
            [0, 1, 0],
          ];
        const p = start();
        let all = 0;
        for (let r = 0; r <= 3; r++) {
          const z = row(g, b, r);
          all += z.commands.length;
          if (!r) continue;
          let positions =
            r === 1
              ? 16
              : g[4 - r].reduce((n, x) => n + 1 + (x ? 2 : chains), 1);
          const used = new Set(z.commands.flatMap((c) => c.at));
          assert.deepEqual(
            [...used].sort((x, y) => x - y),
            Array.from({ length: positions }, (_, i) => i),
          );
          assert.ok(z.commands.every((c) => !c.at.includes(undefined)));
        }
        assert.equal(all, totals(g, b, p).all);
      }
});
