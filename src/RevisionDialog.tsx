import { useMemo } from "react";
import { compare } from "./revision";
import { canvas } from "./source";
import { start, type Progress } from "./engine";
import type { Version } from "./model";
export function RevisionDialog({
  old,
  next,
  apply,
  cancel,
}: {
  old: Version;
  next: Version;
  apply: (p: Progress) => void;
  cancel: () => void;
}) {
  const result = useMemo(() => {
    const v = compare(old, next),
      el = canvas(v.mask[0].length, v.mask.length),
      ctx = el.getContext("2d")!;
    v.mask.forEach((line, y) =>
      line.forEach((q, x) => {
        ctx.fillStyle = ["#fff", "#606d60", "#ffbb52", "#cf4355"][q];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
    return { ...v, image: el.toDataURL() };
  }, [old.g, old.p, next]);
  return (
    <div className="shade">
      <div role="dialog">
        <h2>작업 중인 도안 변경</h2>
        <img
          src={result.image}
          style={{
            maxWidth: "100%",
            width: 240,
            height: 220,
            objectFit: "contain",
            imageRendering: "pixelated",
            margin: "auto",
          }}
        />
        <p>
          🟠 변경 {result.changes}칸　🔴 작업 기록과 겹침 {result.conflicts}칸
        </p>
        <b>
          {result.conflicts
            ? "이미 뜬 부분을 확인해 주세요."
            : "변경한 도안에 적용할 기록을 선택하세요."}
        </b>
        <p>
          확인할 단　{result.rows.slice(0, 20).join(", ")}
          {result.rows.length > 20
            ? " 외 " + (result.rows.length - 20) + "단"
            : ""}
        </p>
        {result.keep ? (
          <p>일치하는 완료 명령 {result.retained}개를 유지할 수 있습니다.</p>
        ) : (
          <p>
            가로 폭 또는 뜨개 규칙 변경으로 명령 위치가 달라집니다. 진행 기록을
            초기화해야 합니다.
          </p>
        )}
        <div className="actions">
          <button onClick={cancel}>취소</button>
          <button className="outline" onClick={() => apply(start())}>
            초기화 후 적용
          </button>
          {result.keep && (
            <button className="primary" onClick={() => apply(result.keep!)}>
              기록 유지
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
