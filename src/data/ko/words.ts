import type { TypingStage } from "../types";
import { KO_WORDS_PART1 } from "./wordsPart1";
import { KO_WORDS_PART2 } from "./wordsPart2";
import { KO_WORDS_PART3 } from "./wordsPart3";
import { KO_WORDS_PART4 } from "./wordsPart4";

// 한글 단어 통합 코퍼스 — 20개 테마 × 50단어 = 1,000단어 (전 항목 뜻 포함).
export const KO_WORDS: TypingStage[] = [
  ...KO_WORDS_PART1,
  ...KO_WORDS_PART2,
  ...KO_WORDS_PART3,
  ...KO_WORDS_PART4,
];
