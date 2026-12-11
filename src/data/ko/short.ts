import type { TypingStage } from "../types";
import { KO_SHORT_PART1 } from "./shortPart1";
import { KO_SHORT_PART2 } from "./shortPart2";
import { KO_SHORT_PART3 } from "./shortPart3";

// 한글 짧은글 통합 코퍼스 — 21개 테마 × 20문장 = 420문장 (전 항목 뜻 포함).
export const KO_SHORT: TypingStage[] = [
  ...KO_SHORT_PART1,
  ...KO_SHORT_PART2,
  ...KO_SHORT_PART3,
];
