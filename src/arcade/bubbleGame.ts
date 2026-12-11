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

// 버블 팝 — 떠다니는 단어 버블을 타이핑해 터뜨린다. 60초 점수 어택.
export const BUBBLE_DURATION = 60000;
const MAX_BUBBLES = 6;
const MIN_BUBBLES = 2;
const TIME_BONUS_MS = 3000;
const MAX_TIME_BONUSES = 3;
const TIME_BONUS_COOLDOWN = 10000;

export interface Bubble {
  id: number;
  word: GameWord;
  xPct: number;
  yPct: number;
  vx: number;
  vy: number;
  kind?: WordKind;
}

export interface BubbleFx {
  id: number;
  xPct: number;
  yPct: number;
  points: number;
  combo: number;
  text: string;
}

export interface BubbleState {
  lang: Lang;
  bubbles: Bubble[];
  typed: TypeState;
  score: number;
  combo: number;
  maxCombo: number;
  popped: number;
  timeLeftMs: number;
  status: "playing" | "over";
  nextId: number;
  spawnTimer: number;
  fxSeq: number;
  fxPos: { xPct: number; yPct: number } | null;
  fx: BubbleFx | null;
  fxEvents: FxEvent[];
  shake: number;
  timeBonusCount: number;
  timeBonusCooldownMs: number;
  wordDirty: boolean;
  stats: ArcadeStats;
}

export type BubbleAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

function lenRangeFor(lang: Lang, elapsedRatio: number): { min: number; max: number } {
  if (lang === "en") {
    if (elapsedRatio < 0.35) return { min: 3, max: 4 };
    if (elapsedRatio < 0.7) return { min: 3, max: 5 };
    return { min: 4, max: 6 };
  }
  if (elapsedRatio < 0.35) return { min: 2, max: 2 };
  if (elapsedRatio < 0.7) return { min: 2, max: 3 };
  return { min: 2, max: 4 };
}

function bubbleRadiusPct(text: string): number {
  const len = Array.from(text).length;
  return 7.5 + len * 1.4;
}

function pickBubbleKind(
  existing: readonly Bubble[],
  timeBonusCount: number,
  timeBonusCooldownMs: number,
  rng: () => number,
): WordKind {
  if (existing.some((b) => b.kind && b.kind !== "normal")) return "normal";
  const r = rng();
  if (r < 0.07 && timeBonusCount < MAX_TIME_BONUSES && timeBonusCooldownMs <= 0) return "time";
  if (r < 0.13 && existing.length >= 2) return "chain";
  if (r < 0.21) return "gold";
  return "normal";
}

function makeBubble(
  id: number,
  lang: Lang,
  existing: readonly Bubble[],
  elapsedRatio = 0,
  kind: WordKind = "normal",
  rng = Math.random,
): Bubble {
  const ang = rng() * Math.PI * 2;
  const spd = 0.005 + rng() * 0.005;
  const range = lenRangeFor(lang, elapsedRatio);
  const word = pickWord(lang, {
    minLen: range.min,
    maxLen: range.max,
    existingTexts: existing.map((b) => b.word.text),
    rng,
  });

  const rad = bubbleRadiusPct(word.text);
  let bestX = 16 + rng() * 68;
  let bestY = 18 + rng() * 62;
  let bestClearance = -Infinity;

  for (let i = 0; i < 8; i += 1) {
    const cx = 15 + rng() * 70;
    const cy = 16 + rng() * 66;
    let minGap = Infinity;
    for (const b of existing) {
      const dist = Math.hypot(cx - b.xPct, cy - b.yPct);
      const gap = dist - (rad + bubbleRadiusPct(b.word.text));
      if (gap < minGap) minGap = gap;
    }
    if (minGap >= 3) {
      bestX = cx;
      bestY = cy;
      break;
    }
    if (minGap > bestClearance) {
      bestClearance = minGap;
      bestX = cx;
      bestY = cy;
    }
  }

  return {
    id,
    word,
    xPct: bestX,
    yPct: bestY,
    vx: Math.cos(ang) * spd,
    vy: Math.sin(ang) * spd,
    kind,
  };
}

