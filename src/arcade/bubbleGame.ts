import {
  emptyType,
  typeText,
  textComplete,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { applyInput, isEraseInput, type InputAction } from "./inputAction";
import { arcadeMatchesAny } from "./match";
import { pickWord, type GameWord } from "./words";

// 버블 팝 — 떠다니는 단어 버블을 타이핑해 터뜨린다. 60초 점수 어택.
export const BUBBLE_DURATION = 60000;
const MAX_BUBBLES = 6;
const MIN_BUBBLES = 2;
const maxLenFor = (lang: Lang): number => (lang === "en" ? 5 : 3);

export interface Bubble {
  id: number;
  word: GameWord;
  xPct: number;
  yPct: number;
  vx: number;
  vy: number;
}

export interface BubbleFx {
  id: number;
  xPct: number;
  yPct: number;
  points: number;
  combo: number;
  text: string;
}

export interface BubbleState {
  lang: Lang;
  bubbles: Bubble[];
  typed: TypeState;
  score: number;
  combo: number;
  maxCombo: number;
  popped: number;
  timeLeftMs: number;
  status: "playing" | "over";
  nextId: number;
  spawnTimer: number;
  fxSeq: number;
  fxPos: { xPct: number; yPct: number } | null;
  fx: BubbleFx | null;
  shake: number;
}

export type BubbleAction =
  | { t: "tick"; dt: number }
  | InputAction
  | { t: "reset" };

function makeBubble(id: number, lang: Lang, existing: readonly Bubble[]): Bubble {
  const ang = Math.random() * Math.PI * 2;
  const spd = 0.006 + Math.random() * 0.006;
  const exclude = new Set(existing.map((b) => b.word.text));
  return {
    id,
    word: pickWord(lang, maxLenFor(lang), exclude),
    xPct: 16 + Math.random() * 68,
    yPct: 16 + Math.random() * 64,
    vx: Math.cos(ang) * spd,
    vy: Math.sin(ang) * spd,
  };
}

export function initBubble(lang: Lang): BubbleState {
  let id = 1;
  const bubbles: Bubble[] = [];
  for (let i = 0; i < 3; i += 1) {
    bubbles.push(makeBubble(id++, lang, bubbles));
  }
  return {
    lang,
    bubbles,
    typed: emptyType(lang),
    score: 0,
    combo: 0,
    maxCombo: 0,
    popped: 0,
    timeLeftMs: BUBBLE_DURATION,
    status: "playing",
    nextId: id,
    spawnTimer: 1800,
    fxSeq: 0,
    fxPos: null,
    fx: null,
    shake: 0,
  };
}

function bounce(b: Bubble, dt: number): Bubble {
  let xPct = b.xPct + b.vx * dt;
  let yPct = b.yPct + b.vy * dt;
  let vx = b.vx;
  let vy = b.vy;
  if (xPct < 10 || xPct > 88) {
    vx = -vx;
    xPct = Math.max(10, Math.min(88, xPct));
  }
  if (yPct < 10 || yPct > 82) {
    vy = -vy;
    yPct = Math.max(10, Math.min(82, yPct));
  }
  return { ...b, xPct, yPct, vx, vy };
}

export function bubbleReducer(s: BubbleState, a: BubbleAction): BubbleState {
  if (a.t === "reset") return initBubble(s.lang);

  if (a.t === "tick") {
    if (s.status !== "playing") return s;
    const timeLeftMs = s.timeLeftMs - a.dt;
    if (timeLeftMs <= 0) return { ...s, timeLeftMs: 0, status: "over" };
    let bubbles = s.bubbles.map((b) => bounce(b, a.dt));
    let spawnTimer = s.spawnTimer - a.dt;
    let nextId = s.nextId;
    // 버블이 MIN_BUBBLES 미만이면 대기 없이 즉시 리스폰해 끊김 없는 쾌감을 유지한다.
    if (bubbles.length < MIN_BUBBLES) {
      bubbles = [...bubbles, makeBubble(nextId, s.lang, bubbles)];
      nextId += 1;
      spawnTimer = 1800;
    } else if (spawnTimer <= 0 && bubbles.length < MAX_BUBBLES) {
      spawnTimer += 2100;
      bubbles = [...bubbles, makeBubble(nextId, s.lang, bubbles)];
      nextId += 1;
    }
    return { ...s, bubbles, timeLeftMs, spawnTimer, nextId, fxPos: null, fx: null };
  }

  if (s.status !== "playing") return s;

  if (isEraseInput(a)) {
    return { ...s, typed: applyInput(s.typed, a) };
  }

  const nextTyped = applyInput(s.typed, a);
  if (nextTyped === s.typed) return s;
  const txt = typeText(nextTyped);

  const hit = s.bubbles.find((b) => textComplete(txt, b.word.text, s.lang));
  if (hit) {
    const combo = s.combo + 1;
    const points = Array.from(hit.word.text).length * 15 + Math.min(combo, 15) * 5;
    return {
      ...s,
      bubbles: s.bubbles.filter((b) => b.id !== hit.id),
      typed: emptyType(s.lang),
      score: s.score + points,
      combo,
      maxCombo: Math.max(s.maxCombo, combo),
      popped: s.popped + 1,
      fxSeq: s.fxSeq + 1,
      fxPos: { xPct: hit.xPct, yPct: hit.yPct },
      fx: { id: hit.id, xPct: hit.xPct, yPct: hit.yPct, points, combo, text: hit.word.text },
    };
  }

  if (arcadeMatchesAny(nextTyped, s.bubbles.map((b) => b.word.text))) {
    return { ...s, typed: nextTyped, fx: null };
  }

  // 오타 — 이전 정상 입력은 유지 + 콤보 리셋
  return { ...s, typed: s.typed, combo: 0, shake: s.shake + 1, fx: null };
}
