import { KO_WORDS } from "../data/ko/words";
import { EN_WORDS } from "../data/en/words";
import type { Lang } from "../typing/engine";

// 아케이드 게임용 단어 풀 — 학습 코퍼스(KO_WORDS / EN_WORDS)를 전부 재사용하고
// 게임 전용 어휘를 더해 중복을 제거한다. 모든 단어에 뜻(gloss)이 포함된다.
export interface GameWord {
  text: string;
  roman: string;
  gloss: string;
}

const dedupe = (list: GameWord[]): GameWord[] => {
  const seen = new Set<string>();
  return list.filter((w) => {
    if (seen.has(w.text)) return false;
    seen.add(w.text);
    return true;
  });
};

const FROM_KO_CORPUS: GameWord[] = KO_WORDS.flatMap((s) =>
  s.items.map((i) => ({ text: i.text, roman: i.roman ?? "", gloss: i.gloss ?? "" })),
);

const EXTRA_KO: GameWord[] = [
  { text: "식당", roman: "sikdang", gloss: "restaurant" },
  { text: "포도", roman: "podo", gloss: "grape" },
  { text: "토마토", roman: "tomato", gloss: "tomato" },
  { text: "눈", roman: "nun", gloss: "snow / eye" },
  { text: "비", roman: "bi", gloss: "rain" },
  { text: "바나나", roman: "banana", gloss: "banana" },
  { text: "오렌지", roman: "orenji", gloss: "orange" },
  { text: "파스타", roman: "paseuta", gloss: "pasta" },
  { text: "도넛", roman: "doneot", gloss: "donut" },
  { text: "지구", roman: "jigu", gloss: "Earth" },
  { text: "우주", roman: "uju", gloss: "space" },
  { text: "은하수", roman: "eunhasu", gloss: "Milky Way" },
  { text: "혜성", roman: "hyeseong", gloss: "comet" },
  { text: "행성", roman: "haengseong", gloss: "planet" },
  { text: "번개", roman: "beongae", gloss: "lightning" },
  { text: "천둥", roman: "cheondung", gloss: "thunder" },
  { text: "보석", roman: "boseok", gloss: "gem" },
  { text: "왕관", roman: "wanggwan", gloss: "crown" },
  { text: "방패", roman: "bangpae", gloss: "shield" },
  { text: "마법", roman: "mabeop", gloss: "magic" },
];

export const GAME_WORDS: GameWord[] = dedupe([...FROM_KO_CORPUS, ...EXTRA_KO]);

const FROM_EN_CORPUS: GameWord[] = EN_WORDS.flatMap((s) =>
  s.items.map((i) => ({ text: i.text, roman: "", gloss: i.gloss ?? "" })),
);

const EXTRA_EN: GameWord[] = (
  [
    ["cat", "고양이"], ["dog", "개"], ["run", "달리다"], ["fun", "재미"],
    ["big", "큰"], ["red", "빨강"], ["hot", "뜨거운"], ["box", "상자"], ["cup", "컵"],
    ["fish", "물고기"], ["home", "집"], ["food", "음식"], ["green", "초록"],
    ["planet", "행성"], ["summer", "여름"], ["winter", "겨울"], ["autumn", "가을"],
    ["spring", "봄"], ["magic", "마법"], ["shield", "방패"], ["comet", "혜성"],
    ["galaxy", "은하"], ["spark", "불꽃"], ["rhythm", "리듬"], ["pixel", "픽셀"],
  ] as Array<[string, string]>
).map(([text, gloss]) => ({ text, roman: "", gloss }));

export const EN_GAME_WORDS: GameWord[] = dedupe([...FROM_EN_CORPUS, ...EXTRA_EN]);

/** 언어·최대 길이에 맞는 단어 하나를 무작위로. exclude 에 담긴 화면 내 중복 단어는 피한다. */
export function pickWord(lang: Lang, maxLen = 4, exclude?: ReadonlySet<string>): GameWord {
  const all = lang === "en" ? EN_GAME_WORDS : GAME_WORDS;
  const byLen = all.filter((w) => Array.from(w.text).length <= maxLen);
  const base = byLen.length > 0 ? byLen : all;
  if (exclude && exclude.size > 0) {
    const unique = base.filter((w) => !exclude.has(w.text));
    if (unique.length > 0) return unique[Math.floor(Math.random() * unique.length)];
  }
  return base[Math.floor(Math.random() * base.length)];
}
