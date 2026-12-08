import type { TypingStage } from "../types";
import { KO_LONG_PART1 } from "./longPart1";
import { KO_LONG_PART2 } from "./longPart2";

// 한글 긴글 통합 코퍼스 — 15개 테마 × 7문장 = 105문장 (전 항목 뜻 포함).
export const KO_LONG: TypingStage[] = [
  ...KO_LONG_PART1,
  ...KO_LONG_PART2,
];
