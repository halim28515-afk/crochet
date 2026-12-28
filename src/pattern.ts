export type Pin = { page: number; x: number; y: number };
export type Round = { count: number; note: string; done: boolean; pin?: Pin };
export type Tracker = {
  row: number;
  page: number;
  rounds: Record<number, Round>;
  colors?: (Pin & { kind: string; radius: number })[];
  finished: boolean;
};
export type Pattern = {
  kind: "pattern";
  id: string;
  name: string;
  created: number;
  updated: number;
  fav: boolean;
  file: string;
  pages: number;
  thumbnail: string;
  zoom: number;
  guide: "점" | "가로선" | "세로선";
  progress: Tracker;
};
export const emptyRound: Round = { count: 0, note: "", done: false };
export const initialTracker = (): Tracker => ({
  row: 1,
  page: 1,
  rounds: {},
  finished: false,
});
export const isPattern = (value: unknown): value is Pattern =>
  !!value &&
  typeof value === "object" &&
  "kind" in value &&
  value.kind === "pattern";
export function round(t: Tracker) {
  return t.rounds[t.row] ?? emptyRound;
}
export function mark(t: Tracker, change: Partial<Round>): Tracker {
  return { ...t, rounds: { ...t.rounds, [t.row]: { ...round(t), ...change } } };
}
export function moveTo(t: Tracker, row: number): Tracker {
  if (!Number.isSafeInteger(row) || row < 1 || row > 9999) return t;
  return { ...t, row, page: t.rounds[row]?.pin?.page ?? t.page };
}
export function step(
  t: Tracker,
  action: "one" | "row" | "finish" | "resume",
): Tracker {
  if (action === "resume") return { ...t, finished: false };
  if (t.finished) return t;
  if (action === "one") return mark(t, { count: round(t).count + 1 });
  const next = mark(t, { done: true });
  if (action === "finish" || t.row === 9999) return { ...next, finished: true };
  return moveTo(next, t.row + 1);
}
