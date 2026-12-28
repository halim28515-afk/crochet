import { PatternReader, ImportPattern } from "./PatternReader";
import { isPattern, type Pattern, round } from "./pattern";
import { restorePattern } from "./patternFile";
type Entry = Project | Pattern;
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  FolderOpen,
  Star,
  Trash2,
  Copy,
  PencilLine,
  Download,
  ChevronRight,
} from "lucide-react";
import { values, set, del } from "idb-keyval";
import { project, snapshot, type Project } from "./model";
import { totals } from "./engine";
import { thumb } from "./source";
import { saveFile } from "./export";
import "./projects.css";

export async function backup(v: Entry) {
  saveFile(
    v.name + ".json",
    new Blob([JSON.stringify(isPattern(v) ? v : snapshot(v))], {
      type: "application/json",
    }),
  );
}
export function Projects({
  load,
  create,
  notify,
  sizeOf,
}: {
  load: (v: Project) => Promise<void>;
  create: () => void;
  notify: (msg: string) => void;
  sizeOf: (v: Project) => string;
}) {
  const [items, list] = useState<Entry[] | null>(null);
  const [reader, read] = useState<Pattern | null>(null),
    [importing, showImport] = useState(false);
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") showImport(false);
    }
    if (importing) window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [importing]);
  function openPattern(v: Pattern) {
    showImport(false);
    read(v);
  }

  const [filter, choose] = useState("전체");
  const samples = useMemo(
    () =>
      ["장미", "나비", "하트", "꽃", "고양이", "별"].map((name) => ({
        name,
        url: thumb(project(name).g),
      })),
    [],
  );
  async function refresh() {
    try {
      list((await values<Entry>()).sort((a, b) => b.updated - a.updated));
    } catch {
      list([]);
      notify("브라우저 저장 공간에 접근할 수 없습니다.");
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function store(v: Entry) {
    try {
      await set(v.id, {
        ...(isPattern(v) ? v : snapshot(v)),
        updated: Date.now(),
      });
      await refresh();
    } catch {
      notify("프로젝트를 저장하지 못했습니다.");
    }
  }
  const shown = items
    ?.map((v) => ({
      v,
      t: isPattern(v)
        ? {
            done: Object.keys(v.progress.rounds).length,
            percent: v.progress.finished ? 100 : 0,
          }
        : totals(v.g, v.b, v.p),
    }))
    .filter(
      ({ v, t }) =>
        filter === "전체" ||
        (filter === "즐겨찾기"
          ? v.fav
          : filter === "완료"
            ? t.percent === 100
            : t.done > 0 && t.percent < 100),
    );
  if (reader)
    return (
      <PatternReader
        initial={reader}
        home={async () => {
          await refresh();
          read(null);
          choose("전체");
        }}
      />
    );
  return (
    <div className="library">
      {importing && (
        <ImportPattern open={openPattern} close={() => showImport(false)} />
      )}
      <div className="libHead">
        <div>
          <div className="brand">
            <img src="/yarn.svg" />
            Stitch Studio
          </div>
          <label className="restore">
            <FolderOpen /> JSON 복원
            <input
              hidden
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const restored = {
                    ...JSON.parse(await f.text()),
                    id:
                      crypto.randomUUID?.() || Date.now() + "-" + Math.random(),
                  };
                  if (isPattern(restored))
                    openPattern(await restorePattern(restored));
                  else await load(restored);
                } catch {
                  notify("JSON 파일을 확인하세요");
                }
              }}
            />
          </label>
        </div>
      </div>
      <div className="libBody">
        <div className="between">
          <h1>내 프로젝트</h1>
          <div className="libStart">
            <button className="primary" onClick={create}>
              <Plus />새 도안 만들기
            </button>
            <button className="outline" onClick={() => showImport(true)}>
              <FolderOpen />
              기존 도안 불러오기
            </button>
          </div>
        </div>
        {items === null ? (
          <p>불러오는 중…</p>
        ) : items.length === 0 ? (
          <div className="emptyProjects">
            <GridStart create={create} />
          </div>
        ) : (
          <>
            <div className="libFilters">
              {["전체", "작업 중", "완료", "즐겨찾기"].map((k) => (
                <button
                  key={k}
                  className={k === filter ? "active" : ""}
                  onClick={() => choose(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="libGrid">
              {shown?.map(({ v, t }) => (
                <div className="libItem" key={v.id}>
                  <button
                    className="openProject"
                    onClick={() => (isPattern(v) ? openPattern(v) : load(v))}
                  >
                    <div className="chartThumb">
                      <img src={isPattern(v) ? v.thumbnail : thumb(v.g)} />
                    </div>
                    <b>{v.name}</b>
                    {isPattern(v) ? (
                      <>
                        <small>
                          기호 도안 ·{" "}
                          {v.file.startsWith("data:application/pdf;")
                            ? "PDF"
                            : "사진"}{" "}
                          · {v.progress.page} / {v.pages}페이지
                        </small>
                        <div className="between">
                          <span>
                            {v.progress.row}단 · {round(v.progress).count}코
                          </span>
                          <strong>
                            {v.progress.finished ? "완료" : "이어하기"}
                          </strong>
                        </div>
                      </>
                    ) : (
                      <>
                        {" "}
                        <small>
                          {v.g[0].length} × {v.g.length} · {sizeOf(v)}
                        </small>
                        <div className="between">
                          <span>{v.p.r ? v.p.r + "단" : "기초 사슬"}</span>
                          <strong>{t.percent}%</strong>
                        </div>
                        <div className="track">
                          <div style={{ width: t.percent + "%" }} />
                        </div>
                      </>
                    )}
                    <small>{new Date(v.updated).toLocaleString("ko-KR")}</small>
                  </button>
                  <div className="libActions">
                    <button
                      title="즐겨찾기"
                      onClick={() => store({ ...v, fav: !v.fav })}
                    >
                      <Star fill={v.fav ? "#e4b560" : "none"} />
                    </button>
                    <button
                      title="이름 변경"
                      onClick={() => {
                        const name = prompt("이름", v.name)?.trim();
                        if (name) store({ ...v, name });
                      }}
                    >
                      <PencilLine />
                    </button>
                    <button
                      title="복제"
                      onClick={() =>
                        store({
                          ...v,
                          id: project("빈 도안").id,
                          created: Date.now(),
                          name: v.name + " 복사",
                        })
                      }
                    >
                      <Copy />
                    </button>
                    <button title="JSON 백업" onClick={() => backup(v)}>
                      <Download />
                    </button>
                    <button
                      title="삭제"
                      onClick={async () => {
                        if (confirm(v.name + " 프로젝트를 삭제할까요?")) {
                          await del(v.id);
                          await refresh();
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {shown?.length === 0 && <p>이 조건에 맞는 프로젝트가 없습니다.</p>}
          </>
        )}
        <div className="between sampleHead">
          <h2>샘플로 시작하기</h2>
          <button onClick={create}>
            전체 보기
            <ChevronRight />
          </button>
        </div>
        <div className="libGrid templates">
          {samples.map(({ name, url }) => (
            <button key={name} onClick={() => load(project(name))}>
              <div className="chartThumb">
                <img src={url} />
              </div>
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
function GridStart({ create }: { create: () => void }) {
  return (
    <button onClick={create}>
      <div>
        <Plus />
      </div>
      <b>첫 도안을 만들어 보세요</b>
      <small>이미지나 글자를 불러오거나 빈 도안으로 시작할 수 있어요.</small>
    </button>
  );
}
