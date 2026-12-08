import type { TypingStage } from "../types";
import { EN_WORDS_PART1 } from "./wordsPart1";
import { EN_WORDS_PART2 } from "./wordsPart2";

// 영문 단어 통합 코퍼스 — 12개 테마 × 45단어 = 540단어 (전 항목 한국어 뜻 포함).
export const EN_WORDS: TypingStage[] = [
  ...EN_WORDS_PART1,
  ...EN_WORDS_PART2,
];
