import {
  emptyType,
  typeText,
  textComplete,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { applyInput, isClearInput, isEraseInput, type InputAction } from "./inputAction";
import { arcadeMatchesAny } from "./match";
import { pickWord, type GameWord } from "./words";
import {
  calcArcadeScore,
  emptyStats,
  feverTierOf,
  jamoKeyCount,
  type ArcadeStats,
  type FxEvent,
  type WordKind,
} from "./arcadeCore";

// 스피드런 — 단어 하나씩 순차 제시 + NEXT×2 프리뷰 큐, 40초 스프린트.
// 3-모델 다수결 확정: 40초 공정 기록 비교를 위해 시간 추가(+3s)는 적용하지 않고 ⭐골드만 등장.
export const SPEED_DURATION = 40000;

export interface QueuedWord {
  word: GameWord;
  kind: WordKind;
}

export interface SpeedState {
  lang: Lang;
  word: GameWord;
  wordKind: WordKind;
  queue: QueuedWord[];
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
  fxEvents: FxEvent[];
  wordDirty: boolean;
  stats: ArcadeStats;
}

export type SpeedAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

function lenRangeFor(lang: Lang, cleared: number): { min: number; max: number } {
  if (lang === "en") {
    if (cleared < 6) return { min: 3, max: 5 };
    if (cleared < 14) return { min: 4, max: 6 };
    return { min: 4, max: 8 };
  }
  if (cleared < 6) return { min: 2, max: 2 };
  if (cleared < 14) return { min: 2, max: 3 };
  return { min: 2, max: 4 };
}

function drawNext(lang: Lang, cleared: number, exclude: readonly string[], allowGold: boolean): QueuedWord {
  const range = lenRangeFor(lang, cleared);
  const word = pickWord(lang, {
    minLen: range.min,
    maxLen: range.max,
    exclude: new Set(exclude),
    existingTexts: [],
  });
  const kind: WordKind = allowGold && Math.random() < 0.12 ? "gold" : "normal";
  return { word, kind };
}

export function initSpeed(lang: Lang): SpeedState {
  const first = drawNext(lang, 0, [], false);
  const q1 = drawNext(lang, 1, [first.word.text], true);
  const q2 = drawNext(lang, 2, [first.word.text, q1.word.text], true);
  return {
    lang,
    word: first.word,
    wordKind: first.kind,
    queue: [q1, q2],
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
    fxEvents: [],
    wordDirty: false,
    stats: emptyStats(),
  };
}

export function speedReducer(s: SpeedState, a: SpeedAction): SpeedState {
  if (a.t === "reset") return initSpeed(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const timeLeftMs = s.timeLeftMs - a.dt;
    if (timeLeftMs <= 0) return { ...s, timeLeftMs: 0, status: "over" };
    return {
      ...s,
      timeLeftMs,
      stats: { ...s.stats, activeMs: s.stats.activeMs + a.dt },
    };
  }

  if (s.status !== "playing") return s;

  if (isClearInput(a)) {
    if (typeText(s.typed) === "") return s;
    const fxSeq = s.fxSeq + 1;
    return {
      ...s,
      typed: emptyType(s.lang),
      fxSeq,
      fxEvents: [{ seq: fxSeq, type: "clear" }],
    };
  }

  if (isEraseInput(a)) {
    return { ...s, typed: applyInput(s.typed, a), wordDirty: true };
  }

  const nextTyped = applyInput(s.typed, a);
  if (nextTyped === s.typed) return s;
  const txt = typeText(nextTyped);

  if (textComplete(txt, s.word.text, s.lang)) {
    const prevTier = feverTierOf(s.combo);
    const combo = s.combo + 1;
    const nextTier = feverTierOf(combo);
    const clean = !s.wordDirty;
    const clutch = s.timeLeftMs <= 8000;
    const { points, tag } = calcArcadeScore({
      text: s.word.text,
      lang: s.lang,
      level: 1 + Math.floor(s.cleared / 8),
      combo,
      clean,
      quick: false,
      clutch,
      kind: s.wordKind,
    });

    const nextCleared = s.cleared + 1;
    const [head, ...rest] = s.queue;
    const nextCurrent = head ?? drawNext(s.lang, nextCleared, [s.word.text], true);
    const excludeTexts = [s.word.text, nextCurrent.word.text, ...rest.map((q) => q.word.text)];
    const replenished = [...rest];
    while (replenished.length < 2) {
      const drawn = drawNext(s.lang, nextCleared + replenished.length + 1, excludeTexts, true);
      excludeTexts.push(drawn.word.text);
      replenished.push(drawn);
    }

    let fxSeq = s.fxSeq + 1;
    const events: FxEvent[] = [
      {
        seq: fxSeq,
        type: "hit",
        xPct: 50,
        y: 42,
        yUnit: "%",
        text: s.word.text,
        points,
        combo,
        kind: s.wordKind,
        tag,
      },
    ];
    if (nextTier > prevTier) {
      fxSeq += 1;
      events.push({ seq: fxSeq, type: "fever", tier: nextTier, combo });
    }

    return {
      ...s,
      word: nextCurrent.word,
      wordKind: nextCurrent.kind,
      queue: replenished,
      typed: emptyType(s.lang),
      score: s.score + points,
      lastPoints: points,
      cleared: nextCleared,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      wordDirty: false,
      fxSeq,
      fxEvents: events,
      stats: {
        ...s.stats,
        correctKeys: s.stats.correctKeys + 1,
        clearedJamo: s.stats.clearedJamo + jamoKeyCount(s.word.text, s.lang),
        cleared: s.stats.cleared + 1,
        cleanClears: s.stats.cleanClears + (clean ? 1 : 0),
      },
    };
  }

  if (arcadeMatchesAny(nextTyped, [s.word.text])) {
    return {
      ...s,
      typed: nextTyped,
      stats: { ...s.stats, correctKeys: s.stats.correctKeys + 1 },
    };
  }

  // 오타 — 이전 정상 입력은 유지(틀린 1타만 거부) + 콤보 리셋
  const fxSeq = s.fxSeq + 1;
  return {
    ...s,
    typed: s.typed,
    combo: 0,
    shake: s.shake + 1,
    wordDirty: true,
    fxSeq,
    fxEvents: [{ seq: fxSeq, type: "typo" }],
    stats: { ...s.stats, errorKeys: s.stats.errorKeys + 1 },
  };
}
