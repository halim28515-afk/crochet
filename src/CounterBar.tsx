import { useEffect, useRef } from "react";
import type { Progress } from "./engine";

export function CounterBar({
  r,
  count,
  jump,
  symbolChart = false,
}: {
  r: number;
  count: (key: string) => void;
  jump: () => void;
  symbolChart?: boolean;
}) {
  const timer = useRef<number>(0),
    held = useRef(false);
  function clear() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => clear, []);
  const actions = symbolChart
    ? [
        ["one", "+1코"],
        ["row", "단 완료"],
      ]
    : r
      ? [
          ["one", "+1코"],
          ["cell", "+1칸"],
          ["row", "단 완료"],
        ]
      : [
          ["one", "+1코"],
          ["row", "기초 완료"],
        ];
  return (
    <div className="countBar">
      {actions.map(([key, label]) => (
        <button
          key={key}
          className={key === "one" ? "primary" : "outline"}
          title="길게 눌러 직전 완료 취소"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            clear();
            held.current = false;
            timer.current = window.setTimeout(() => {
              held.current = true;
              count("undo");
            }, 640);
          }}
          onPointerCancel={clear}
          onPointerLeave={clear}
          onPointerUp={clear}
          onClick={(e) => {
            if (!held.current || !e.detail) count(key);
            held.current = false;
          }}
        >
          {label}
        </button>
      ))}
      <button className="jumpBtn" onClick={jump}>
        단 이동
      </button>
    </div>
  );
}
export function RowPicker({
  p,
  height,
  go,
}: {
  p: Progress;
  height: number;
  go: (n: number) => void;
}) {
  return (
    <>
      <p>이동할 단을 선택하세요. 완료 기록은 그대로 유지됩니다.</p>
      <div className="rowPicker">
        {Array.from({ length: height + 1 }, (_, n) => (
          <button
            key={n}
            className={
              p.r === n
                ? "on"
                : p.done[n] && !p.done[n].includes("0")
                  ? "active"
                  : ""
            }
            onClick={() => go(n)}
          >
            {n || "기초"}
            {p.done[n] && !p.done[n].includes("0") ? " ✓" : ""}
          </button>
        ))}
      </div>
    </>
  );
}
