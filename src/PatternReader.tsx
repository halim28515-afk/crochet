import { stitchColors } from "./stitchColors";
import { dictionary } from "./engine";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  LocateFixed,
  NotebookPen,
  X,
  Check,
  Undo2,
  FileUp,
  Camera,
} from "lucide-react";
import { set } from "idb-keyval";
import {
  mark,
  moveTo,
  round,
  step,
  type Pattern,
  type Tracker,
} from "./pattern";
import { openSheets, importPattern, type SheetSource } from "./patternFile";
import { CounterBar } from "./CounterBar";
import "./pattern.css";

export function ImportPattern({
  open,
  close,
}: {
  open: (v: Pattern) => void;
  close: () => void;
}) {
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function read(file?: File) {
    if (!file) return;
    wait(true);
    warn("");
    try {
      const v = await importPattern(file);
      open(v);
    } catch (e) {
      warn(
        e instanceof Error && e.name === "PasswordException"
          ? "비밀번호가 없는 PDF를 선택해 주세요."
          : "파일을 읽을 수 없습니다. PDF나 JPG, PNG, WEBP 사진을 확인하세요.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div
      className="shade"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) read(e.dataTransfer.files[0]);
      }}
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close();
      }}
    >
      <div
        role="dialog"
        aria-label="기존 도안 불러오기"
        className="patternImport"
      >
        <h2>
          기존 도안 불러오기
          <button onClick={close} aria-label="닫기">
            <X />
          </button>
        </h2>
        <p>
          기호 도안 원본에 현재 위치를 표시하고 단별 코 수와 메모를 기록합니다.
        </p>
        {busy ? (
          <p role="status">도안을 여는 중…</p>
        ) : (
          <>
            <label className="patternFile">
              <FileUp />
              <b>사진 또는 PDF 선택</b>
              <small>JPG · PNG · WEBP · PDF</small>
              <input
                hidden
                type="file"
                accept="image/*,application/pdf,.pdf"
                onChange={(e) => read(e.target.files?.[0])}
              />
            </label>
            <label className="outline full">
              <Camera />
              도안 촬영
              <input
                hidden
                type="file"
                capture="environment"
                accept="image/*"
                onChange={(e) => read(e.target.files?.[0])}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}

export function PatternReader({
  initial,
  home,
}: {
  initial: Pattern;
  home: () => void;
}) {
  const [a, update] = useState(initial),
    [sheet, ready] = useState<SheetSource>(),
    [rendered, show] = useState(0),
    [error, warn] = useState(""),
    [modal, dialog] = useState(""),
    [saved, status] = useState("저장 중"),
    [target, number] = useState("1"),
    [ink, setInk] = useState(""),
    [size, setSize] = useState(22),
    [trace, follow] = useState(false);
  const stack = useRef<Tracker[]>([]),
    scroll = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null),
    saving = useRef<Promise<boolean>>(Promise.resolve(true));
  const t = a.progress,
    current = round(t),
    pin = current.pin,
    page = t.page;
  function patch(changes: Partial<Pattern>) {
    update((prev) => ({ ...prev, ...changes, updated: Date.now() }));
  }
  function record(progress: Tracker, history = true) {
    if (history) {
      stack.current.push(t);
      if (stack.current.length > 80) stack.current.shift();
    }
    patch({ progress });
  }
  function count(key: string) {
    if (key === "undo") {
      const last = stack.current.pop();
      if (last) record(last, false);
    } else if (!t.finished && (key === "one" || key === "row"))
      record(step(t, key));
  }
  useEffect(() => {
    let active = true;
    status("저장 중");
    saving.current = set(a.id, a)
      .then(() => {
        if (active) status("자동 저장됨");
        return true;
      })
      .catch(() => {
        if (active) status("저장 실패");
        return false;
      });
    return () => {
      active = false;
    };
  }, [a]);
  useEffect(() => {
    let dead = false,
      source: SheetSource | undefined;
    openSheets(a.file)
      .then((s) => {
        if (dead) s.close();
        else {
          source = s;
          ready(s);
        }
      })
      .catch(() => {
        if (!dead) warn("원본을 읽을 수 없습니다.");
      });
    return () => {
      dead = true;
      source?.close();
    };
  }, [a.file]);
  useEffect(() => {
    if (!sheet) return;
    let stale = false;
    warn("");
    sheet
      .draw(page)
      .then((el) => {
        if (stale || !surface.current) {
          el.width = 0;
          return;
        }
        el.setAttribute("aria-label", "기호 도안 원본");
        surface.current.replaceChildren(el);
        show(page);
      })
      .catch(() => {
        if (!stale) warn("페이지를 표시할 수 없습니다.");
      });
    return () => {
      stale = true;
      show(0);
    };
  }, [sheet, page]);
  function center() {
    const box = scroll.current,
      el = paper.current;
    if (!box || !el) return;
    const point = pin?.page === page ? pin : undefined;
    box.scrollLeft =
      el.offsetLeft + el.clientWidth * (point?.x ?? 0.5) - box.clientWidth / 2;
    box.scrollTop = point
      ? el.offsetTop + el.clientHeight * point.y - box.clientHeight / 2
      : 0;
  }
  useEffect(() => {
    if (rendered === page) center();
  }, [rendered, page, t.row, a.zoom]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") dialog("");
      if (
        !modal &&
        e.code === "Space" &&
        !e.repeat &&
        !(e.target as HTMLElement).matches("input,textarea,button")
      ) {
        e.preventDefault();
        count("one");
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  function spot(e: { clientX: number; clientY: number }) {
    const box = paper.current!.getBoundingClientRect();
    const unit = (n: number) => Math.min(1, Math.max(0, n));
    return {
      page,
      x: unit((e.clientX - box.left) / box.width),
      y: unit((e.clientY - box.top) / box.height),
    };
  }
  const drag = useRef<Tracker | null>(null);
  function dragPin(e: PointerEvent) {
    if (drag.current) record(mark(t, { pin: spot(e) }), false);
  }
  function movePage(n: number) {
    if (n >= 1 && n <= a.pages) record({ ...t, page: n }, false);
  }
  function jump(n: number) {
    record(moveTo(t, n), false);
    dialog("");
  }
  function zoom(z: number) {
    patch({ zoom: Math.min(500, Math.max(100, z)) });
  }
  return (
    <div
      className="patternReader"
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="readerHeader">
        <button
          title="내 프로젝트"
          onClick={async () => {
            if (
              (await saving.current) ||
              confirm("저장하지 못했습니다. 나갈까요?")
            )
              home();
          }}
        >
          <ArrowLeft />
        </button>
        <div>
          <b>{a.name}</b>
          <small>{saved}</small>
        </div>
        <button
          title="실행 취소"
          disabled={!stack.current.length}
          onClick={() => count("undo")}
        >
          <Undo2 />
        </button>
        <button
          className={current.note ? "active" : ""}
          onClick={() => dialog("단별 메모")}
        >
          <NotebookPen />
          메모
        </button>
      </div>
      <div className="readerTools">
        {a.pages > 1 && (
          <>
            <button
              title="이전 페이지"
              disabled={page === 1}
              onClick={() => movePage(page - 1)}
            >
              <ChevronLeft />
            </button>
            <select
              aria-label="페이지"
              value={page}
              onChange={(e) => movePage(+e.target.value)}
            >
              {Array.from({ length: a.pages }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} / {a.pages}
                </option>
              ))}
            </select>
            <button
              title="다음 페이지"
              disabled={page === a.pages}
              onClick={() => movePage(page + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        <div className="grow" />
        <button
          title="축소"
          disabled={a.zoom <= 100}
          onClick={() => zoom(a.zoom - 25)}
        >
          <Minus />
        </button>
        <button title="화면에 맞추기" onClick={() => zoom(100)}>
          {a.zoom}%
        </button>
        <button
          title="확대"
          disabled={a.zoom >= 500}
          onClick={() => zoom(a.zoom + 25)}
        >
          <Plus />
        </button>
        <button
          title="현재 위치"
          disabled={!pin}
          onClick={() => (pin?.page === page ? center() : movePage(pin!.page))}
        >
          <LocateFixed />
        </button>
      </div>
      <div ref={scroll} className="readerScroll">
        {(!rendered || error) && <p>{error || "페이지를 여는 중…"}</p>}
        <div
          className="readerSheet"
          ref={paper}
          style={{
            width: a.zoom + "%",
            visibility: rendered === page ? "visible" : "hidden",
          }}
        >
          <div
            ref={surface}
            onClick={(e) => {
              if (rendered !== page) return;
              if (ink && paper.current) {
                const point = spot(e),
                  { width, height } = paper.current.getBoundingClientRect();
                const colors = (t.colors ?? []).filter(
                  (c) =>
                    c.page !== page ||
                    Math.hypot(
                      (point.x - c.x) * width,
                      (point.y - c.y) * height,
                    ) > Math.max(c.radius * width, 6),
                );
                if (ink !== "erase")
                  colors.push({
                    ...point,
                    kind: ink,
                    radius: size / 2 / width,
                  });
                record({ ...t, colors });
                return;
              }
              const next = mark(t, { pin: spot(e) });
              record(trace ? step(next, "one") : next);
            }}
          />
          <div className="chartInks" aria-hidden="true">
            {t.colors?.map(
              (c, i) =>
                c.page === page && (
                  <i
                    key={i}
                    style={{
                      background: stitchColors[c.kind],
                      left: c.x * 100 + "%",
                      top: c.y * 100 + "%",
                      width: c.radius * 200 + "%",
                    }}
                  />
                ),
            )}
          </div>
          {!ink && pin && pin.page === page && (
            <div
              className="readerPin"
              style={{ top: pin.y * 100 + "%", left: pin.x * 100 + "%" }}
            >
              {a.guide !== "점" && (
                <div className={a.guide === "가로선" ? "across" : "down"} />
              )}
              <button
                aria-label="작업 위치 표시"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = t;
                }}
                onPointerMove={dragPin}
                onPointerUp={() => {
                  if (drag.current) {
                    stack.current.push(drag.current);
                    drag.current = null;
                  }
                }}
                onPointerCancel={() => {
                  drag.current = null;
                }}
              />
            </div>
          )}
        </div>
      </div>
      <div className="readerBottom">
        <div className="between readerOptions">
          <select
            aria-label="위치 표시 방식"
            value={a.guide}
            onChange={(e) =>
              patch({ guide: e.target.value as Pattern["guide"] })
            }
          >
            <option>점</option>
            <option>가로선</option>
            <option>세로선</option>
          </select>
          <select
            aria-label="기호 색칠"
            style={{ color: stitchColors[ink] }}
            value={ink}
            onChange={(e) => setInk(e.target.value)}
          >
            <option value="">기호 색칠</option>
            <optgroup label="기호 색칠">
              {Object.keys(stitchColors).map((k) => (
                <option key={k} value={k} style={{ color: stitchColors[k] }}>
                  ● {dictionary[k]}
                </option>
              ))}
            </optgroup>
            <option value="erase">색 지우기</option>
          </select>
          {ink ? (
            <button className="outline" onClick={() => setInk("")}>
              색칠 끝
            </button>
          ) : (
            <label className="check">
              <input
                type="checkbox"
                checked={trace}
                disabled={t.finished}
                onChange={(e) => follow(e.target.checked)}
              />
              탭할 때 +1코
            </label>
          )}
        </div>
        {ink && (
          <label className="inkSize">
            {ink === "erase"
              ? "지울 표시를 탭하세요"
              : "색칠할 기호를 탭하세요"}
            {ink !== "erase" && (
              <>
                <input
                  aria-label="색칠 크기"
                  type="range"
                  min="8"
                  max="60"
                  value={size}
                  onChange={(e) => setSize(+e.target.value)}
                />
                <i
                  style={{
                    background: stitchColors[ink],
                    width: size,
                    height: size,
                  }}
                />
              </>
            )}
          </label>
        )}
        {!ink && !pin && (
          <p className="readerHint">
            작업할 기호를 탭해 현재 위치를 표시하세요.
          </p>
        )}
        {pin && pin.page !== page && (
          <button className="readerHint" onClick={() => movePage(pin.page)}>
            현재 위치 · {pin.page}페이지로 이동
          </button>
        )}
        {current.note && (
          <button className="readerNote" onClick={() => dialog("단별 메모")}>
            {current.note}
          </button>
        )}
        <div className="between readerStats">
          <b>
            {t.row}단 {current.done && "✓"}
          </b>
          <strong>{current.count}코</strong>
          <button onClick={() => dialog("작품 완료")}>
            {t.finished ? "작업 재개" : "작품 완료"}
          </button>
        </div>
        {!t.finished ? (
          <CounterBar
            r={t.row}
            symbolChart
            count={count}
            jump={() => {
              number(String(t.row));
              dialog("단 이동");
            }}
          />
        ) : (
          <button
            className="outline full"
            onClick={() => {
              number(String(t.row));
              dialog("단 이동");
            }}
          >
            단 이동
          </button>
        )}
      </div>
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) dialog("");
          }}
        >
          <div role="dialog">
            <h2>
              {modal}
              <button title="닫기" onClick={() => dialog("")}>
                <X />
              </button>
            </h2>
            {modal === "단별 메모" ? (
              <>
                <b>
                  {t.row}단 · {current.count}코
                </b>
                <textarea
                  autoFocus
                  placeholder="실 색상, 반복 구간, 주의할 점"
                  value={current.note}
                  onChange={(e) => {
                    const note = e.target.value;
                    record(mark(t, { note }), false);
                    stack.current = stack.current.map((v) => ({
                      ...v,
                      rounds: {
                        ...v.rounds,
                        [t.row]: { ...round({ ...v, row: t.row }), note },
                      },
                    }));
                  }}
                />
                <button className="primary full" onClick={() => dialog("")}>
                  <Check />
                  확인
                </button>
              </>
            ) : modal === "단 이동" ? (
              <>
                <form
                  className="between"
                  onSubmit={(e) => {
                    e.preventDefault();
                    jump(+target);
                  }}
                >
                  <input
                    aria-label="이동할 단"
                    type="number"
                    min={1}
                    max={9999}
                    required
                    value={target}
                    onChange={(e) => number(e.target.value)}
                  />
                  <button className="primary">이동</button>
                </form>
                <p>단을 이동해도 완료 기록은 바뀌지 않습니다.</p>
                {Object.entries(t.rounds).map(([n, v]) => (
                  <button
                    key={n}
                    className="roundLink"
                    onClick={() => jump(+n)}
                  >
                    <b>
                      {n}단 {v.done ? "✓" : ""}
                    </b>
                    <span>{v.count}코</span>
                    {v.note}
                  </button>
                ))}
              </>
            ) : (
              <>
                <p>
                  {t.finished
                    ? "카운터를 다시 사용할까요?"
                    : "현재 단을 마치고 작품을 완료할까요?"}
                </p>
                <button
                  className="primary full"
                  onClick={() => {
                    record(step(t, t.finished ? "resume" : "finish"));
                    dialog("");
                  }}
                >
                  {t.finished ? "작업 재개" : "완료"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
