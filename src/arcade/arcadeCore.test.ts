import { describe, it, expect } from "vitest";
import {
  calcArcadeRank,
  calcArcadeScore,
  calcCpm,
  feverMultiplier,
  feverTierOf,
  hasPrefixConflict,
  jamoKeyCount,
} from "./arcadeCore";
import { EN_GAME_WORDS, GAME_WORDS, pickWord } from "./words";
import { gameLabels } from "./labels";
import { fallingReducer, initFalling, type FallingState } from "./fallingGame";
import { bubbleReducer, initBubble, type BubbleState } from "./bubbleGame";
import { speedReducer, initSpeed } from "./speedGame";
import { DUBEOLSIK_LAYOUT } from "../hangul/dubeolsik";
import { jamoSequence } from "../hangul/ime";
import { typeText } from "../typing/engine";

const J2C: Record<string, { code: string; shift: boolean }> = {};
for (const [code, cap] of Object.entries(DUBEOLSIK_LAYOUT)) {
  J2C[cap.normal] = { code, shift: false };
  if (cap.shift) J2C[cap.shift] = { code, shift: true };
}

function typeKoFalling(s: FallingState, word: string): FallingState {
  for (const j of jamoSequence(word)) {
    const k = J2C[j];
    s = fallingReducer(s, { t: "key", code: k.code, key: "x", shift: k.shift });
  }
  return s;
}

describe("arcadeCore — 접두 충돌·단어 풀·공식·랭크", () => {
  it("모든 아케이드 단어(KO/EN)는 공백을 포함하지 않는다", () => {
    expect(GAME_WORDS.every((w) => !w.text.includes(" "))).toBe(true);
    expect(EN_GAME_WORDS.every((w) => !w.text.includes(" "))).toBe(true);
  });

  it("양방향 자모 접두 충돌을 정확히 감지한다", () => {
    expect(hasPrefixConflict("눈", ["눈물"], "ko")).toBe(true);
    expect(hasPrefixConflict("눈물", ["눈"], "ko")).toBe(true);
    expect(hasPrefixConflict("가", ["가방"], "ko")).toBe(true);
    expect(hasPrefixConflict("사과", ["포도"], "ko")).toBe(false);
    expect(hasPrefixConflict("cat", ["catalog"], "en")).toBe(true);
    expect(hasPrefixConflict("dog", ["cat"], "en")).toBe(false);
  });

  it("pickWord는 화면 단어와 접두 충돌 없는 단어를 뽑는다 (200회)", () => {
    const existing = ["눈", "사과", "별"];
    for (let i = 0; i < 200; i += 1) {
      const w = pickWord("ko", { minLen: 2, maxLen: 4, existingTexts: existing });
      expect(hasPrefixConflict(w.text, existing, "ko")).toBe(false);
    }
  });

  it("피버 티어 및 배율 상한(×2.0) 검증", () => {
    expect(feverTierOf(4)).toBe(0);
    expect(feverTierOf(5)).toBe(1);
    expect(feverTierOf(10)).toBe(2);
    expect(feverTierOf(20)).toBe(3);
    expect(feverMultiplier(3)).toBe(2.0);
  });

  it("점수 공식: 자모 수 기반 + 골드 2배 + 보스 3배", () => {
    const norm = calcArcadeScore({ text: "행성", lang: "ko", level: 1, combo: 1, clean: false, quick: false, clutch: false, kind: "normal" });
    const gold = calcArcadeScore({ text: "행성", lang: "ko", level: 1, combo: 1, clean: false, quick: false, clutch: false, kind: "gold" });
    const boss = calcArcadeScore({ text: "행성", lang: "ko", level: 1, combo: 1, clean: false, quick: false, clutch: false, kind: "boss" });
    expect(jamoKeyCount("행성", "ko")).toBe(6);
    expect(gold.points).toBe(norm.points * 2);
    expect(boss.points).toBe(norm.points * 3);
  });

  it("랭크: 5초 미만은 '-', 고속+고정확도는 S", () => {
    expect(calcArcadeRank({ correctKeys: 10, errorKeys: 0, clearedJamo: 10, cleared: 2, cleanClears: 2, activeMs: 3000 })).toBe("-");
    const sStats = { correctKeys: 100, errorKeys: 1, clearedJamo: 320, cleared: 40, cleanClears: 39, activeMs: 60000 };
    expect(calcCpm(sStats)).toBe(320);
    expect(calcArcadeRank(sStats)).toBe("S");
  });

  it("labels.ts의 ko/en 모든 키가 비어 있지 않다", () => {
    const ko = gameLabels("ko");
    const en = gameLabels("en");
    expect(Object.keys(ko).sort()).toEqual(Object.keys(en).sort());
    for (const v of Object.values(ko)) expect(v.length).toBeGreaterThan(0);
    for (const v of Object.values(en)) expect(v.length).toBeGreaterThan(0);
  });
});

