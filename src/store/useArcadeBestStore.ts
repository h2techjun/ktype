import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Lang } from "../typing/engine";
import { RANK_ORDER, type ArcadeRank } from "../arcade/arcadeCore";

export type ArcadeGameId = "falling" | "defense" | "bubble" | "speed";

export interface ArcadeRecord {
  bestScore: number;
  bestCpm: number;
  bestAccuracy: number;
  bestRank: ArcadeRank;
  bestCombo: number;
  totalCleared: number;
  plays: number;
}

export interface RecordRunPayload {
  score: number;
  cpm: number;
  accuracy: number;
  rank: ArcadeRank;
  maxCombo: number;
  cleared: number;
}

interface ArcadeBestState {
  /** v2 최고 점수 맵(기존 참조 호환용) */
  scores: Record<string, number>;
  /** v1 시절 점수 보존(공식 개편 전 기록) */
  legacyScores: Record<string, number>;
  /** v2 상세 전적 맵: key = `${gameId}:${lang}` */
  records: Record<string, ArcadeRecord>;
  recordScore(gameId: ArcadeGameId, lang: Lang, score: number): boolean;
  recordRun(gameId: ArcadeGameId, lang: Lang, run: RecordRunPayload): boolean;
  getBest(gameId: ArcadeGameId, lang: Lang): number;
  getRecord(gameId: ArcadeGameId, lang: Lang): ArcadeRecord | null;
}

const keyOf = (gameId: ArcadeGameId, lang: Lang) => `${gameId}:${lang}`;

const emptyRecord = (): ArcadeRecord => ({
  bestScore: 0,
  bestCpm: 0,
  bestAccuracy: 0,
  bestRank: "-",
  bestCombo: 0,
  totalCleared: 0,
  plays: 0,
});

export const useArcadeBestStore = create<ArcadeBestState>()(
  persist(
    (set, get) => ({
      scores: {},
      legacyScores: {},
      records: {},
      recordScore: (gameId, lang, score) => {
        if (score <= 0) return false;
        const k = keyOf(gameId, lang);
        const prev = get().scores[k] ?? 0;
        const prevRec = get().records[k] ?? emptyRecord();
        const isNew = score > prev;
        set({
          scores: isNew ? { ...get().scores, [k]: score } : get().scores,
          records: {
            ...get().records,
            [k]: {
              ...prevRec,
              bestScore: Math.max(prevRec.bestScore, score),
              plays: prevRec.plays + 1,
            },
          },
        });
        return isNew;
      },
      recordRun: (gameId, lang, run) => {
        const k = keyOf(gameId, lang);
        const prevScore = get().scores[k] ?? 0;
        const prevRec = get().records[k] ?? emptyRecord();
        const isNewBest = run.score > 0 && run.score > prevScore;
        const betterRank =
          RANK_ORDER[run.rank] > RANK_ORDER[prevRec.bestRank] ? run.rank : prevRec.bestRank;
        const nextRec: ArcadeRecord = {
          bestScore: Math.max(prevRec.bestScore, run.score),
          bestCpm: Math.max(prevRec.bestCpm, run.cpm),
          bestAccuracy: Math.max(prevRec.bestAccuracy, run.accuracy),
          bestRank: betterRank,
          bestCombo: Math.max(prevRec.bestCombo, run.maxCombo),
          totalCleared: prevRec.totalCleared + Math.max(0, run.cleared),
          plays: prevRec.plays + 1,
        };
        set({
          scores: isNewBest ? { ...get().scores, [k]: run.score } : get().scores,
          records: { ...get().records, [k]: nextRec },
        });
        return isNewBest;
      },
      getBest: (gameId, lang) => get().scores[keyOf(gameId, lang)] ?? 0,
      getRecord: (gameId, lang) => get().records[keyOf(gameId, lang)] ?? null,
    }),
    {
      // 저장 키는 반드시 v1 그대로 유지해야 기존 사용자 기록이 소실되지 않는다.
      name: "ktype-arcade-best:v1",
      version: 2,
      migrate: (persisted: unknown, version: number) => {
        const raw = (persisted && typeof persisted === "object" ? persisted : {}) as Partial<ArcadeBestState>;
        if (version < 2) {
          const oldScores = raw.scores && typeof raw.scores === "object" ? raw.scores : {};
          return {
            scores: {},
            legacyScores: { ...oldScores },
            records: {},
          };
        }
        return {
          scores: raw.scores ?? {},
          legacyScores: raw.legacyScores ?? {},
          records: raw.records ?? {},
        };
      },
    },
  ),
);
