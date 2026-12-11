import { KO_WORDS } from "../data/ko/words";
import { EN_WORDS } from "../data/en/words";
import type { Lang } from "../typing/engine";
import { hasPrefixConflict } from "./arcadeCore";

// 아케이드 게임용 단어 풀 — 학습 코퍼스(KO_WORDS / EN_WORDS)를 전부 재사용하고
// 게임 전용 어휘(보스용 4~5자 포함)를 더해 중복을 제거한다. 모든 단어에 뜻(gloss)이 포함된다.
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
  // 보스·후반 4~5자 아케이드 어휘(공백 0개)
  { text: "우주정거장", roman: "ujujeonggeojang", gloss: "space station" },
  { text: "별똥별우주", roman: "byeolddongbyeoluju", gloss: "meteor cosmos" },
  { text: "인공위성", roman: "ingongwiseong", gloss: "satellite" },
  { text: "태양계행성", roman: "taeyanggyehaengseong", gloss: "solar planet" },
  { text: "초신성폭발", roman: "chosinseongpokbal", gloss: "supernova" },
  { text: "블랙홀중력", roman: "beullaekholjungnyeok", gloss: "black hole" },
  { text: "광속비행선", roman: "gwangsokbihaengseon", gloss: "lightspeed ship" },
  { text: "성운탐사선", roman: "seonguntamsaseon", gloss: "nebula probe" },
  { text: "오로라빛깔", roman: "ororabitkkal", gloss: "aurora glow" },
  { text: "방어막가동", roman: "bangeomakgadong", gloss: "shield active" },
  { text: "심해탐험대", roman: "simhaetamheomdae", gloss: "deep sea team" },
  { text: "무지개다리", roman: "mujigaedari", gloss: "rainbow bridge" },
  { text: "번개폭풍우", roman: "beongaepokpungu", gloss: "thunderstorm" },
  { text: "황금나침반", roman: "hwanggeumnachimban", gloss: "golden compass" },
  { text: "시간여행자", roman: "siganyeohaengja", gloss: "time traveler" },
  { text: "수정동굴속", roman: "sujeongdonggulsok", gloss: "crystal cavern" },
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
    // 보스·후반 영문 어휘
    ["supernova", "초신성"], ["asteroid", "소행성"], ["starlight", "별빛"],
    ["fortress", "요새"], ["overdrive", "오버드라이브"], ["hurricane", "허리케인"],
    ["labyrinth", "미궁"], ["chronicle", "연대기"], ["nebula", "성운"],
    ["sentinel", "파수꾼"], ["vanguard", "선봉대"], ["quantum", "양자"],
  ] as Array<[string, string]>
).map(([text, gloss]) => ({ text, roman: "", gloss }));

export const EN_GAME_WORDS: GameWord[] = dedupe([...FROM_EN_CORPUS, ...EXTRA_EN]);

export interface PickWordOptions {
  minLen?: number;
  maxLen?: number;
  exclude?: ReadonlySet<string>;
  /** 화면에 떠 있는 단어 목록 — 양방향 자모 접두 충돌을 막는다. */
  existingTexts?: readonly string[];
  rng?: () => number;
}

/** 언어·길이 범위에 맞는 단어 하나를 무작위로.
 *  기존 시그니처 `pickWord(lang, maxLen, exclude)`와 100% 호환되며, 옵션 객체도 지원한다. */
export function pickWord(
  lang: Lang,
  maxLenOrOpts: number | PickWordOptions = 4,
  exclude?: ReadonlySet<string>,
): GameWord {
  const opts: PickWordOptions =
    typeof maxLenOrOpts === "number"
      ? { maxLen: maxLenOrOpts, exclude }
      : maxLenOrOpts;

  const minLen = opts.minLen ?? 1;
  const maxLen = opts.maxLen ?? 4;
  const rng = opts.rng ?? Math.random;
  const existing = opts.existingTexts ?? (opts.exclude ? Array.from(opts.exclude) : []);
  const excludeSet = opts.exclude ?? new Set(existing);

  const all = lang === "en" ? EN_GAME_WORDS : GAME_WORDS;

  const tryFilter = (lo: number, hi: number, checkPrefix: boolean): GameWord[] =>
    all.filter((w) => {
      const len = Array.from(w.text).length;
      if (len < lo || len > hi) return false;
      if (excludeSet.has(w.text)) return false;
      if (checkPrefix && hasPrefixConflict(w.text, existing, lang)) return false;
      return true;
    });

  // 1단계: 정확히 [minLen, maxLen] + 중복/접두 충돌 배제
  let pool = tryFilter(minLen, maxLen, true);
  // 2단계: 풀이 비면 상한을 1~2글자 넓혀서 접두 충돌 배제 유지
  if (pool.length === 0) pool = tryFilter(Math.max(1, minLen - 1), maxLen + 2, true);
  // 3단계: 그래도 비면 전체 풀에서 접두 충돌 배제
  if (pool.length === 0) pool = tryFilter(1, 99, true);
  // 4단계: 최후 폴백(중복만 배제)
  if (pool.length === 0) pool = tryFilter(1, 99, false);
  if (pool.length === 0) pool = all;

  return pool[Math.floor(rng() * pool.length)];
}