export function initBubble(lang: Lang): BubbleState {
  let id = 1;
  const bubbles: Bubble[] = [];
  for (let i = 0; i < 3; i += 1) {
    bubbles.push(makeBubble(id++, lang, bubbles, 0, "normal"));
  }
  return {
    lang,
    bubbles,
    typed: emptyType(lang),
    score: 0,
    combo: 0,
    maxCombo: 0,
    popped: 0,
    timeLeftMs: BUBBLE_DURATION,
    status: "playing",
    nextId: id,
    spawnTimer: 1600,
    fxSeq: 0,
    fxPos: null,
    fx: null,
    fxEvents: [],
    shake: 0,
    timeBonusCount: 0,
    timeBonusCooldownMs: 4000,
    wordDirty: false,
    stats: emptyStats(),
  };
}

function bounce(b: Bubble, dt: number): Bubble {
  let xPct = b.xPct + b.vx * dt;
  let yPct = b.yPct + b.vy * dt;
  let vx = b.vx;
  let vy = b.vy;
  if (xPct < 11 || xPct > 89) {
    vx = -vx;
    xPct = Math.max(11, Math.min(89, xPct));
  }
  if (yPct < 12 || yPct > 84) {
    vy = -vy;
    yPct = Math.max(12, Math.min(84, yPct));
  }
  return { ...b, xPct, yPct, vx, vy };
}

/** 부드러운 지수 감쇠 반발(프레임당 최대 0.45%로 제한해 가독성 유지). */
function separateBubbles(list: Bubble[]): Bubble[] {
  if (list.length < 2) return list;
  const next = list.map((b) => ({ ...b }));
  for (let i = 0; i < next.length; i += 1) {
    for (let j = i + 1; j < next.length; j += 1) {
      const a = next[i];
      const b = next[j];
      const dx = b.xPct - a.xPct;
      const dy = b.yPct - a.yPct;
      const dist = Math.hypot(dx, dy) || 0.01;
      const minDist = bubbleRadiusPct(a.word.text) + bubbleRadiusPct(b.word.text) + 2;
      if (dist < minDist) {
        const push = Math.min(0.45, (minDist - dist) * 0.14);
        const nx = dx / dist;
        const ny = dy / dist;
        a.xPct = Math.max(11, Math.min(89, a.xPct - nx * push));
        a.yPct = Math.max(12, Math.min(84, a.yPct - ny * push));
        b.xPct = Math.max(11, Math.min(89, b.xPct + nx * push));
        b.yPct = Math.max(12, Math.min(84, b.yPct + ny * push));
      }
    }
  }
  return next;
}

