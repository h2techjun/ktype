import {
  emptyType,
  typeText,
  textPrefixMatches,
  textComplete,
  correctCells,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { applyInput, isClearInput, isEraseInput, type InputAction } from "./inputAction";
import { arcadeMatchesAny } from "./match";
import { pickWord, type GameWord } from "./words";
import {
  calcArcadeScore,
  emptyStats,
  estimateWordWidthPct,
  feverTierOf,
  jamoKeyCount,
  type ArcadeStats,
  type FxEvent,
  type WordKind,
} from "./arcadeCore";

// 별똥별(낙하 단어 격추) 게임의 순수 상태 머신.
export const FIELD_H = 440;
const START_LIVES = 5;
const FREEZE_DURATION = 4000;
const HEAL_COOLDOWN = 25000;
const FREEZE_COOLDOWN = 20000;

export interface Faller {
  id: number;
  word: GameWord;
  xPct: number;
  y: number;
  kind?: WordKind;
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
  fxSeq: number;
  fxEvents: FxEvent[];
  freezeMs: number;
  healCooldownMs: number;
  freezeCooldownMs: number;
  bossSpawnedLevel: number;
  wordDirty: boolean;
  stats: ArcadeStats;
  missedWords: GameWord[];
}

export type FallingAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

function lenRange(lang: Lang, level: number): { min: number; max: number } {
  if (lang === "en") {
    if (level <= 2) return { min: 3, max: 5 };
    if (level <= 5) return { min: 4, max: 6 };
    return { min: 5, max: 8 };
  }
  if (level <= 2) return { min: 2, max: 2 };
  if (level <= 5) return { min: 2, max: 3 };
  return { min: 2, max: 4 };
}

const fallSpeed = (level: number): number => {
  const fallTimeMs = Math.max(11000 - (level - 1) * 450, 4800);
  return FIELD_H / fallTimeMs;
};

const spawnInterval = (level: number): number => Math.max(2200 - (level - 1) * 140, 880);
const maxOnScreen = (level: number): number => (level <= 3 ? 4 : level <= 6 ? 6 : 7);

function pickKind(
  s: FallingState,
  existing: readonly Faller[],
  wantBoss: boolean,
  rng: () => number,
): WordKind {
  if (wantBoss) return "boss";
  const hasSpecial = existing.some((f) => f.kind && f.kind !== "normal");
  if (hasSpecial) return "normal";
  const r = rng();
  if (r < 0.06) return s.lives < START_LIVES && s.healCooldownMs <= 0 ? "heal" : "normal";
  if (r < 0.11) return s.freezeMs <= 0 && s.freezeCooldownMs <= 0 ? "freeze" : "normal";
  if (r < 0.16) return existing.length >= 2 ? "chain" : "normal";
  if (r < 0.23) return "gold";
  return "normal";
}

function findNonOverlappingX(
  word: GameWord,
  lang: Lang,
  isBoss: boolean,
  existing: readonly Faller[],
  rng: () => number,
): number | null {
  const wCand = estimateWordWidthPct(word.text, lang, isBoss);
  const halfCand = wCand / 2;
  const minX = Math.max(12, halfCand + 3);
  const maxX = Math.min(88, 100 - halfCand - 3);
  const topBand = existing.filter((f) => f.y < FIELD_H * 0.32 || f.kind === "boss");

  let bestX = minX + rng() * Math.max(1, maxX - minX);
  let bestClearance = -Infinity;

  for (let i = 0; i < 8; i += 1) {
    const cx = minX + rng() * Math.max(1, maxX - minX);
    let minGap = Infinity;
    for (const f of topBand) {
      const wOther = estimateWordWidthPct(f.word.text, lang, f.kind === "boss");
      const gap = Math.abs(cx - f.xPct) - (wCand + wOther) / 2;
      if (gap < minGap) minGap = gap;
    }
    if (minGap >= 4) return cx;
    if (minGap > bestClearance) {
      bestClearance = minGap;
      bestX = cx;
    }
  }
  return bestClearance >= 0 ? bestX : null;
}

function trySpawn(
  s: FallingState,
  level: number,
  existing: readonly Faller[],
  wantBoss: boolean,
  rng = Math.random,
): Faller | null {
  const kind = pickKind(s, existing, wantBoss, rng);
  const isBoss = kind === "boss";
  const range = isBoss
    ? s.lang === "en"
      ? { min: 6, max: 9 }
      : { min: 4, max: 5 }
    : lenRange(s.lang, level);
  const existingTexts = existing.map((f) => f.word.text);
  const word = pickWord(s.lang, {
    minLen: range.min,
    maxLen: range.max,
    existingTexts,
    rng,
  });
  const xPct = findNonOverlappingX(word, s.lang, isBoss, existing, rng);
  if (xPct === null) return null;
  return { id: s.nextId, word, xPct, y: 0, kind };
}

export function initFalling(lang: Lang): FallingState {
  const firstWord = pickWord(lang, {
    minLen: lang === "en" ? 3 : 2,
    maxLen: lang === "en" ? 5 : 2,
  });
  return {
    lang,
    fallers: [{ id: 1, word: firstWord, xPct: 50, y: 36, kind: "normal" }],
    typed: emptyType(lang),
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: START_LIVES,
    level: 1,
    elapsedMs: 0,
    spawnTimer: 900,
    nextId: 2,
    status: "playing",
    fx: null,
    shake: 0,
    fxSeq: 0,
    fxEvents: [],
    freezeMs: 0,
    healCooldownMs: 0,
    freezeCooldownMs: 0,
    bossSpawnedLevel: 0,
    wordDirty: false,
    stats: emptyStats(),
    missedWords: [],
  };
}

export function fallingReducer(s: FallingState, a: FallingAction): FallingState {
  if (a.t === "reset") return initFalling(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const elapsedMs = s.elapsedMs + a.dt;
    const freezeMs = Math.max(0, s.freezeMs - a.dt);
    const healCooldownMs = Math.max(0, s.healCooldownMs - a.dt);
    const freezeCooldownMs = Math.max(0, s.freezeCooldownMs - a.dt);
    const levelByTime = 1 + Math.floor(elapsedMs / 22000);
    const levelByClear = 1 + Math.floor(s.stats.cleared / 8);
    const level = Math.max(s.level, levelByTime, levelByClear);
    const leveledUp = level > s.level;

    const slowFactor = freezeMs > 0 ? 0.5 : 1;
    const baseSpeed = fallSpeed(level) * slowFactor;

    const moved = s.fallers.map((f) => ({
      ...f,
      y: f.y + baseSpeed * (f.kind === "boss" ? 0.62 : 1) * a.dt,
    }));
    const landed = moved.filter((f) => f.y >= FIELD_H);
    let fallers = moved.filter((f) => f.y < FIELD_H);
    const lives = Math.max(0, s.lives - landed.length);
    const shake = s.shake + (landed.length > 0 ? 1 : 0);
    const combo = landed.length > 0 ? 0 : s.combo;

    let typed = s.typed;
    let wordDirty = s.wordDirty;
    const cur = typeText(s.typed);
    if (cur && landed.some((f) => textPrefixMatches(cur, f.word.text, s.lang))) {
      typed = emptyType(s.lang);
      wordDirty = false;
    }

    let fxSeq = s.fxSeq;
    const fxEvents: FxEvent[] = [];
    if (landed.length > 0) {
      fxSeq += 1;
      fxEvents.push({ seq: fxSeq, type: "damage", xPct: landed[0].xPct, y: FIELD_H - 12, yUnit: "px" });
    }
    if (leveledUp) {
      fxSeq += 1;
      fxEvents.push({ seq: fxSeq, type: "wave", wave: level });
    }

    let spawnTimer = leveledUp ? Math.max(s.spawnTimer, 1100) : s.spawnTimer - a.dt * slowFactor;
    let nextId = s.nextId;
    let bossSpawnedLevel = s.bossSpawnedLevel;
    const wantBoss = level >= 5 && level % 5 === 0 && bossSpawnedLevel < level;

    if (fallers.length === 0 && landed.length === 0 && spawnTimer > 350) {
      spawnTimer = 350;
    }

    if (spawnTimer <= 0 && fallers.length < maxOnScreen(level)) {
      const spawned = trySpawn(s, level, fallers, wantBoss);
      if (spawned) {
        fallers = [...fallers, spawned];
        nextId += 1;
        spawnTimer = spawnInterval(level);
        if (spawned.kind === "boss") bossSpawnedLevel = level;
      } else {
        spawnTimer = 200;
      }
    }

    const missedWords =
      landed.length > 0
        ? [...s.missedWords, ...landed.map((f) => f.word)].slice(-12)
        : s.missedWords;

    const status = lives <= 0 ? "over" : "playing";
    return {
      ...s,
      fallers,
      lives,
      level,
      combo,
      elapsedMs,
      spawnTimer,
      nextId,
      typed,
      wordDirty,
      status,
      shake,
      fx: null,
      fxSeq,
      fxEvents: fxEvents.length > 0 ? fxEvents : s.fxEvents,
      freezeMs,
      healCooldownMs,
      freezeCooldownMs,
      bossSpawnedLevel,
      missedWords,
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

  // 완성 → 가장 아래(위협적) 일치 타겟 격추
  const matched = s.fallers
    .filter((f) => textComplete(txt, f.word.text, s.lang))
    .sort((a1, b1) => b1.y - a1.y);
  const hit = matched[0];
  if (hit) {
    const kind: WordKind = hit.kind ?? "normal";
    const prevTier = feverTierOf(s.combo);
    const combo = s.combo + 1;
    const nextTier = feverTierOf(combo);
    const quick = hit.y < FIELD_H * 0.35;
    const clutch = s.lives === 1 || hit.y >= FIELD_H * 0.8;
    const clean = !s.wordDirty;
    const { points: basePts, tag } = calcArcadeScore({
      text: hit.word.text,
      lang: s.lang,
      level: s.level,
      combo,
      clean,
      quick,
      clutch,
      kind,
    });

    let totalPoints = basePts;
    let remaining = s.fallers.filter((f) => f.id !== hit.id);
    let lives = s.lives;
    let freezeMs = s.freezeMs;
    let healCooldownMs = s.healCooldownMs;
    let freezeCooldownMs = s.freezeCooldownMs;
    let fxSeq = s.fxSeq + 1;
    const events: FxEvent[] = [
      {
        seq: fxSeq,
        type: kind === "boss" ? "boss" : "hit",
        xPct: hit.xPct,
        y: hit.y,
        yUnit: "px",
        text: hit.word.text,
        points: basePts,
        combo,
        kind,
        tag,
      },
    ];

    if (kind === "heal") {
      if (lives < START_LIVES) lives += 1;
      else totalPoints += 50;
      healCooldownMs = HEAL_COOLDOWN;
    } else if (kind === "freeze") {
      freezeMs = FREEZE_DURATION;
      freezeCooldownMs = FREEZE_COOLDOWN;
    } else if (kind === "chain" && remaining.length > 0) {
      // 체인 폭발: 보스 면역, 재귀 금지, 최위협 1기 절반 점수
      const victim = [...remaining]
        .filter((f) => f.kind !== "boss")
        .sort((a1, b1) => b1.y - a1.y)[0];
      if (victim) {
        const chainPts = Math.round(jamoKeyCount(victim.word.text, s.lang) * 3);
        totalPoints += chainPts;
        remaining = remaining.filter((f) => f.id !== victim.id);
        fxSeq += 1;
        events.push({
          seq: fxSeq,
          type: "chain",
          xPct: victim.xPct,
          y: victim.y,
          yUnit: "px",
          text: victim.word.text,
          points: chainPts,
          combo,
          kind: "chain",
          tag: "CHAIN",
        });
      }
    } else if (kind === "boss" && remaining.length > 0) {
      // 보스 처치: 일반 적 최대 2기 광역 정리
      const victims = [...remaining]
        .filter((f) => f.kind !== "boss")
        .sort((a1, b1) => b1.y - a1.y)
        .slice(0, 2);
      const victimIds = new Set(victims.map((v) => v.id));
      remaining = remaining.filter((f) => !victimIds.has(f.id));
      for (const v of victims) {
        const bonusPts = Math.round(jamoKeyCount(v.word.text, s.lang) * 4);
        totalPoints += bonusPts;
        fxSeq += 1;
        events.push({
          seq: fxSeq,
          type: "chain",
          xPct: v.xPct,
          y: v.y,
          yUnit: "px",
          text: v.word.text,
          points: bonusPts,
          combo,
          tag: "BOSS",
        });
      }
    }

    if (nextTier > prevTier) {
      fxSeq += 1;
      events.push({ seq: fxSeq, type: "fever", tier: nextTier, combo });
    }

    return {
      ...s,
      fallers: remaining,
      typed: emptyType(s.lang),
      score: s.score + totalPoints,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      lives,
      freezeMs,
      healCooldownMs,
      freezeCooldownMs,
      wordDirty: false,
      fx: { id: hit.id, xPct: hit.xPct, y: hit.y, text: hit.word.text, points: totalPoints, combo },
      fxSeq,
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

  // 접두 매칭(천지인 유예 포함) → 계속 입력
  if (arcadeMatchesAny(nextTyped, s.fallers.map((f) => f.word.text))) {
    return {
      ...s,
      typed: nextTyped,
      fx: null,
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
    fx: null,
    fxSeq,
    fxEvents: [{ seq: fxSeq, type: "typo" }],
    stats: { ...s.stats, errorKeys: s.stats.errorKeys + 1 },
  };
}

export { textPrefixMatches, typeText, correctCells };
