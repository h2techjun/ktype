import { jamoSequence } from "../hangul/ime";
import type { Lang } from "../typing/engine";

// 아케이드 4종 공용 코어 — 특수 기믹, 자모 키 수, 점수·피버·랭크, 접두 충돌 가드, 칩 폭 추정.

export type WordKind = "normal" | "gold" | "freeze" | "time" | "heal" | "chain" | "boss";

export type ArcadeRank = "S" | "A" | "B" | "C" | "D" | "-";

export type FeverTier = 0 | 1 | 2 | 3;

export interface ArcadeStats {
  correctKeys: number;
  errorKeys: number;
  clearedJamo: number;
  cleared: number;
  cleanClears: number;
  activeMs: number;
}

export interface FxEvent {
  seq: number;
  type: "hit" | "chain" | "boss" | "damage" | "typo" | "wave" | "fever" | "clear";
  xPct?: number;
  y?: number;
  yUnit?: "px" | "%";
  text?: string;
  points?: number;
  combo?: number;
  kind?: WordKind;
  tag?: "OVERDRIVE" | "CLUTCH" | "CLEAN" | "QUICK" | "CHAIN" | "BOSS" | "HEAL" | "FREEZE" | "TIME";
  tier?: FeverTier;
  wave?: number;
}

export function emptyStats(): ArcadeStats {
  return {
    correctKeys: 0,
    errorKeys: 0,
    clearedJamo: 0,
    cleared: 0,
    cleanClears: 0,
    activeMs: 0,
  };
}

/** 두벌식 환산 키 수(K) — 언어·입력방식 간 공정한 점수·CPM 단위. */
export function jamoKeyCount(text: string, lang: Lang): number {
  if (lang === "en") return Array.from(text).length;
  return jamoSequence(text).length;
}

/** 피버 티어: 0(기본) / 1(5콤보) / 2(10콤보) / 3(20콤보). */
export function feverTierOf(combo: number): FeverTier {
  if (combo >= 20) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1;
  return 0;
}

/** 피버 배율(3-모델 합의 상한 ×2.0). */
export function feverMultiplier(tier: FeverTier): number {
  switch (tier) {
    case 3: return 2.0;
    case 2: return 1.5;
    case 1: return 1.25;
    default: return 1.0;
  }
}

/** 3-모델 합의 점수 공식:
 *  round(K×6 × (1 + 0.08×(level-1)) × feverMult × (1 + min(0.4, bonus))) × kindMult */
export function calcArcadeScore(params: {
  text: string;
  lang: Lang;
  level: number;
  combo: number;
  clean: boolean;
  quick: boolean;
  clutch: boolean;
  kind: WordKind;
}): { points: number; tag?: FxEvent["tag"] } {
  const k = Math.max(1, jamoKeyCount(params.text, params.lang));
  const tier = feverTierOf(params.combo);
  const fMult = feverMultiplier(tier);
  const levelMult = 1 + Math.max(0, params.level - 1) * 0.08;
  const bonus = Math.min(
    0.4,
    (params.clean ? 0.15 : 0) + (params.quick ? 0.15 : 0) + (params.clutch ? 0.25 : 0),
  );
  const kindMult = params.kind === "boss" ? 3 : params.kind === "gold" ? 2 : 1;
  const points = Math.round(k * 6 * levelMult * fMult * (1 + bonus) * kindMult);

  let tag: FxEvent["tag"];
  if (params.kind === "boss") tag = "BOSS";
  else if (params.kind === "heal") tag = "HEAL";
  else if (params.kind === "freeze") tag = "FREEZE";
  else if (params.kind === "time") tag = "TIME";
  else if (tier === 3) tag = "OVERDRIVE";
  else if (params.clutch) tag = "CLUTCH";
  else if (params.clean) tag = "CLEAN";
  else if (params.quick) tag = "QUICK";

  return { points, tag };
}

/** 실시간/결과 CPM(타/분) — 클리어 자모 수 ÷ 활동 시간(분). */
export function calcCpm(stats: ArcadeStats): number {
  if (stats.activeMs < 1500 || stats.clearedJamo <= 0) return 0;
  return Math.round((stats.clearedJamo * 60000) / stats.activeMs);
}

/** 정확도(%) — correct / (correct + error). */
export function calcAccuracy(stats: ArcadeStats): number {
  const total = stats.correctKeys + stats.errorKeys;
  if (total <= 0) return 100;
  return Math.round((stats.correctKeys / total) * 100);
}

const GAME_CPM_SCALE: Record<"falling" | "defense" | "bubble" | "speed", number> = {
  falling: 0.55,
  defense: 0.52,
  bubble: 0.85,
  speed: 1.0,
};

/** 결과 랭크 산출 — 5초 미만 세션은 "-".
 *  생존형 게임은 스폰 공급량 천장을, 터치(천지인 등)는 입력 방식 차이를 보정한다. */
export function calcArcadeRank(
  stats: ArcadeStats,
  isTouch = false,
  gameId: "falling" | "defense" | "bubble" | "speed" = "speed",
): ArcadeRank {
  if (stats.activeMs < 5000 || stats.cleared === 0) return "-";
  const cpm = calcCpm(stats);
  const acc = calcAccuracy(stats);
  const scale = GAME_CPM_SCALE[gameId] * (isTouch ? 0.6 : 1.0);
  if (cpm >= Math.round(300 * scale) && acc >= 96) return "S";
  if (cpm >= Math.round(220 * scale) && acc >= 92) return "A";
  if (cpm >= Math.round(150 * scale) && acc >= 88) return "B";
  if (cpm >= Math.round(90 * scale) && acc >= 80) return "C";
  return "D";
}

/** 양방향 자모 접두 충돌 검사 — "눈"과 "눈물", "가"와 "가방"이 화면에 동시에 뜨지 않게 차단. */
export function hasPrefixConflict(cand: string, existing: readonly string[], lang: Lang): boolean {
  if (existing.length === 0) return false;
  if (lang === "en") {
    const c = cand.toLowerCase();
    return existing.some((w) => {
      const e = w.toLowerCase();
      return c.startsWith(e) || e.startsWith(c);
    });
  }
  const cj = jamoSequence(cand);
  return existing.some((w) => {
    const ej = jamoSequence(w);
    const minLen = Math.min(cj.length, ej.length);
    if (minLen === 0) return false;
    for (let i = 0; i < minLen; i += 1) {
      if (cj[i] !== ej[i]) return false;
    }
    return true;
  });
}

/** 단어 칩 폭 추정(%) — 모바일 보수 폭(480px 논리 필드 기준)으로 AABB 이격 계산. */
export function estimateWordWidthPct(text: string, lang: Lang, isBoss = false): number {
  const len = Array.from(text).length;
  const charPx = lang === "ko" ? 24 : 14;
  const padPx = isBoss ? 44 : 28;
  const px = len * charPx * (isBoss ? 1.25 : 1) + padPx;
  return Math.min(44, (px / 480) * 100);
}

/** 랭크별 대표 색상 (WCAG AA 다크 배경 대비 확보). */
export const RANK_COLOR: Record<ArcadeRank, string> = {
  S: "#fde047",
  A: "#38bdf8",
  B: "#34d399",
  C: "#fb923c",
  D: "#a3aabd",
  "-": "#757d99",
};

/** 랭크 서열 비교 (높을수록 우수). */
export const RANK_ORDER: Record<ArcadeRank, number> = {
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
  "-": 0,
};
