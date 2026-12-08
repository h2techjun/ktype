import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Lang } from "../typing/engine";

export type ArcadeGameId = "falling" | "defense" | "bubble" | "speed";

interface ArcadeBestState {
  /** key = `${gameId}:${lang}` → 최고 점수 */
  scores: Record<string, number>;
  recordScore(gameId: ArcadeGameId, lang: Lang, score: number): boolean;
  getBest(gameId: ArcadeGameId, lang: Lang): number;
}

const keyOf = (gameId: ArcadeGameId, lang: Lang) => `${gameId}:${lang}`;

export const useArcadeBestStore = create<ArcadeBestState>()(
  persist(
    (set, get) => ({
      scores: {},
      recordScore: (gameId, lang, score) => {
        if (score <= 0) return false;
        const k = keyOf(gameId, lang);
        const prev = get().scores[k] ?? 0;
        if (score > prev) {
          set({ scores: { ...get().scores, [k]: score } });
          return true;
        }
        return false;
      },
      getBest: (gameId, lang) => get().scores[keyOf(gameId, lang)] ?? 0,
    }),
    { name: "ktype-arcade-best:v1" },
  ),
);
