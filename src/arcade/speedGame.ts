import {
  emptyType,
  typeText,
  textComplete,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { applyInput, isEraseInput, type InputAction } from "./inputAction";
import { arcadeMatchesAny } from "./match";
import { pickWord, type GameWord } from "./words";

// 스피드런 — 단어 하나씩 순차 제시, 제한 시간 안에 최대한 많이·빠르게.
export const SPEED_DURATION = 40000;
const maxLenFor = (lang: Lang): number => (lang === "en" ? 6 : 4);

export interface SpeedState {
  lang: Lang;
  word: GameWord;
  typed: TypeState;
  score: number;
  lastPoints: number;
  cleared: number;
  combo: number;
  maxCombo: number;
  timeLeftMs: number;
  status: "playing" | "over";
  shake: number;
  fxSeq: number;
}

export type SpeedAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

export function initSpeed(lang: Lang): SpeedState {
  return {
    lang,
    word: pickWord(lang, maxLenFor(lang)),
    typed: emptyType(lang),
    score: 0,
    lastPoints: 0,
    cleared: 0,
    combo: 0,
    maxCombo: 0,
    timeLeftMs: SPEED_DURATION,
    status: "playing",
    shake: 0,
    fxSeq: 0,
  };
}

export function speedReducer(s: SpeedState, a: SpeedAction): SpeedState {
  if (a.t === "reset") return initSpeed(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const timeLeftMs = s.timeLeftMs - a.dt;
    if (timeLeftMs <= 0) return { ...s, timeLeftMs: 0, status: "over" };
    return { ...s, timeLeftMs };
  }

  if (s.status !== "playing") return s;

  if (isEraseInput(a)) {
    return { ...s, typed: applyInput(s.typed, a) };
  }

  const nextTyped = applyInput(s.typed, a);
  if (nextTyped === s.typed) return s;
  const txt = typeText(nextTyped);

  if (textComplete(txt, s.word.text, s.lang)) {
    const combo = s.combo + 1;
    const points = Array.from(s.word.text).length * 10 + Math.min(combo, 20) * 3;
    return {
      ...s,
      word: pickWord(s.lang, maxLenFor(s.lang), new Set([s.word.text])),
      typed: emptyType(s.lang),
      score: s.score + points,
      lastPoints: points,
      cleared: s.cleared + 1,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      fxSeq: s.fxSeq + 1,
    };
  }

  if (arcadeMatchesAny(nextTyped, [s.word.text])) {
    return { ...s, typed: nextTyped };
  }

  // 오타 — 이전 정상 입력은 유지(틀린 1타만 거부) + 콤보 리셋
  return { ...s, typed: s.typed, combo: 0, shake: s.shake + 1 };
}