describe("신규 아케이드 메카닉 — Space clear · 특수 단어 · NEXT 큐", () => {
  it("Space(clear)는 오타/콤보 리셋 없이 입력 버퍼만 비운다", () => {
    let s: FallingState = {
      ...initFalling("ko"),
      combo: 7,
      fallers: [{ id: 1, word: { text: "사과", roman: "", gloss: "" }, xPct: 50, y: 100 }],
    };
    s = typeKoFalling(s, "사");
    expect(typeText(s.typed)).toBe("사");
    s = fallingReducer(s, { t: "key", code: "Space", key: " ", shift: false });
    expect(typeText(s.typed)).toBe("");
    expect(s.combo).toBe(7);
    expect(s.shake).toBe(0);
  });

  it("프리즈 단어 격추 시 4초 슬로우, 회복 단어는 HP +1", () => {
    let s: FallingState = {
      ...initFalling("ko"),
      lives: 3,
      fallers: [
        { id: 1, word: { text: "눈", roman: "", gloss: "" }, xPct: 30, y: 100, kind: "freeze" },
        { id: 2, word: { text: "포도", roman: "", gloss: "" }, xPct: 70, y: 100, kind: "heal" },
      ],
    };
    s = typeKoFalling(s, "눈");
    expect(s.freezeMs).toBe(4000);
    s = typeKoFalling(s, "포도");
    expect(s.lives).toBe(4);
  });

  it("체인 폭발은 보스에게 면역이며 일반 적 1기를 연쇄 처치한다", () => {
    let s: FallingState = {
      ...initFalling("ko"),
      fallers: [
        { id: 1, word: { text: "별", roman: "", gloss: "" }, xPct: 20, y: 100, kind: "chain" },
        { id: 2, word: { text: "우주정거장", roman: "", gloss: "" }, xPct: 50, y: 300, kind: "boss" },
        { id: 3, word: { text: "포도", roman: "", gloss: "" }, xPct: 80, y: 200, kind: "normal" },
      ],
    };
    s = typeKoFalling(s, "별");
    expect(s.fallers.map((f) => f.id)).toEqual([2]);
  });

  it("버블 팝 타임 단어는 판당 최대 3회까지만 시간을 연장한다", () => {
    let s: BubbleState = {
      ...initBubble("en"),
      timeLeftMs: 20000,
      timeBonusCount: 3,
      bubbles: [{ id: 1, word: { text: "sun", roman: "", gloss: "" }, xPct: 50, yPct: 50, vx: 0, vy: 0, kind: "time" }],
    };
    for (const ch of "sun") {
      s = bubbleReducer(s, { t: "key", code: "Key" + ch.toUpperCase(), key: ch, shift: false });
    }
    expect(s.timeLeftMs).toBe(20000);
  });

  it("스피드런은 NEXT×2 프리뷰 큐를 순환하며 보충한다", () => {
    let s = initSpeed("en");
    expect(s.queue).toHaveLength(2);
    const nextExpected = s.queue[0].word.text;
    for (const ch of s.word.text) {
      s = speedReducer(s, { t: "key", code: "Key" + ch.toUpperCase(), key: ch, shift: false });
    }
    expect(s.word.text).toBe(nextExpected);
    expect(s.queue).toHaveLength(2);
  });
});
