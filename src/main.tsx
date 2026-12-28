import { CounterBar, RowPicker } from "./CounterBar";
import { RevisionDialog } from "./RevisionDialog";
import { correctedRows } from "./revision";
import React, { useState as state, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { get, set, del, values } from "idb-keyval";
import {
  FolderOpen,
  Plus,
  Undo2,
  Redo2,
  Download,
  Play,
  Settings2,
  ChevronDown,
  Image as Pic,
  Type,
  SlidersHorizontal,
  Grid3X3,
  BookOpen,
  PanelLeft,
  PanelRight,
  CloudCheck,
  CloudUpload,
  Ruler,
  ChevronRight,
  X,
  Grid2X2,
  Layers,
  Scan,
  Expand,
  Timer,
  Bookmark,
  Pause,
  ArrowLeft,
  Star,
  Trash2,
  Copy,
  Home,
  Maximize,
  Link2,
  Unlink,
  PencilLine,
  RefreshCcw,
} from "lucide-react";
import {
  advance,
  row,
  totals,
  grid,
  rule,
  dictionary,
  start,
  type Progress,
  type Grid,
} from "./engine";
import {
  snapshot,
  validate,
  project,
  type Project,
  type Version,
} from "./model";
import { Board, crop, paste, type Point, type Box, tools } from "./Board";
import {
  render,
  sample,
  samples,
  layer,
  options,
  thumb,
  prepare,
  modes,
  loadFont,
  type Source,
} from "./source";
import { Export } from "./export";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";
const prefsStorage = (() => {
  try {
    return window.localStorage;
  } catch {
    return {} as Storage;
  }
})();
const views = ["원본", "모눈 도안", "흑백", "기호 도안"];
const fileData = (f: File) =>
  new Promise<string>((ok, bad) => {
    let r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = bad;
    r.readAsDataURL(f);
  });
function Num({
  v,
  change,
  min = 1,
  max = 600,
  step = 1,
}: {
  v: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <input
      type="number"
      key={v}
      min={min}
      max={max}
      step={step}
      defaultValue={v}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={(e) => {
        let n = Math.max(min, Math.min(max, +e.target.value));
        if (step === 1) n = Math.round(n);
        e.target.value = String(n);
        if (n !== v) change(n);
      }}
    />
  );
}
function range(
  name: string,
  v: number,
  change: (v: number) => void,
  min = 0,
  max = 100,
) {
  return (
    <label key={name} className="slider">
      <span>
        {name}
        <output>{v}</output>
      </span>
      <input
        type="range"
        value={v}
        min={min}
        max={max}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
function check(name: string, v: boolean, change: (v: boolean) => void) {
  return (
    <label key={name} className="check">
      <input
        type="checkbox"
        checked={v}
        onChange={(e) => change(e.target.checked)}
      />
      {name}
    </label>
  );
}
const clamp = (n: number) => Math.max(1, Math.min(600, Math.round(n)));
const version = ({ g, p, b, l, o, gauge }: Project): Version => ({
  g,
  p,
  b,
  l,
  o,
  gauge,
});
const time = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const sizeOf = ({ g, gauge: t }: Project) =>
  t.x && t.y
    ? (t.x * g[0].length).toFixed(1) +
      " × " +
      (t.y * g.length).toFixed(1) +
      " cm"
    : "게이지 미설정";
const Speech =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
function App({ initial }: { initial: Project }) {
  const [a, update] = state(initial),
    [modal, open] = state(""),
    [tool, setTool] = state(0),
    [view, see] = state("모눈 도안"),
    [zoom, setZoom] = state(100),
    [coord, point] = state<Point>([0, 0]),
    [sel, select] = state<Box | null>(null),
    [clip, copy] = state<Grid | null>(null),
    [left, L] = state(innerWidth > 900),
    [right, R] = state(innerWidth > 900),
    [tab, tabTo] = state(0),
    [layerId, choose] = state(0),
    [message, msg] = state(""),
    [saved, save] = state(""),
    [list, listing] = state<Project[]>([]),
    [filter, filterBy] = state("전체"),
    [mode, format] = state(0),
    [actual, ratioView] = state(false),
    [span, interval] = state(5),
    [work, focus] = state(false),
    [running, run] = state(false),
    [closeup, center] = state(true),
    [dark, night] = state(false),
    [font, fontsize] = state(16),
    [bright, brightness] = state(100),
    [locked, lock] = state(true),
    [gm, gmode] = state(0),
    [measure, measureTo] = state([0, 0, 10, 10]),
    [presets, preset] = state<Record<string, typeof rule>>(
      JSON.parse(prefsStorage.presets || "{}"),
    ),
    [voice, speak] = state(false),
    [key, bind] = state(prefsStorage.pedal || " "),
    [wake, awake] = state(false),
    [sound, beep] = state(false),
    [page, browse] = state(0);
  const [pending, review] = state<Version | null>(null);
  const upload = useRef<HTMLInputElement>(null),
    timer = useRef(0),
    action = useRef((_v: string) => {});
  const { g, l, o, p, b, s, gauge, history: H } = a,
    w = g[0].length,
    h = g.length,
    { r, i } = p,
    t = useMemo(() => totals(g, b, p), [g, b, p]),
    cur = row(g, b, r, s, p.done[r]),
    cmd = cur.commands[i],
    group = cur.groups[cmd.group],
    src = l[layerId] || l[0],
    idx = l.indexOf(src);
  const result = useMemo(
      () => render(l, w, h, o, gauge.x ? gauge.y / gauge.x : 1),
      [l, w, h, o, gauge],
    ),
    raw = result.raw;
  const rawURL = useMemo(() => raw.toDataURL(), [raw]);
  function notify(v: string) {
    msg(v);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => msg(""), 3500);
  }
  function patch(data: Partial<Project>) {
    update((old) => ({ ...old, ...data, updated: Date.now() }));
  }
  function persist(item: Project) {
    save("저장 중");
    return set(item.id, snapshot(item))
      .then(() => {
        prefsStorage.last = item.id;
        save("자동 저장됨");
      })
      .catch(() => save("저장 실패 · JSON 백업 필요"));
  }
  useEffect(() => {
    persist(a);
  }, [a]);
  useEffect(() => {
    if (running) {
      const id = setInterval(
        () =>
          update((v) => ({
            ...v,
            seconds: v.seconds + 1,
            updated: Date.now(),
          })),
        1000,
      );
      return () => clearInterval(id);
    }
  }, [running]);
  useEffect(() => {
    if (wake) {
      let token: WakeLockSentinel | undefined,
        stop = false;
      navigator.wakeLock
        .request()
        .then((x) => {
          if (stop) x.release();
          else token = x;
        })
        .catch(() => {
          awake(false);
          notify("화면 켜기 권한 없음");
        });
      return () => {
        stop = true;
        token?.release();
      };
    }
  }, [wake]);
  function change(data: Partial<Version>, regen = false) {
    let next = { ...version(a), ...data };
    if (regen)
      next.g = render(
        next.l,
        next.g[0].length,
        next.g.length,
        next.o,
        next.gauge.x ? next.gauge.y / next.gauge.x : 1,
      ).g;
    const changed =
      !!data.b ||
      next.g.length !== h ||
      next.g[0].length !== w ||
      next.g.some((a, y) => a.some((v, x) => g[y][x] !== v));
    if (changed && t.done) {
      review(next);
      open("");
      return;
    }
    if (changed) next.p = start();
    commitVersion(next);
  }
  function commitVersion(next: Version) {
    review(null);
    patch({
      ...next,
      history: {
        past: [...H.past.slice(-19), version(a)],
        future: [],
        back: [],
        forward: [],
      },
    });
    select(null);
  }
  function undo(redo = false) {
    const [past, future] = redo ? [H.future, H.past] : [H.past, H.future],
      v = past.at(-1);
    if (v) {
      const newer = [...future, version(a)];
      patch({
        ...v,
        history: {
          past: redo ? newer : past.slice(0, -1),
          future: redo ? past.slice(0, -1) : newer,
          back: [],
          forward: [],
        },
      });
      select(null);
    }
  }
  function edit(next: Grid) {
    if (JSON.stringify(next) !== JSON.stringify(g)) change({ g: next });
  }
  function convert(q: Partial<typeof options>) {
    change({ o: { ...o, ...q } }, true);
  }
  function modify(q: Partial<Source>) {
    change({ l: l.map((v, j) => (j === idx ? { ...v, ...q } : v)) }, true);
  }
  async function files(files: FileList | null, add = false) {
    if (!files?.length) return;
    try {
      let layers = await Promise.all(
        Array.from(files).map(async (f) => {
          let v = { ...layer, name: f.name, src: await fileData(f) };
          await prepare(v);
          return v;
        }),
      );
      change({ l: add ? [...l, ...layers] : layers, o: { ...options } }, true);
      choose(add ? l.length : 0);
      tabTo(0);
      see("모눈 도안");
      open("");
      if (upload.current) upload.current.value = "";
    } catch {
      notify("지원되는 이미지 파일을 확인해 주세요.");
    }
  }
  function position(next: Progress) {
    patch({
      p: next,
      history: { ...H, back: [...H.back.slice(-99), p], forward: [] },
    });
    browse(Math.max(0, next.r - 1));
  }
  function go(n: number, index = 0) {
    if (n >= 0 && n <= h) {
      patch({ p: { ...p, r: n, i: index } });
      browse(Math.max(0, n - 1));
    }
  }
  function jump(n: number, x: number) {
    if (n < 1 || n > h) return;
    const j = row(g, b, n).commands.findIndex((z) => z.x === x);
    if (j >= 0) {
      go(n, j);
      point([x, h - n]);
      if (!work && innerWidth > 900) R(true);
    }
  }
  function count(k: string) {
    if (k === "undo" || k === "redo") {
      let back = k === "undo",
        stack = back ? H.back : H.forward,
        v = stack.at(-1);
      notify(
        v
          ? back
            ? "직전 완료를 취소했습니다"
            : "다시 완료했습니다"
          : "변경할 기록이 없습니다",
      );
      if (v)
        patch({
          p: v,
          history: {
            ...H,
            back: back ? stack.slice(0, -1) : [...H.back, p],
            forward: back ? [...H.forward, p] : stack.slice(0, -1),
          },
        });
      return;
    }
    if (k === "next") return go(r + 1);
    if (t.percent === 100) return notify("작품 완성!");
    const v = advance(g, b, p, k);
    position(v);
    let complete = totals(g, b, v).percent === 100;
    if (complete) {
      notify("모든 단을 완성했습니다!");
      run(false);
    } else if (v.r !== r)
      notify(
        (v.done[r].includes("0")
          ? "미완료 명령이 남아 있습니다"
          : (r ? r + "단" : "기초 사슬") + " 완료") +
          " · " +
          (v.r
            ? v.r + "단 " + row(g, b, v.r).arrow + " 기둥코 " + b.rise
            : "기초 사슬"),
      );
    if (
      sound &&
      (v.r !== r || k === "repeat" || (v.i - group.first) % group.unit === 0)
    ) {
      navigator.vibrate?.(90);
      const ctx = new AudioContext(),
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      gain.gain.value = 0.05;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
      osc.onended = () => ctx.close();
    }
  }
  action.current = count;
  useEffect(() => {
    if (!voice) return;
    const rec = new Speech();
    rec.lang = "ko-KR";
    rec.continuous = true;
    rec.onresult = (e: any) => {
      let v = e.results[e.resultIndex][0].transcript.replace(/\s/g, "");
      const k = (
        {
          한코: "one",
          다음: "one",
          한칸: "cell",
          다음단: "next",
          취소: "undo",
        } as Record<string, string>
      )[v];
      if (k) action.current(k);
    };
    rec.onerror = () => notify("음성 인식 권한 또는 연결 확인");
    rec.onend = () => speak(false);
    rec.start();
    return () => rec.abort();
  }, [voice]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (pending) {
        if (e.key === "Escape") review(null);
        return;
      }
      if (e.key === "Escape") return open("");
      if ((e.target as HTMLElement).matches("input,textarea,select") || modal)
        return;
      if (work && e.key === key) {
        e.preventDefault();
        count("one");
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (["z", "y", "s", "c", "v"].includes(e.key)) e.preventDefault();
        if (e.key === "s") persist(a);
        if (e.key === "z" || e.key === "y")
          work
            ? count(e.shiftKey || e.key === "y" ? "redo" : "undo")
            : undo(e.shiftKey || e.key === "y");
        if (e.key === "c" && sel) copy(crop(g, sel));
        if (e.key === "v" && clip) edit(paste(g, clip, ...coord));
      } else if (e.key === "Delete" && sel)
        edit(paste(g, grid(sel[2], sel[3]), sel[0], sel[1]));
      else if ("peflqoshv".includes(e.key)) setTool("peflqoshv".indexOf(e.key));
    }
    function pasteFile(e: ClipboardEvent) {
      if (e.clipboardData?.files.length) files(e.clipboardData.files);
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("paste", pasteFile);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("paste", pasteFile);
    };
  });
  async function load(item: Project) {
    try {
      validate(item);
      await Promise.all(item.l.map(prepare));
      update(snapshot(item));
      choose(0);
      tabTo(+!!item.l[0].text);
      select(null);
      point([0, 0]);
      setZoom(100);
      open("");
      see("모눈 도안");
      browse(0);
      run(false);
      focus(false);
    } catch {
      notify("프로젝트 파일을 열 수 없습니다");
    }
  }
  async function saveAs() {
    const name = prompt("다른 이름으로 저장", a.name + " 복사");
    if (!name?.trim()) return;
    const fresh = {
      ...snapshot(a),
      id: project("빈 도안").id,
      name: name.trim(),
      created: Date.now(),
      updated: Date.now(),
    };
    try {
      await set(fresh.id, fresh);
      await load(fresh);
      notify("새 프로젝트로 저장했습니다");
    } catch {
      notify("저장 공간을 확인해 주세요.");
    }
  }
  async function home() {
    await persist(a);
    listing((await values<Project>()).sort((x, y) => y.updated - x.updated));
    open("내 프로젝트");
  }
  function resize(x: number, y: number) {
    const scale = confirm(
      "기존 도안을 확대·축소할까요? 취소하면 원본으로 다시 생성합니다.",
    );
    change(
      {
        g: grid(
          x,
          y,
          (i, j) => g[Math.floor((j * h) / y)][Math.floor((i * w) / x)],
        ),
      },
      !scale,
    );
  }
  function begin(v: boolean) {
    focus(v);
    run(v && t.percent !== 100);
    open("");
    if (!v) {
      speak(false);
      awake(false);
    }
  }
  function line(n: number, display = mode) {
    const z = row(g, b, n, s, p.done[n]),
      active = n === r;
    let groups = z.groups;
    if (display === 2 && n) {
      let a = g[h - n].slice();
      if (z.arrow === "←") a.reverse();
      groups = [];
      for (let j = 0; j < a.length;) {
        let m = j + 1;
        while (a[m] === a[j]) m++;
        let x = z.arrow === "←" ? w - 1 - j : j,
          first = z.commands.findIndex((c) => c.x === x);
        groups.push({
          ...z.groups[0],
          first,
          label: (a[j] ? "채움 " : "빈칸 ") + (m - j),
        });
        j = m;
      }
    }
    return (
      <div className={"line " + (active ? "current" : "")} key={n}>
        <button onClick={() => go(n)}>
          {n ? "R" + n + " " + z.arrow : "기초"}
          {p.done[n] && !p.done[n].includes("0") ? " ✓" : ""}
        </button>
        <div>
          {display === 1 || display === 3
            ? z.commands.map((c) => (
                <button
                  key={c.i}
                  title={dictionary[c.k]}
                  className={c.done ? "done" : active && c.i === i ? "hot" : ""}
                  onClick={() => {
                    go(n, c.i);
                    notify(dictionary[c.k]);
                  }}
                >
                  {display === 3
                    ? (
                        {
                          ch: "○",
                          sc: "×",
                          hdc: "⊤",
                          dc: "Ŧ",
                          tr: "Ŧ̸",
                          sk: "⌒",
                          turn: "↶",
                          "sl st": "●",
                        } as Record<string, string>
                      )[c.k] || c.k
                    : (s.abbr[c.k] || c.k) + (c.into ? " in " + c.into : "")}
                </button>
              ))
            : groups.map((q, j) => (
                <React.Fragment key={j}>
                  {j > 0 ? " - " : ""}
                  <button
                    title={[
                      ...new Set(
                        z.commands
                          .slice(q.first, q.end)
                          .map((c) => dictionary[c.k]),
                      ),
                    ].join(" · ")}
                    className={
                      active &&
                      i >= q.first &&
                      i <
                        (display === 2
                          ? (groups[j + 1]?.first ?? Infinity)
                          : q.end)
                        ? "hot"
                        : z.commands.slice(q.first, q.end).every((c) => c.done)
                          ? "done"
                          : ""
                    }
                    onClick={() => {
                      go(n, q.first);
                      notify(
                        [
                          ...new Set(
                            z.commands
                              .slice(q.first, q.end)
                              .map((c) => dictionary[c.k]),
                          ),
                        ].join(" · "),
                      );
                    }}
                  >
                    {q.label}
                  </button>
                </React.Fragment>
              ))}
        </div>
      </div>
    );
  }
  const displaySource = useMemo(
    () => (view === "흑백" ? result.binary() : raw),
    [view, result],
  );
  const viewPicker = (
    <div className="viewPicker">
      {views.map((v) => (
        <button
          key={v}
          className={view === v ? "active" : ""}
          aria-pressed={view === v}
          onClick={() => {
            see(v);
            setZoom(v === "기호 도안" && w > 32 ? 210 : 100);
            select(null);
          }}
        >
          {v}
        </button>
      ))}
    </div>
  );
  const board = (
    <Board
      key={a.id}
      {...{
        p: a,
        raw: displaySource,
        edit,
        jump,
        focus: work && closeup,
        view: work ? "모눈 도안" : view,
        more: () => open("도안 편집"),
        coord: point,
        sel,
        select,
        actual,
        span,
        zoom: work ? 100 : zoom,
        setZoom,
        tool: work ? 8 : tool,
        setTool,
      }}
    />
  );
  const progress = (
    <div className="progress">
      <div className="between">
        <b>작업 진행률</b>
        <strong>{t.percent}%</strong>
      </div>
      <div>
        <div style={{ width: t.percent + "%" }} />
      </div>
    </div>
  );
  const controls = (
    <CounterBar r={r} count={count} jump={() => open("단 이동")} />
  );
  const counter = (
    <>
      <div className="between">
        <b>{r ? r + " / " + h + "단 " + cur.arrow : "기초 사슬"}</b>
        <span>
          {cur.commands.slice(0, i).reduce((v, c) => v + c.made, 0) + cmd.made}{" "}
          / {cur.made}코
        </span>
      </div>
      {!!r && (
        <div className="between">
          <span>
            모눈 {cur.arrow === "←" ? w - cmd.x : cmd.x + 1} / {w}
          </span>
          <span>
            반복 {cmd.rep + 1} / {group.count}
          </span>
        </div>
      )}
    </>
  );
  const input = (
    <input
      hidden
      type="file"
      multiple
      accept="image/jpeg,image/png,image/webp,image/svg+xml"
      ref={upload}
      onChange={(e) => files(e.target.files)}
    />
  );
  const preview = <img className="object-contain" src={rawURL} alt="원본" />;
  const settings = (
    <button title="설정" onClick={() => open("설정")}>
      <Settings2 />
    </button>
  );
  const leftPanel = (
    <aside className="left">
      <section>
        <h2>
          도안 소스
          <button
            title="왼쪽 패널 닫기"
            onClick={() => (modal ? open("") : L(false))}
          >
            <PanelLeft />
          </button>
        </h2>
        <div className="tabs">
          <button
            className={!tab ? "active" : ""}
            onClick={() => {
              tabTo(0);
              if (src.text)
                choose(
                  Math.max(
                    0,
                    l.findIndex((x) => !x.text),
                  ),
                );
            }}
          >
            <Pic />
            이미지
          </button>
          <button
            className={tab ? "active" : ""}
            onClick={() => {
              tabTo(1);
              if (!src.text) {
                const j = l.findIndex((x) => x.text);
                if (j >= 0) choose(j);
                else {
                  choose(l.length);
                  change(
                    { l: [...l, { ...layer, text: "", name: "빈 도안" }] },
                    true,
                  );
                }
              }
            }}
          >
            <Type />
            텍스트
          </button>
        </div>
        {tab ? (
          <>
            <textarea
              placeholder="글자를 입력하세요"
              value={src.text}
              onChange={(e) => modify({ text: e.target.value })}
            />
            <button
              className="outline full"
              onClick={() => {
                change({ l: [src] }, true);
                choose(0);
              }}
            >
              글자만 사용
            </button>
          </>
        ) : (
          <>
            <div className="source">
              {preview}
              <button title="레이어 편집" onClick={() => open("원본 편집")}>
                <Expand />
              </button>
            </div>
            <button
              className="upload full"
              onClick={() => upload.current?.click()}
            >
              <CloudUpload />
              이미지 업로드
            </button>
          </>
        )}
        <button className="between full" onClick={() => open("원본 편집")}>
          <span>
            <Layers />
            레이어 및 원본 편집
          </span>
          <ChevronRight />
        </button>
      </section>
      <section>
        <h2>
          모눈 크기{" "}
          <button onClick={() => lock(!locked)} title="비율 고정">
            {locked ? <Link2 /> : <Unlink />}
          </button>
        </h2>
        <div className="dimensions">
          <label>
            가로{" "}
            <Num
              v={w}
              change={(v) => resize(v, locked ? clamp((v * h) / w) : h)}
            />
          </label>{" "}
          ×{" "}
          <label>
            세로{" "}
            <Num
              v={h}
              change={(v) => resize(locked ? clamp((v * w) / h) : w, v)}
            />
          </label>
        </div>
      </section>
      <section>
        <h2>
          변환 설정{" "}
          <button title="변환 초기화" onClick={() => convert(options)}>
            <RefreshCcw />
          </button>
        </h2>
        <select
          value={o.mode}
          onChange={(e) => convert({ mode: +e.target.value })}
        >
          {modes.map((v, j) => (
            <option key={v} value={j}>
              {v}
            </option>
          ))}
        </select>
        {range(
          "흑백 임계값",
          o.threshold,
          (v) => convert({ threshold: v }),
          0,
          255,
        )}
        {range("밝기", o.brightness, (v) => convert({ brightness: v }), -100)}
        {range(
          "대비",
          o.contrast - 100,
          (v) => convert({ contrast: v + 100 }),
          -100,
        )}
      </section>
      {[
        ["도안 품질 보정", SlidersHorizontal],
        ["게이지 설정", Ruler],
        ["도안 편집", Grid2X2],
      ].map(([name, I]: any) => (
        <button className="fold" key={name} onClick={() => open(name)}>
          <I />
          {name}
          <ChevronRight />
        </button>
      ))}
    </aside>
  );
  const rightPanel = (
    <aside className="right">
      <section>
        <h2>
          <Timer />
          뜨개 카운터
          <button title="오른쪽 패널 닫기" onClick={() => R(false)}>
            <PanelRight />
          </button>
        </h2>
        {progress}
        {counter}
        {controls}
      </section>
      <section>
        <h2>
          <BookOpen />
          단별 설명서
          <button
            title="전체 설명서"
            onClick={() => {
              browse(Math.max(0, r - 1));
              open("단별 설명서");
            }}
          >
            <Expand />
          </button>
        </h2>
        <div className="between">
          <select value={mode} onChange={(e) => format(+e.target.value)}>
            {["약어 축약", "상세 약어", "모눈", "기호 도안"].map((v, j) => (
              <option key={v} value={j}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {Array.from({ length: Math.min(10, h + 1) }, (_, j) =>
          line(Math.max(0, Math.min(h - 9, r - 1)) + j),
        )}
        <button className="outline full" onClick={() => open("단별 설명서")}>
          전체 설명서 보기
        </button>
      </section>
    </aside>
  );
  const touchHead = (
    <div className="touchHead">
      <button onClick={home} title="프로젝트">
        <img src="/yarn.svg" />
      </button>
      <button className="projectTitle" onClick={() => open("프로젝트")}>
        <b>{a.name}</b>
        <ChevronDown />
      </button>
      <div className="grow" />
      <button
        title="실행 취소"
        disabled={!H.past.length}
        onClick={() => undo()}
      >
        <Undo2 />
      </button>
      <button
        title="다시 실행"
        disabled={!H.future.length}
        onClick={() => undo(true)}
      >
        <Redo2 />
      </button>
      <button title="내보내기" onClick={() => open("내보내기")}>
        <Download />
      </button>
    </div>
  );
  const touchBar = (
    <div className="touchBar">
      <button aria-label="소스" onClick={() => open("도안 소스")}>
        <Layers />
        <span>소스</span>
      </button>
      {viewPicker}
      <button title="보기 설정" onClick={() => open("보기 설정")}>
        <SlidersHorizontal />
      </button>
    </div>
  );
  const touchCounter = (
    <div className="touchCounter">
      <div className="between">
        <b className="rowTitle">
          {r ? "R" + r + " / " + h + " " + cur.arrow : "기초 사슬"}
        </b>
        <span>
          {cur.commands.slice(0, i).reduce((v, c) => v + c.made, 0) + cmd.made}{" "}
          / {cur.made}코
        </span>
        <div className="grow" />
        <strong style={{ color: "var(--sage)" }}>{t.percent}%</strong>
      </div>
      <div className="track">
        <div style={{ width: t.percent + "%" }} />
      </div>
      <div className="touchInstruction">
        <span className="chip">
          {s.abbr[cmd.k] || cmd.k}
          {cmd.skip || ""}
        </span>
        <button className="desc" onClick={() => open("단별 설명서")}>
          {r ? group.label : "사슬뜨기"}
          <small>
            {r
              ? cmd.rep + 1 + " / " + group.count + "회"
              : "기초 " + t.f + "코"}
          </small>
        </button>
      </div>
      {controls}
      <div className="padDetail">
        <h2>
          <BookOpen />
          단별 설명서
          <button onClick={() => open("단별 설명서")}>
            <Expand />
          </button>
        </h2>
        {Array.from({ length: Math.min(5, h + 1) }, (_, j) =>
          line(Math.max(0, Math.min(h - 4, r - 1)) + j, 0),
        )}
        <button className="outline full" onClick={() => open("단별 메모")}>
          <Bookmark />
          단별 메모
        </button>
      </div>
    </div>
  );
  const touchNav = (
    <div className="touchNav">
      {[Home, Grid3X3, BookOpen, Play, Settings2].map((I, j) => (
        <button
          key={j}
          className={j === 1 ? "active" : ""}
          onClick={() =>
            [
              home,
              () => open("도안 편집"),
              () => open("단별 설명서"),
              () => begin(true),
              () => open("설정"),
            ][j]()
          }
        >
          <I />
          {["홈", "도안", "설명서", "뜨개 작업", "설정"][j]}
        </button>
      ))}
    </div>
  );
  const head = (
    <header>
      <button className="brand" onClick={home}>
        <img src="/yarn.svg" />
        Stitch Studio
      </button>
      <i />
      <button title="프로젝트 열기" onClick={home}>
        <FolderOpen />
      </button>
      <button title="새 도안" onClick={() => open("새 도안 만들기")}>
        <Plus />
      </button>
      <button className="name" onClick={() => open("프로젝트")}>
        {a.name}
        <PencilLine />
      </button>
      <i />
      <button
        title="실행 취소"
        disabled={!H.past.length}
        onClick={() => undo()}
      >
        <Undo2 />
      </button>
      <button
        title="다시 실행"
        disabled={!H.future.length}
        onClick={() => undo(true)}
      >
        <Redo2 />
      </button>
      <button className="saved" title="저장" onClick={() => persist(a)}>
        <CloudCheck />
        {saved}
      </button>
      <div className="grow" />
      {settings}
      <button className="outline" onClick={() => begin(true)}>
        <Play />
        뜨개 작업
      </button>
      <button className="primary" onClick={() => open("내보내기")}>
        <Download />
        내보내기
      </button>
    </header>
  );
  return (
    <div
      className={work && dark ? "app dark" : "app"}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        files(e.dataTransfer.files);
      }}
    >
      {input}
      {work ? (
        <div
          className="work"
          style={{ fontSize: font, filter: "brightness(" + bright + "%)" }}
        >
          <header>
            <button onClick={() => begin(false)}>
              <ArrowLeft /> 편집
            </button>
            <b>{a.name}</b>
            <div className="grow" />
            <button onClick={() => run(!running)}>
              {running ? <Pause /> : <Play />}
              {time(a.seconds)}
            </button>
            <button
              disabled={!document.fullscreenEnabled}
              title={
                document.fullscreenEnabled
                  ? "전체 화면"
                  : "전체 화면 미지원 · 홈 화면에 추가해 주세요"
              }
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.()
              }
            >
              <Maximize />
            </button>
            <button onClick={() => open("작업 환경")}>
              <Settings2 />
            </button>
          </header>
          <div className="workbody">
            {progress}
            {counter}
            <div className="between">
              <button onClick={() => center(!closeup)}>
                <Scan />
                {closeup ? "전체 도안" : "현재 단"}
              </button>
              <button onClick={() => open("단별 메모")}>
                <Bookmark
                  fill={a.marks.includes(r) ? "currentColor" : "none"}
                />
                메모
              </button>
            </div>
            {board}
            {line(r, 0)}
            <div className="big">
              {t.percent === 100
                ? "완성!"
                : (s.abbr[cmd.k] || cmd.k) + (cmd.skip || "")}{" "}
              <small>
                {dictionary[cmd.k]} {cmd.into && "in " + cmd.into}
              </small>
            </div>
            <div>
              {group.label}　{cmd.rep + 1} / {group.count}회　·　다음{" "}
              {cur.commands[i + 1]?.k ?? (r < h ? "ch" : "끝")}
            </div>
            <div>{a.notes[r]}</div>
            <details>
              <summary>개별 명령과 완료 상태</summary>
              {line(r, 1)}
            </details>
          </div>
          {controls}
        </div>
      ) : (
        <>
          {head}
          {touchHead}
          <main>
            {left && leftPanel}
            <article>
              {touchBar}
              <nav>
                {!left && (
                  <button title="소스 열기" onClick={() => L(true)}>
                    <PanelLeft />
                  </button>
                )}
                {viewPicker}
                <div className="grow" />
                <button title="보기 설정" onClick={() => open("보기 설정")}>
                  <SlidersHorizontal />
                  보기
                  <ChevronDown />
                </button>
                {!right && (
                  <button title="정보 열기" onClick={() => R(true)}>
                    <PanelRight />
                  </button>
                )}
              </nav>
              <div className="workspace">{board}</div>
            </article>
            {touchCounter}
            {right && rightPanel}
          </main>
          {touchNav}
          <footer>
            <span>
              <Scan /> X {coord[0] + 1}　Y {h - coord[1]}
            </span>
            <i />
            <span>
              <Grid2X2 />
              {w} × {h}
            </span>
            <span>
              <em style={{ background: a.color }} />
              채움 {t.filled}
            </span>
            <span>
              <em />
              비움 {t.open}
            </span>
            <div className="grow" />
            {zoom}%<i />
            <span>
              <CloudCheck />
              {saved}
            </span>
          </footer>
          <div className="mobile">
            {[Home, Grid3X3, BookOpen, Play, Settings2].map((I, j) => (
              <button
                key={j}
                onClick={() =>
                  [
                    home,
                    () => {
                      R(false);
                      L(!left);
                    },
                    () => open("단별 설명서"),
                    () => begin(true),
                    () => open("설정"),
                  ][j]()
                }
              >
                <I />
                {["홈", "도안", "설명서", "뜨개 작업", "설정"][j]}
              </button>
            ))}
          </div>
        </>
      )}
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open("");
          }}
        >
          <div role="dialog">
            <h2>
              {modal}
              <button onClick={() => open("")}>
                <X />
              </button>
            </h2>
            {dialogs()}
          </div>
        </div>
      )}
      {pending && (
        <RevisionDialog
          old={a}
          next={pending}
          apply={(progress) => commitVersion({ ...pending, p: progress })}
          cancel={() => review(null)}
        />
      )}
      {message && <div className="toast">{message}</div>}
    </div>
  );
  function dialogs() {
    const btn = (name: string, fn: () => unknown, disabled = false) => (
      <button className="outline" key={name} disabled={disabled} onClick={fn}>
        {name}
      </button>
    );
    const field = (name: string, node: React.ReactNode) => (
      <label key={name} className="between">
        {name}
        {node}
      </label>
    );
    const opt = (v: string, arr: string[], fn: (s: string) => void) => (
      <select value={v} onChange={(e) => fn(e.target.value)}>
        {arr.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    );
    const actions = (names: string[], fn: (j: number) => void) => (
      <div className="actions">{names.map((n, j) => btn(n, () => fn(j)))}</div>
    );
    switch (modal) {
      case "도안 소스":
        return <div className="touchSource">{leftPanel}</div>;
      case "프로젝트":
        return (
          <>
            {field(
              "이름",
              <input
                value={a.name}
                onChange={(e) => patch({ name: e.target.value })}
              />,
            )}
            <p>{saved}</p>
            {btn("다른 이름으로 저장", saveAs)}
            {actions(["새 도안 만들기", "내 프로젝트", "내보내기"], (j) =>
              j === 1 ? home() : open(["새 도안 만들기", "", "내보내기"][j]),
            )}
          </>
        );
      case "내 프로젝트":
        return (
          <>
            <div className="actions">
              {btn("새 도안 만들기", () => open("새 도안 만들기"))}
              <label className="outline">
                JSON 복원
                <input
                  hidden
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    try {
                      const file = e.target.files?.[0];
                      if (file)
                        await load({
                          ...JSON.parse(await file.text()),
                          id:
                            crypto.randomUUID?.() ||
                            Date.now() + "-" + Math.random(),
                        });
                    } catch {
                      notify("JSON 파일을 확인하세요");
                    }
                  }}
                />
              </label>
            </div>
            {opt(filter, ["전체", "즐겨찾기", "작업 중", "완료"], filterBy)}
            {list.map((v) => {
              const total = totals(v.g, v.b, v.p);
              if (
                (filter === "즐겨찾기" && !v.fav) ||
                (filter === "작업 중" &&
                  (!total.done || total.percent === 100)) ||
                (filter === "완료" && total.percent !== 100)
              )
                return null;
              async function changeItem(q: Partial<Project>) {
                let n = { ...v, ...q, updated: Date.now() };
                await set(n.id, snapshot(n));
                if (a.id === n.id) update(n);
                listing(
                  (await values<Project>()).sort(
                    (a, b) => b.updated - a.updated,
                  ),
                );
              }
              return (
                <div className="item" key={v.id}>
                  <button onClick={() => load(v)}>
                    <img src={thumb(v.g)} />
                    <div>
                      <b>{v.name}</b>
                      <p>
                        {v.g[0].length} × {v.g.length} · {sizeOf(v)}
                      </p>
                      <p>
                        {v.p.r}단 · {total.percent}%
                      </p>
                      <small>{new Date(v.updated).toLocaleString()}</small>
                    </div>
                  </button>
                  <div className="actions">
                    <button
                      title="즐겨찾기"
                      onClick={() => changeItem({ fav: !v.fav })}
                    >
                      <Star fill={v.fav ? "#e4b560" : "none"} />
                    </button>
                    <button
                      title="이름 변경"
                      onClick={() => {
                        const name = prompt("이름", v.name);
                        if (name) changeItem({ name });
                      }}
                    >
                      <PencilLine />
                    </button>
                    <button
                      title="복제"
                      onClick={() =>
                        changeItem({
                          id:
                            crypto.randomUUID?.() ||
                            Date.now() + "-" + Math.random(),
                          name: v.name + " 복사",
                          created: Date.now(),
                        })
                      }
                    >
                      <Copy />
                    </button>
                    <button
                      title="삭제"
                      onClick={async () => {
                        if (confirm(v.name + " 프로젝트를 삭제할까요?")) {
                          await del(v.id);
                          const next = list.filter((x) => x.id !== v.id);
                          listing(next);
                          if (a.id === v.id)
                            load(next[0] || project("빈 도안"));
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        );
      case "새 도안 만들기":
        return (
          <>
            {actions(["빈 도안", "이미지로 시작", "글자로 시작"], async (j) => {
              const fresh = project("빈 도안");
              await load(fresh);
              if (j === 1) upload.current?.click();
              if (j === 2) {
                tabTo(1);
                L(true);
                if (matchMedia("(max-width:1240px), (pointer:coarse)").matches)
                  open("도안 소스");
              }
            })}
            <h3>샘플 도안</h3>
            <div className="samples">
              {samples.map((n) => (
                <button key={n} onClick={() => load(project(n))}>
                  <img src={thumb(render([sample(n)], 48, 48, options).g)} />
                  {n}
                </button>
              ))}
            </div>
          </>
        );
      case "원본 편집":
        return (
          <>
            <div className="original">
              {preview}
              <img src={thumb(g)} />
            </div>
            <select
              value={idx}
              onChange={(e) => {
                choose(+e.target.value);
                tabTo(+!!l[+e.target.value].text);
              }}
            >
              {l.map((z, j) => (
                <option key={j} value={j}>
                  {j + 1} · {z.text || z.name}
                </option>
              ))}
            </select>
            <div className="actions">
              <label className="outline">
                이미지 추가
                <input
                  hidden
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => files(e.target.files, true)}
                />
              </label>
              {btn("문자 추가", () => {
                choose(l.length);
                tabTo(1);
                change(
                  { l: [...l, { ...layer, name: "문자", text: "가" }] },
                  true,
                );
              })}
              {btn(
                "삭제",
                () => {
                  change({ l: l.filter((_, j) => j !== idx) }, true);
                  choose(0);
                  tabTo(0);
                },
                l.length === 1,
              )}
              {btn("중앙 정렬", () => modify({ x: 0, y: 0 }))}
            </div>
            {(src.text || src.name === "문자" || tab === 1) && (
              <>
                <textarea
                  value={src.text}
                  onChange={(e) => modify({ text: e.target.value })}
                />
                {field(
                  "글꼴",
                  opt(
                    src.font,
                    [
                      ...new Set([
                        "Noto Sans KR Variable",
                        "serif",
                        "Arial",
                        "monospace",
                        "cursive",
                        src.font,
                      ]),
                    ],
                    (font) => modify({ font }),
                  ),
                )}
                {field(
                  "정렬",
                  opt(src.align, ["left", "center", "right"], (align) =>
                    modify({ align }),
                  ),
                )}
                <label>
                  글꼴 업로드{" "}
                  <input
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    onChange={async (e) => {
                      let f = e.target.files?.[0];
                      if (f) {
                        try {
                          let q = {
                            ...src,
                            font: "Custom" + Date.now(),
                            fontData: await fileData(f),
                          };
                          await loadFont(q);
                          modify(q);
                        } catch {
                          notify("글꼴을 읽을 수 없습니다");
                        }
                      }
                    }}
                  />
                </label>
                {range(
                  "굵기",
                  src.weight,
                  (weight) => modify({ weight }),
                  100,
                  900,
                )}
                {range(
                  "자간",
                  src.spacing,
                  (spacing) => modify({ spacing }),
                  -5,
                  24,
                )}
                {range(
                  "행간",
                  src.leading,
                  (leading) => modify({ leading }),
                  60,
                  240,
                )}
                {range(
                  "곡선",
                  src.curve,
                  (curve) => modify({ curve }),
                  -200,
                  200,
                )}
              </>
            )}
            {range("크기 (%)", src.scale, (scale) => modify({ scale }), 1, 300)}
            {range("가로 위치", src.x, (x) => modify({ x }), -100)}
            {range("세로 위치", src.y, (y) => modify({ y }), -100)}
            {range("회전", src.angle, (angle) => modify({ angle }), -180, 180)}
            {src.src &&
              range(
                "가장자리 자르기 (%)",
                src.crop,
                (crop) => modify({ crop }),
                0,
                49,
              )}
            {check("좌우 반전", src.flipX, (flipX) => modify({ flipX }))}
            {check("상하 반전", src.flipY, (flipY) => modify({ flipY }))}
            <p>
              원본을 바꾸면 모눈을 다시 생성합니다. 이전 도안은 실행 취소로
              복원할 수 있습니다.
            </p>
          </>
        );
      case "도안 품질 보정":
        return (
          <>
            <div className="original">
              {preview}
              <img src={thumb(g)} />
            </div>
            {range(
              "여백",
              o.pad,
              (pad) => convert({ pad }),
              0,
              Math.floor(Math.min(w, h) / 2),
            )}
            {range("단순화", o.blur, (blur) => convert({ blur }), 0, 8)}
            {range("획 · 윤곽 확장", o.bold, (bold) => convert({ bold }), 0, 5)}
            {(
              ["keep", "remove", "thin", "clean", "bridge", "sym"] as const
            ).map((k, j) =>
              check(
                [
                  "원본 비율 유지",
                  "밝은 배경 제거",
                  "얇은 획 보존",
                  "고립된 모눈 제거",
                  "끊어진 선 연결",
                  "좌우 대칭",
                ][j],
                o[k],
                (v) => convert({ [k]: v }),
              ),
            )}
            <div className="samples">
              {modes.map((name, mode) => (
                <button key={name} onClick={() => convert({ mode })}>
                  <img
                    src={thumb(
                      render(
                        l,
                        w,
                        h,
                        { ...o, mode },
                        gauge.x ? gauge.y / gauge.x : 1,
                      ).g,
                    )}
                  />
                  {name}
                </button>
              ))}
            </div>
          </>
        );
      case "보기 설정":
        return (
          <>
            {viewPicker}
            {field(
              "강조 격자",
              opt(String(span), ["5", "10"], (v) => interval(+v)),
            )}
            {field(
              "채움 색상",
              <input
                type="color"
                value={a.color}
                onChange={(e) => patch({ color: e.target.value })}
              />,
            )}
          </>
        );
      case "도안 편집": {
        let box: Box = sel || [0, 0, w, h],
          [x, y, m, n] = box,
          area = crop(g, box);
        function commit(q: Grid) {
          if (q.length > 600 || q[0].length > 600)
            return notify("최대 600 × 600칸입니다.");
          edit(q);
          open("");
        }
        return (
          <>
            <p>
              {sel ? "선택 영역" : "전체 도안"} · {m} × {n}
            </p>
            {actions(tools, (j) => {
              setTool(j);
              open("");
            })}
            {actions(
              [
                "좌우 반전",
                "상하 반전",
                "채움 반전",
                "비우기",
                "잘라내기",
                "복사",
                "선택 해제",
              ],
              (j) => {
                if (j === 6) {
                  select(null);
                  open("");
                  return;
                }
                if (j === 5) {
                  copy(area);
                  notify("복사했습니다");
                  open("");
                  return;
                }
                if (j === 4) return commit(area);
                commit(
                  paste(
                    g,
                    [
                      area.map((z) => z.slice().reverse()),
                      area.slice().reverse(),
                      area.map((z) => z.map((i) => 1 - i)),
                      grid(m, n),
                    ][j],
                    x,
                    y,
                  ),
                );
              },
            )}
            {btn(
              "붙여넣기",
              () => clip && commit(paste(g, clip, ...coord)),
              !clip,
            )}
            {actions(["행 추가", "열 추가", "행 삭제", "열 삭제"], (j) => {
              const [u, v] = coord;
              if (j === 0)
                commit([...g.slice(0, v), grid(w, 1)[0], ...g.slice(v)]);
              if (j === 1)
                commit(g.map((q) => [...q.slice(0, u), 0, ...q.slice(u)]));
              if (j === 2 && h > 1) commit(g.filter((_, i) => i !== v));
              if (j === 3 && w > 1)
                commit(g.map((q) => q.filter((_, i) => i !== u)));
            })}
            {actions(["여백 추가", "반복 배치", "전체 이동"], (j) => {
              let d = +(
                prompt(
                  ["모든 가장자리 여백", "가로 반복 횟수", "가로 이동량"][j],
                  "1",
                ) || 0
              );
              if (!Number.isInteger(d) || Math.abs(d) > 600) return;
              if (j === 0) {
                if (d > 0 && Math.max(w, h) + 2 * d <= 600)
                  commit(paste(grid(w + 2 * d, h + 2 * d), g, d, d));
                return;
              }
              let f = +(
                prompt(j === 1 ? "세로 반복 횟수" : "세로 이동량", "1") || 0
              );
              if (!Number.isInteger(f)) return;
              if (j === 2) commit(paste(grid(w, h), g, d, f));
              else if (d > 0 && f > 0 && w * d <= 600 && h * f <= 600)
                commit(grid(w * d, h * f, (x, y) => g[y % h][x % w]));
              else notify("최대 600 × 600칸입니다.");
            })}
            <p>
              영역을 드래그해 선택한 뒤 영역 이동 도구로 옮기세요. 행·열 편집은
              마지막 좌표를 사용합니다.
            </p>
          </>
        );
      }
      case "게이지 설정": {
        const [x, y, u, v] = measure,
          types = [
            "10cm당 모눈 · 단",
            "10cm당 코 · 단",
            "한 칸의 길이 (cm)",
            "샘플 모눈 · 단과 실측 길이",
            "목표 완성 길이 (cm)",
          ];
        let dx = [10 / x, (10 * (b.inside + 1)) / x, x, u / x, x / w][gm],
          dy = [10 / y, 10 / y, y, v / y, y / h][gm];
        return (
          <>
            <b>현재 {sizeOf(a)}</b>
            {gauge.x > 0 && check("게이지 비율로 표시", actual, ratioView)}
            {opt(types[gm], types, (v) => gmode(types.indexOf(v)))}
            {["가로", "세로", "실측 가로 cm", "실측 세로 cm"]
              .slice(0, gm === 3 ? 4 : 2)
              .map((name, j) =>
                field(
                  name,
                  <Num
                    v={measure[j]}
                    min={0}
                    max={10000}
                    step={0.01}
                    change={(v) =>
                      measureTo(measure.map((m, k) => (k === j ? v : m)))
                    }
                  />,
                ),
              )}
            {x > 0 && y > 0 && dx > 0 && dy > 0 ? (
              <>
                <p>
                  한 칸 {dx.toFixed(3)} × {dy.toFixed(3)} cm · 완성{" "}
                  {(w * dx).toFixed(1)} × {(h * dy).toFixed(1)} cm
                </p>
                {actions(
                  ["크기 계산만 적용", "비율 보정 후 다시 생성"],
                  (j) => {
                    const gaugeNext = { ...gauge, x: dx, y: dy };
                    if (j) {
                      const height = correctedRows(h, gauge, gaugeNext);
                      if (
                        !t.done &&
                        !confirm(
                          w +
                            " × " +
                            height +
                            "칸으로 원본에서 다시 생성할까요?",
                        )
                      )
                        return;
                      change({ gauge: gaugeNext, g: grid(w, height) }, true);
                    } else patch({ gauge: gaugeNext });
                    open("");
                  },
                )}
              </>
            ) : (
              <p>가로와 세로에 양수를 입력하세요.</p>
            )}
            {field(
              "실 종류 · 굵기",
              <input
                value={gauge.yarn}
                onChange={(e) =>
                  patch({ gauge: { ...gauge, yarn: e.target.value } })
                }
              />,
            )}
            {field(
              "바늘 호수",
              <input
                value={gauge.hook}
                onChange={(e) =>
                  patch({ gauge: { ...gauge, hook: e.target.value } })
                }
              />,
            )}
            {btn("게이지 지우기", () =>
              patch({ gauge: { ...gauge, x: 0, y: 0 } }),
            )}
          </>
        );
      }
      case "설정":
        return (
          <>
            {actions(
              [
                "뜨개 규칙",
                "약어 관리",
                "게이지 설정",
                "작업 환경",
                "내 프로젝트",
                "내보내기",
              ],
              (j) =>
                j === 4
                  ? home()
                  : open(
                      [
                        "뜨개 규칙",
                        "약어 관리",
                        "게이지 설정",
                        "작업 환경",
                        "",
                        "내보내기",
                      ][j],
                    ),
            )}
            <p>카운터의 완료 버튼을 길게 누르면 직전 완료를 취소합니다.</p>
            <h3>단축키</h3>
            <p>
              P 연필 · E 지우개 · F 채우기 · S 선택 · H 화면 이동 · V 위치 확인
            </p>
            <p>
              Ctrl / ⌘ + Z 실행 취소 · Shift + Z 다시 실행 · C 복사 · V 붙여넣기
              · S 저장
            </p>
            <p>
              프로젝트는 현재 브라우저에 저장됩니다. 다른 기기로 옮길 때는
              JSON을 사용하세요.
            </p>
          </>
        );
      case "뜨개 규칙": {
        function rules(q: Partial<typeof b>) {
          change({ b: { ...b, ...q } });
        }
        return (
          <>
            {field(
              "기둥 종류",
              opt(b.post, ["sc", "hdc", "dc", "tr"], (post) =>
                rules({
                  post,
                  rise: ["sc", "hdc", "dc", "tr"].indexOf(post) + 1,
                }),
              ),
            )}
            {field(
              "기초 모눈 내부 코",
              <Num
                v={b.inside}
                max={10}
                change={(inside) => rules({ inside })}
              />,
            )}
            {field(
              "빈 모눈 사슬 수",
              <Num
                v={b.chains}
                max={10}
                change={(chains) => rules({ chains })}
              />,
            )}
            {field(
              "채움 내부 코",
              <Num v={b.solid} max={10} change={(solid) => rules({ solid })} />,
            )}
            <p>
              경계 기둥은 공유합니다. 이전 단의 내부 코가 남으면 건너뛰고,
              부족하면 마지막 내부 코에 더 뜹니다. 폭이 다르면 편물이 늘거나 줄
              수 있습니다.
            </p>
            {field(
              "기둥코",
              <Num v={b.rise} max={10} change={(rise) => rules({ rise })} />,
            )}
            {(
              [
                "counts",
                "base",
                "space",
                "left",
                "reverse",
                "turn",
                "finish",
              ] as const
            ).map((k, j) =>
              check(
                [
                  "기둥코가 첫 기둥을 대신함",
                  "별도 바탕단 위에서 시작 (+1코, 바탕단 별도 작업)",
                  "사슬 공간에 뜨기",
                  "왼손잡이",
                  "첫 단 방향 반대로",
                  "왕복뜨기 (해제 시 매 단 실 재연결)",
                  "마지막 빼뜨기",
                ][j],
                b[k],
                (v) => rules({ [k]: v }),
              ),
            )}
            <p>
              기초 ch{t.f} 후 기둥 ch{b.rise} · 1단 {row(g, b, 1).arrow}
            </p>
            {btn("기본값", () => rules(rule))}
            {btn("프리셋 저장", () => {
              let name = prompt("이름");
              if (name) {
                let q = { ...presets, [name]: b };
                preset(q);
                prefsStorage.presets = JSON.stringify(q);
              }
            })}
            {Object.entries(presets).map(([name, q]) =>
              btn(name, () => rules(q)),
            )}
          </>
        );
      }
      case "약어 관리":
        return (
          <>
            {check("횟수 먼저 표기 (3dc)", s.prefix, (prefix) =>
              patch({ s: { ...s, prefix } }),
            )}
            {Object.entries(dictionary).map(([k, v]) =>
              field(
                v,
                <input
                  placeholder={k}
                  value={s.abbr[k] || ""}
                  onChange={(e) =>
                    patch({
                      s: { ...s, abbr: { ...s.abbr, [k]: e.target.value } },
                    })
                  }
                />,
              ),
            )}
          </>
        );
      case "단별 설명서":
        return (
          <>
            {opt(
              ["약어 축약", "상세 약어", "모눈", "기호 도안"][mode],
              ["약어 축약", "상세 약어", "모눈", "기호 도안"],
              (v) =>
                format(
                  ["약어 축약", "상세 약어", "모눈", "기호 도안"].indexOf(v),
                ),
            )}
            <div className="between">
              {btn("이전", () => browse(Math.max(0, page - 10)), !page)}
              <Num v={page} min={0} max={h} change={browse} />
              {btn("다음", () => browse(Math.min(h, page + 10)), page + 10 > h)}
            </div>
            {Array.from({ length: Math.min(10, h - page + 1) }, (_, j) => (
              <div key={j}>
                {line(page + j)}
                <small>
                  {row(g, b, page + j).made}코 · {a.notes[page + j]}
                </small>
              </div>
            ))}
          </>
        );
      case "단 이동":
        return (
          <RowPicker
            p={p}
            height={h}
            go={(n) => {
              if (n !== r) go(n, Math.max(0, p.done[n]?.indexOf("0") ?? 0));
              open("");
            }}
          />
        );
      case "작업 환경":
        return (
          <>
            {check("다크 모드", dark, night)}
            {range("글자 크기", font, fontsize, 14, 32)}
            {range("화면 밝기", bright, brightness, 40)}
            {navigator.wakeLock
              ? check("화면 켜 두기", wake, awake)
              : "브라우저에서 화면 켜기를 지원하지 않습니다."}
            {check("반복 및 단 완료 알림", sound, beep)}
            {Speech
              ? check("한국어 음성 인식", voice, speak)
              : "이 브라우저는 음성 인식을 지원하지 않습니다."}
            <p>다음 · 한 코 · 한 칸 · 다음 단 · 취소</p>
            {field(
              "키보드 · HID 페달 (+1코)",
              <input
                readOnly
                value={key === " " ? "Space" : key}
                onKeyDown={(e) => {
                  e.preventDefault();
                  prefsStorage.pedal = e.key;
                  bind(e.key);
                }}
              />,
            )}
            <p>
              입력란에서 사용할 키를 누르세요. 키 입력으로 인식되는 페달을
              지원합니다.
            </p>
          </>
        );
      case "단별 메모":
        return (
          <>
            {check(r + "단 북마크", a.marks.includes(r), (v) =>
              patch({
                marks: v ? [...a.marks, r] : a.marks.filter((x) => x !== r),
              }),
            )}
            <textarea
              placeholder="실 교체, 색상, 작업 메모"
              value={a.notes[r] || ""}
              onChange={(e) =>
                patch({ notes: { ...a.notes, [r]: e.target.value } })
              }
            />
            <div className="actions">
              {a.marks.map((n) => btn(n + "단", () => go(n)))}
            </div>
          </>
        );
      case "내보내기":
        return <Export a={a} raw={raw} size={sizeOf(a)} />;
    }
  }
}
async function init() {
  let a: Project | undefined;
  try {
    if (prefsStorage.last) a = await get<Project>(prefsStorage.last);
    if (a) {
      validate(a);
      await Promise.all(a.l.map(prepare));
    }
  } catch {
    a = undefined;
  }
  createRoot(document.getElementById("root")!).render(
    <App initial={a ? snapshot(a) : project()} />,
  );
}
init();
if (
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("/sw.js");
