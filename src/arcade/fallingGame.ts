import {
  emptyType,
  typeText,
  textPrefixMatches,
  textComplete,
  correctCells,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { applyInput, isEraseInput, type InputAction } from "./inputAction";
import { arcadeMatchesAny } from "./match";
import { pickWord, type GameWord } from "./words";

// 별똥별(낙하 단어 격추) 게임의 순수 상태 머신.
export const FIELD_H = 440;
const START_LIVES = 5;

export interface Faller {
  id: number;
  word: GameWord;
  xPct: number;
  y: number;
}

export interface KillFx {
  id: number;
  xPct: number;
  y: number;
  text: string;
  points: number;
  combo: number;
}

export interface FallingState {
  lang: Lang;
  fallers: Faller[];
  typed: TypeState;
  score: number;
  combo: number;
  maxCombo: number;
  lives: number;
  level: number;
  elapsedMs: number;
  spawnTimer: number;
  nextId: number;
  status: "playing" | "over";
  fx: KillFx | null;
  shake: number;
}

export type FallingAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

export function initFalling(lang: Lang): FallingState {
  return {
    lang,
    fallers: [],
    typed: emptyType(lang),
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: START_LIVES,
    level: 1,
    elapsedMs: 0,
    spawnTimer: 500,
    nextId: 1,
    status: "playing",
    fx: null,
    shake: 0,
  };
}

const fallSpeed = (level: number): number => 0.028 + level * 0.007;
const spawnInterval = (level: number): number => Math.max(2000 - level * 150, 850);
const maxLen = (lang: Lang, level: number): number =>
  lang === "en" ? Math.min(3 + level, 7) : Math.min(2 + Math.floor(level / 2), 4);
const scoreFor = (w: GameWord, level: number, combo: number): number =>
  Array.from(w.text).length * 10 + level * 5 + Math.min(combo, 15) * 4;

function spawn(s: FallingState, existing: readonly Faller[]): Faller {
  const exclude = new Set(existing.map((f) => f.word.text));
  return {
    id: s.nextId,
    word: pickWord(s.lang, maxLen(s.lang, s.level), exclude),
    xPct: 12 + Math.random() * 72,
    y: 0,
  };
}

export function fallingReducer(s: FallingState, a: FallingAction): FallingState {
  if (a.t === "reset") return initFalling(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const elapsedMs = s.elapsedMs + a.dt;
    const level = 1 + Math.floor(elapsedMs / 18000);
    const speed = fallSpeed(level);

    const moved = s.fallers.map((f) => ({ ...f, y: f.y + speed * a.dt }));
    const landed = moved.filter((f) => f.y >= FIELD_H);
    let fallers = moved.filter((f) => f.y < FIELD_H);
    const lives = s.lives - landed.length;
    const shake = s.shake + (landed.length > 0 ? 1 : 0);
    const combo = landed.length > 0 ? 0 : s.combo;

    let typed = s.typed;
    const cur = typeText(s.typed);
    if (cur && landed.some((f) => textPrefixMatches(cur, f.word.text, s.lang))) typed = emptyType(s.lang);

    let spawnTimer = s.spawnTimer - a.dt;
    let nextId = s.nextId;
    if (spawnTimer <= 0) {
      spawnTimer += spawnInterval(level);
      fallers = [...fallers, spawn({ ...s, level }, fallers)];
      nextId += 1;
    }

    const status = lives <= 0 ? "over" : "playing";
    return { ...s, fallers, lives, level, combo, elapsedMs, spawnTimer, nextId, typed, status, shake, fx: null };
  }

  if (s.status !== "playing") return s;

  if (isEraseInput(a)) {
    return { ...s, typed: applyInput(s.typed, a) };
  }

  const nextTyped = applyInput(s.typed, a);
  if (nextTyped === s.typed) return s;
  const txt = typeText(nextTyped);

  // 완성 → 격추 + 콤보 보너스
  const hit = s.fallers.find((f) => textComplete(txt, f.word.text, s.lang));
  if (hit) {
    const combo = s.combo + 1;
    const points = scoreFor(hit.word, s.level, combo);
    return {
      ...s,
      fallers: s.fallers.filter((f) => f.id !== hit.id),
      typed: emptyType(s.lang),
      score: s.score + points,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      fx: { id: hit.id, xPct: hit.xPct, y: hit.y, text: hit.word.text, points, combo },
    };
  }

  // 접두 매칭(천지인 유예 포함) → 계속 입력
  if (arcadeMatchesAny(nextTyped, s.fallers.map((f) => f.word.text))) {
    return { ...s, typed: nextTyped, fx: null };
  }

  // 오타 — 이전 정상 입력은 유지(틀린 1타만 거부) + 콤보 리셋
  return { ...s, typed: s.typed, combo: 0, shake: s.shake + 1, fx: null };
}

export { textPrefixMatches, typeText, correctCells };
