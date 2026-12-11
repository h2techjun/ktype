import {
  emptyType,
  typeText,
  textPrefixMatches,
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

// 성문 방어 — 좌/우 가장자리에서 성문(중앙)으로 다가오는 단어를 타이핑해 격파.
const MAX_HP = 5;
const FREEZE_DURATION = 4000;
const HEAL_COOLDOWN = 25000;
const FREEZE_COOLDOWN = 20000;

// 좌/우 엇갈린 레인으로 중앙(50%) 근접 시 겹침을 근본적으로 방지한다.
const LEFT_LANES = [18, 34, 50, 66, 82] as const;
const RIGHT_LANES = [26, 42, 58, 74] as const;

export interface Attacker {
  id: number;
  word: GameWord;
  side: "left" | "right";
  pos: number; // 0=가장자리 → 100=성문
  laneYPct: number;
  kind?: WordKind;
}

export interface DefenseFx {
  id: number;
  xPct: number;
  laneYPct: number;
  points: number;
  combo: number;
  text: string;
}

export interface DefenseState {
  lang: Lang;
  attackers: Attacker[];
  typed: TypeState;
  hp: number;
  score: number;
  combo: number;
  maxCombo: number;
  wave: number;
  elapsedMs: number;
  spawnTimer: number;
  nextId: number;
  status: "playing" | "over";
  fxSeq: number;
  fx: DefenseFx | null;
  fxEvents: FxEvent[];
  shake: number;
  freezeMs: number;
  healCooldownMs: number;
  freezeCooldownMs: number;
  bossSpawnedWave: number;
  wordDirty: boolean;
  stats: ArcadeStats;
  missedWords: GameWord[];
}

export type DefenseAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

function lenRange(lang: Lang, wave: number): { min: number; max: number } {
  if (lang === "en") {
    if (wave <= 2) return { min: 3, max: 5 };
    if (wave <= 5) return { min: 4, max: 6 };
    return { min: 5, max: 8 };
  }
  if (wave <= 2) return { min: 2, max: 2 };
  if (wave <= 5) return { min: 2, max: 3 };
  return { min: 2, max: 4 };
}

const attackSpeed = (wave: number): number => {
  const travelMs = Math.max(11500 - (wave - 1) * 500, 5200);
  return 100 / travelMs;
};
const spawnInterval = (wave: number): number => Math.max(2500 - (wave - 1) * 160, 1050);
const maxOnScreen = (wave: number): number => (wave <= 3 ? 4 : wave <= 6 ? 6 : 7);

function pickKind(
  s: DefenseState,
  existing: readonly Attacker[],
  wantBoss: boolean,
  rng: () => number,
): WordKind {
  if (wantBoss) return "boss";
  if (existing.some((a) => a.kind && a.kind !== "normal")) return "normal";
  const r = rng();
  if (r < 0.06) return s.hp < MAX_HP && s.healCooldownMs <= 0 ? "heal" : "normal";
  if (r < 0.11) return s.freezeMs <= 0 && s.freezeCooldownMs <= 0 ? "freeze" : "normal";
  if (r < 0.16) return existing.length >= 2 ? "chain" : "normal";
  if (r < 0.23) return "gold";
  return "normal";
}

function chooseSideAndLane(existing: readonly Attacker[], rng: () => number): { side: "left" | "right"; laneYPct: number } {
  const leftCount = existing.filter((a) => a.side === "left").length;
  const rightCount = existing.length - leftCount;
  const side: "left" | "right" =
    leftCount < rightCount ? "left" : rightCount < leftCount ? "right" : rng() < 0.5 ? "left" : "right";
  const lanes = side === "left" ? LEFT_LANES : RIGHT_LANES;

  let bestLane: number = lanes[0];
  let bestScore = Infinity;
  for (const lane of lanes) {
    const score = existing.reduce((acc, a) => {
      if (a.side === side && Math.abs(a.laneYPct - lane) < 4) {
        if (a.kind === "boss") return acc + 99;
        return acc + (a.pos < 35 ? 3 : 1);
      }
      return acc;
    }, 0);
    if (score < bestScore || (score === bestScore && rng() < 0.4)) {
      bestScore = score;
      bestLane = lane;
    }
  }
  return { side, laneYPct: bestLane };
}

function spawn(
  s: DefenseState,
  wave: number,
  existing: readonly Attacker[],
  wantBoss: boolean,
  rng = Math.random,
): Attacker {
  const kind = pickKind(s, existing, wantBoss, rng);
  const isBoss = kind === "boss";
  const range = isBoss
    ? s.lang === "en"
      ? { min: 6, max: 9 }
      : { min: 4, max: 5 }
    : lenRange(s.lang, wave);
  const { side, laneYPct } = chooseSideAndLane(existing, rng);
  const word = pickWord(s.lang, {
    minLen: range.min,
    maxLen: range.max,
    existingTexts: existing.map((a) => a.word.text),
    rng,
  });
  return { id: s.nextId, word, side, pos: 0, laneYPct, kind };
}

export function initDefense(lang: Lang): DefenseState {
  const firstWord = pickWord(lang, {
    minLen: lang === "en" ? 3 : 2,
    maxLen: lang === "en" ? 5 : 2,
  });
  return {
    lang,
    attackers: [{ id: 1, word: firstWord, side: "left", pos: 10, laneYPct: 50, kind: "normal" }],
    typed: emptyType(lang),
    hp: MAX_HP,
    score: 0,
    combo: 0,
    maxCombo: 0,
    wave: 1,
    elapsedMs: 0,
    spawnTimer: 1000,
    nextId: 2,
    status: "playing",
    fxSeq: 0,
    fx: null,
    fxEvents: [],
    shake: 0,
    freezeMs: 0,
    healCooldownMs: 0,
    freezeCooldownMs: 0,
    bossSpawnedWave: 0,
    wordDirty: false,
    stats: emptyStats(),
    missedWords: [],
  };
}

export function defenseReducer(s: DefenseState, a: DefenseAction): DefenseState {
  if (a.t === "reset") return initDefense(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const elapsedMs = s.elapsedMs + a.dt;
    const freezeMs = Math.max(0, s.freezeMs - a.dt);
    const healCooldownMs = Math.max(0, s.healCooldownMs - a.dt);
    const freezeCooldownMs = Math.max(0, s.freezeCooldownMs - a.dt);
    const waveByTime = 1 + Math.floor(elapsedMs / 24000);
    const waveByClear = 1 + Math.floor(s.stats.cleared / 8);
    const wave = Math.max(s.wave, waveByTime, waveByClear);
    const wavedUp = wave > s.wave;

    const slowFactor = freezeMs > 0 ? 0.5 : 1;
    const speed = attackSpeed(wave) * slowFactor;

    const moved = s.attackers.map((at) => ({
      ...at,
      pos: at.pos + speed * (at.kind === "boss" ? 0.62 : 1) * a.dt,
    }));
    const breached = moved.filter((at) => at.pos >= 100);
    let attackers = moved.filter((at) => at.pos < 100);
    const hp = Math.max(0, s.hp - breached.length);
    const shake = s.shake + (breached.length > 0 ? 1 : 0);
    const combo = breached.length > 0 ? 0 : s.combo;

    let typed = s.typed;
    let wordDirty = s.wordDirty;
    const cur = typeText(s.typed);
    if (cur && breached.some((at) => textPrefixMatches(cur, at.word.text, s.lang))) {
      typed = emptyType(s.lang);
      wordDirty = false;
    }

    let fxSeq = s.fxSeq;
    const fxEvents: FxEvent[] = [];
    if (breached.length > 0) {
      fxSeq += 1;
      fxEvents.push({ seq: fxSeq, type: "damage", xPct: 50, y: breached[0].laneYPct, yUnit: "%" });
    }
    if (wavedUp) {
      fxSeq += 1;
      fxEvents.push({ seq: fxSeq, type: "wave", wave });
    }

    let spawnTimer = wavedUp ? Math.max(s.spawnTimer, 1200) : s.spawnTimer - a.dt * slowFactor;
    let nextId = s.nextId;
    let bossSpawnedWave = s.bossSpawnedWave;
    const wantBoss = wave >= 5 && wave % 5 === 0 && bossSpawnedWave < wave;

    if (attackers.length === 0 && breached.length === 0 && spawnTimer > 350) {
      spawnTimer = 350;
    }

    if (spawnTimer <= 0 && attackers.length < maxOnScreen(wave)) {
      const spawned = spawn(s, wave, attackers, wantBoss);
      attackers = [...attackers, spawned];
      nextId += 1;
      spawnTimer = spawnInterval(wave);
      if (spawned.kind === "boss") bossSpawnedWave = wave;
    }

    const missedWords =
      breached.length > 0
        ? [...s.missedWords, ...breached.map((at) => at.word)].slice(-12)
        : s.missedWords;

    const status = hp <= 0 ? "over" : "playing";
    return {
      ...s,
      attackers,
      hp,
      wave,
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
      bossSpawnedWave,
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

  const matched = s.attackers
    .filter((at) => textComplete(txt, at.word.text, s.lang))
    .sort((a1, b1) => b1.pos - a1.pos);
  const hit = matched[0];
  if (hit) {
    const kind: WordKind = hit.kind ?? "normal";
    const prevTier = feverTierOf(s.combo);
    const combo = s.combo + 1;
    const nextTier = feverTierOf(combo);
    const quick = hit.pos < 35;
    const clutch = s.hp === 1 || hit.pos >= 80;
    const clean = !s.wordDirty;
    const { points: basePts, tag } = calcArcadeScore({
      text: hit.word.text,
      lang: s.lang,
      level: s.wave,
      combo,
      clean,
      quick,
      clutch,
      kind,
    });

    const xPctOf = (at: Attacker) => (at.side === "left" ? at.pos * 0.45 : 100 - at.pos * 0.45);
    const hitX = xPctOf(hit);
    let totalPoints = basePts;
    let remaining = s.attackers.filter((at) => at.id !== hit.id);
    let hp = s.hp;
    let freezeMs = s.freezeMs;
    let healCooldownMs = s.healCooldownMs;
    let freezeCooldownMs = s.freezeCooldownMs;
    let fxSeq = s.fxSeq + 1;
    const events: FxEvent[] = [
      {
        seq: fxSeq,
        type: kind === "boss" ? "boss" : "hit",
        xPct: hitX,
        y: hit.laneYPct,
        yUnit: "%",
        text: hit.word.text,
        points: basePts,
        combo,
        kind,
        tag,
      },
    ];

    if (kind === "heal") {
      if (hp < MAX_HP) hp += 1;
      else totalPoints += 50;
      healCooldownMs = HEAL_COOLDOWN;
    } else if (kind === "freeze") {
      freezeMs = FREEZE_DURATION;
      freezeCooldownMs = FREEZE_COOLDOWN;
    } else if (kind === "chain" && remaining.length > 0) {
      const victim = [...remaining]
        .filter((at) => at.kind !== "boss")
        .sort((a1, b1) => b1.pos - a1.pos)[0];
      if (victim) {
        const chainPts = Math.round(jamoKeyCount(victim.word.text, s.lang) * 3);
        totalPoints += chainPts;
        remaining = remaining.filter((at) => at.id !== victim.id);
        fxSeq += 1;
        events.push({
          seq: fxSeq,
          type: "chain",
          xPct: xPctOf(victim),
          y: victim.laneYPct,
          yUnit: "%",
          text: victim.word.text,
          points: chainPts,
          combo,
          kind: "chain",
          tag: "CHAIN",
        });
      }
    } else if (kind === "boss" && remaining.length > 0) {
      const victims = [...remaining]
        .filter((at) => at.kind !== "boss")
        .sort((a1, b1) => b1.pos - a1.pos)
        .slice(0, 2);
      const victimIds = new Set(victims.map((v) => v.id));
      remaining = remaining.filter((at) => !victimIds.has(at.id));
      for (const v of victims) {
        const bonusPts = Math.round(jamoKeyCount(v.word.text, s.lang) * 4);
        totalPoints += bonusPts;
        fxSeq += 1;
        events.push({
          seq: fxSeq,
          type: "chain",
          xPct: xPctOf(v),
          y: v.laneYPct,
          yUnit: "%",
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
      attackers: remaining,
      typed: emptyType(s.lang),
      score: s.score + totalPoints,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      hp,
      freezeMs,
      healCooldownMs,
      freezeCooldownMs,
      wordDirty: false,
      fxSeq,
      fx: { id: hit.id, xPct: hitX, laneYPct: hit.laneYPct, points: totalPoints, combo, text: hit.word.text },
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

  if (arcadeMatchesAny(nextTyped, s.attackers.map((at) => at.word.text))) {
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

export { MAX_HP };
