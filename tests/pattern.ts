import test from "node:test";
import assert from "node:assert/strict";
import { initialTracker, step, round, moveTo, mark } from "../src/pattern.ts";

test("기호 도안 단 이동은 페이지와 메모를 복원하고 완료 여부를 바꾸지 않는다", () => {
  const start = mark(
    { ...initialTracker(), page: 2 },
    { pin: { page: 2, x: 0.3, y: 0.4 }, note: "색 교체" },
  );
  const next = moveTo(step(start, "one"), 5);
  assert.equal(next.rounds[1].done, false);
  assert.equal(round(next).count, 0);
  const back = moveTo({ ...next, page: 3 }, 1);
  assert.equal(back.page, 2);
  assert.deepEqual(round(back), { ...round(start), count: 1 });
});
test("단 완료와 작품 완료, 재개", () => {
  const t = step(initialTracker(), "row");
  assert.equal(t.row, 2);
  assert.equal(t.rounds[1].done, true);
  const end = step(t, "finish");
  assert.equal(end.finished, true);
  assert.equal(step(end, "one"), end);
  assert.equal(step(end, "resume").finished, false);
});