export function bubbleReducer(s: BubbleState, a: BubbleAction): BubbleState {
  if (a.t === "reset") return initBubble(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const timeLeftMs = s.timeLeftMs - a.dt;
    if (timeLeftMs <= 0) return { ...s, timeLeftMs: 0, status: "over" };
    const timeBonusCooldownMs = Math.max(0, s.timeBonusCooldownMs - a.dt);
    const elapsedRatio = Math.min(1, Math.max(0, 1 - timeLeftMs / BUBBLE_DURATION));

    let bubbles = separateBubbles(s.bubbles.map((b) => bounce(b, a.dt)));
    let spawnTimer = s.spawnTimer - a.dt;
    let nextId = s.nextId;

    if (bubbles.length < MIN_BUBBLES) {
      const kind = pickBubbleKind(bubbles, s.timeBonusCount, timeBonusCooldownMs, Math.random);
      bubbles = [...bubbles, makeBubble(nextId, s.lang, bubbles, elapsedRatio, kind)];
      nextId += 1;
      spawnTimer = 1700;
    } else if (spawnTimer <= 0 && bubbles.length < MAX_BUBBLES) {
      spawnTimer += 2000;
      const kind = pickBubbleKind(bubbles, s.timeBonusCount, timeBonusCooldownMs, Math.random);
      bubbles = [...bubbles, makeBubble(nextId, s.lang, bubbles, elapsedRatio, kind)];
      nextId += 1;
    }
    return {
      ...s,
      bubbles,
      timeLeftMs,
      spawnTimer,
      nextId,
      timeBonusCooldownMs,
      fxPos: null,
      fx: null,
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
      fx: null,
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

  const hit = s.bubbles.find((b) => textComplete(txt, b.word.text, s.lang));
  if (hit) {
    const kind: WordKind = hit.kind ?? "normal";
    const prevTier = feverTierOf(s.combo);
    const combo = s.combo + 1;
    const nextTier = feverTierOf(combo);
    const clean = !s.wordDirty;
    const clutch = s.timeLeftMs <= 8000;
    const { points: basePts, tag } = calcArcadeScore({
      text: hit.word.text,
      lang: s.lang,
      level: 1 + Math.floor(s.popped / 8),
      combo,
      clean,
      quick: false,
      clutch,
      kind,
    });

    let totalPoints = basePts;
    let popped = s.popped + 1;
    let remaining = s.bubbles.filter((b) => b.id !== hit.id);
    let timeLeftMs = s.timeLeftMs;
    let timeBonusCount = s.timeBonusCount;
    let timeBonusCooldownMs = s.timeBonusCooldownMs;
    let fxSeq = s.fxSeq + 1;
    const events: FxEvent[] = [
      {
        seq: fxSeq,
        type: "hit",
        xPct: hit.xPct,
        y: hit.yPct,
        yUnit: "%",
        text: hit.word.text,
        points: basePts,
        combo,
        kind,
        tag,
      },
    ];

    if (kind === "time" && timeBonusCount < MAX_TIME_BONUSES) {
      timeLeftMs = Math.min(BUBBLE_DURATION + MAX_TIME_BONUSES * TIME_BONUS_MS, timeLeftMs + TIME_BONUS_MS);
      timeBonusCount += 1;
      timeBonusCooldownMs = TIME_BONUS_COOLDOWN;
    } else if (kind === "chain" && remaining.length > 0) {
      // 가장 가까운 버블 1개 연쇄 팝(재귀 금지)
      const nearest = [...remaining].sort(
        (a1, b1) =>
          Math.hypot(a1.xPct - hit.xPct, a1.yPct - hit.yPct) -
          Math.hypot(b1.xPct - hit.xPct, b1.yPct - hit.yPct),
      )[0];
      if (nearest) {
        const chainPts = Math.round(jamoKeyCount(nearest.word.text, s.lang) * 3);
        totalPoints += chainPts;
        popped += 1;
        remaining = remaining.filter((b) => b.id !== nearest.id);
        fxSeq += 1;
        events.push({
          seq: fxSeq,
          type: "chain",
          xPct: nearest.xPct,
          y: nearest.yPct,
          yUnit: "%",
          text: nearest.word.text,
          points: chainPts,
          combo,
          kind: "chain",
          tag: "CHAIN",
        });
      }
    }

    if (nextTier > prevTier) {
      fxSeq += 1;
      events.push({ seq: fxSeq, type: "fever", tier: nextTier, combo });
    }

    return {
      ...s,
      bubbles: remaining,
      typed: emptyType(s.lang),
      score: s.score + totalPoints,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      popped,
      timeLeftMs,
      timeBonusCount,
      timeBonusCooldownMs,
      wordDirty: false,
      fxSeq,
      fxPos: { xPct: hit.xPct, yPct: hit.yPct },
      fx: { id: hit.id, xPct: hit.xPct, yPct: hit.yPct, points: totalPoints, combo, text: hit.word.text },
      fxEvents: events,
      stats: {
        ...s.stats,
        correctKeys: s.stats.correctKeys + 1,
        clearedJamo: s.stats.clearedJamo + jamoKeyCount(hit.word.text, s.lang),
        cleared: s.stats.cleared + 1,
        cleanClears: s.stats.cleanClears + (clean ? 1 : 0),
      },
    };
  }

  if (arcadeMatchesAny(nextTyped, s.bubbles.map((b) => b.word.text))) {
    return {
      ...s,
      typed: nextTyped,
      fx: null,
      stats: { ...s.stats, correctKeys: s.stats.correctKeys + 1 },
    };
  }

  // 오타 — 이전 정상 입력은 유지 + 콤보 리셋
  const fxSeq = s.fxSeq + 1;
  return {
    ...s,
    typed: s.typed,
    combo: 0,
    shake: s.shake + 1,
    wordDirty: true,
    fx: null,
    fxSeq,
    fxEvents: [{ seq: fxSeq, type: "typo" }],
    stats: { ...s.stats, errorKeys: s.stats.errorKeys + 1 },
  };
}
