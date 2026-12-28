import test from "node:test";
import assert from "node:assert/strict";
import { meshSymbol } from "../src/symbols.ts";
import { rule } from "../src/engine.ts";
import { stitchColors } from "../src/stitchColors.ts";

test("기호 도안은 사슬과 기둥을 코 종류별로 분리해 그린다", () => {
  const palette = Object.values(stitchColors);
  assert.equal(new Set(palette).size, palette.length);
  for (const post of ["sc", "hdc", "dc", "tr"]) {
    const strokes: string[] = [];
    const ctx = {
      strokeStyle: "",
      beginPath() {},
      moveTo() {},
      lineTo() {},
      ellipse() {},
      stroke() {
        strokes.push(this.strokeStyle);
      },
    };
    for (const [filled, first] of [
      [false, true],
      [true, false],
      [true, true],
    ]) {
      strokes.length = 0;
      meshSymbol(
        ctx as CanvasRenderingContext2D,
        { ...rule, post },
        filled,
        true,
        first,
        0,
        0,
        40,
        40,
      );
      assert.deepEqual(
        strokes,
        first ? [stitchColors.ch, stitchColors[post]] : [stitchColors[post]],
      );
    }
  }
});
