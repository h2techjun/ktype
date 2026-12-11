import { create } from "zustand";
import {
  emptyType,
  applyType,
  applyTap,
  typeText,
  hasTypeError,
  textComplete,
  correctCells,
  type TypeState,
  type Lang,
} from "../typing/engine";
import { findStage, stagesFor, KIND_LABEL, type StageKind, type TypingStage } from "../data";
import { buildQuickStage } from "../quick/quickRound";

// 브라우저 런타임 타임스탬프(워크플로 스크립트가 아닌 앱 코드라 Date.now 사용 가능).
const now = (): number => Date.now();

export type GamePhase = "select" | "playing" | "done";
export type HitKind = "key" | "correct" | "error" | "complete" | null;

/** 아이템 완성 후 완성된 글자를 보여주는 시간(ms). 이 동안 온 키는 다음 아이템으로 바로 넘긴다. */
export const ITEM_HOLD_MS = 650;
/** 오타 자동 리셋 직후 습관적으로 누른 Backspace 1회를 흡수하는 보호 시간(ms). */
const ERROR_BACKSPACE_GUARD_MS = 260;

interface GameState {
  phase: GamePhase;
  stageId: string | null;
  /** 커리큘럼 밖 가상 스테이지(스피드체크). 있으면 findStage 대신 이것을 쓴다. */
  customStage: TypingStage | null;
  lang: Lang;
  itemIndex: number;
  typed: TypeState;
  // 통계
  startMs: number | null;
  /** 현재 문장(항목)을 첫 글자 치기 시작한 시각. 문장이 끝나거나 다음 문장 대기 중이면 null(타이머 정지). */
  itemStartMs: number | null;
  /** 이전 문장들에서 실제로 타이핑한 누적 시간(ms). */
  elapsedActiveMs: number;
  nowMs: number;
  keystrokes: number;
  correctKeys: number;
  errorKeys: number;
  combo: number;
  maxCombo: number;
  correctSyllables: number;
  itemPrevCorrect: number;
  /** 아이템 완성 → 다음으로 넘어가기 전 "보여주기" 구간. */
  itemDone: boolean;
  holdStartMs: number | null;
  /** 방금 버린 오타 글자(피드백 표시용). */
  lastWrong: string | null;
  /** 마지막 오타 발생 시각(습관적 백스페이스 보호용). */
  lastErrorMs: number | null;
  // 사운드·이펙트 트리거
  lastHit: HitKind;
  hitSeq: number;
  // 파생 조회
  currentStage(): TypingStage | undefined;
  currentTarget(): string;
  // 액션
  startStage(id: string, lang: Lang): void;
  /** 스피드체크 — 무작위 짧은 문장 3개로 즉시 시작(스테이지 선택 없음). */
  startQuick(lang: Lang): void;
  /** 전체 랜덤 믹스 — 해당 카테고리 전체 풀에서 무작위로 뽑아 시작. */
  startRandomMix(kind: StageKind, lang: Lang): void;
  pressKey(code: string, key: string, shift: boolean): void;
  /** 천지인 자판 탭 하나(모바일 입력 경로). */
  tapKey(tap: string): void;
  tick(): void;
  /** 보여주기 구간이 끝났을 때 다음 아이템(또는 결과)으로. */
  advanceItem(): void;
  backToSelect(): void;
}

const freshState = (lang: Lang) => ({
  itemIndex: 0,
  typed: emptyType(lang),
  startMs: null as number | null,
  itemStartMs: null as number | null,
  elapsedActiveMs: 0,
  nowMs: 0,
  keystrokes: 0,
  correctKeys: 0,
  errorKeys: 0,
  combo: 0,
  maxCombo: 0,
  correctSyllables: 0,
  itemPrevCorrect: 0,
  itemDone: false,
  holdStartMs: null as number | null,
  lastWrong: null as string | null,
  lastErrorMs: null as number | null,
  lastHit: null as HitKind,
  hitSeq: 0,
});

export const useGameStore = create<GameState>((set, get) => ({
  phase: "select",
  stageId: null,
  customStage: null,
  lang: "ko",
  ...freshState("ko"),

  currentStage: () => {
    const { stageId, customStage } = get();
    if (customStage && stageId === customStage.id) return customStage;
    return stageId ? findStage(stageId) : undefined;
  },
  currentTarget: () => {
    const st = get().currentStage();
    return st ? st.items[get().itemIndex]?.text ?? "" : "";
  },

  startStage: (id, lang) => {
    if (!findStage(id)) return;
    set({ phase: "playing", stageId: id, customStage: null, lang, ...freshState(lang) });
  },

  startQuick: (lang) => {
    const stage = buildQuickStage(lang);
    set({ phase: "playing", stageId: stage.id, customStage: stage, lang, ...freshState(lang) });
  },

  startRandomMix: (kind, lang) => {
    const pool = stagesFor(lang)
      .filter((st) => st.kind === kind)
      .flatMap((st) => st.items);
    if (pool.length === 0) return;
    // Fisher-Yates 셔플 후 카테고리별 적정 분량(단어 30 · 짧은글 15 · 긴글 8) 추출
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const count = kind === "word" ? 30 : kind === "short" ? 15 : 8;
    const stage: TypingStage = {
      id: `mix:${lang}:${kind}`,
      kind,
      order: 0,
      title: {
        ko: `🎲 ${KIND_LABEL[kind].ko} 전체 랜덤`,
        en: `🎲 ${KIND_LABEL[kind].en} random mix`,
      },
      items: shuffled.slice(0, Math.min(count, shuffled.length)),
    };
    set({ phase: "playing", stageId: stage.id, customStage: stage, lang, ...freshState(lang) });
  },

  backToSelect: () => set({ phase: "select", stageId: null, customStage: null, ...freshState(get().lang) }),

  tick: () => {
    const s = get();
    // 현재 문장을 치는 중(itemStartMs !== null && !itemDone)일 때만 시간이 흐른다.
    if (s.phase === "playing" && s.itemStartMs !== null && !s.itemDone) {
      set({ nowMs: now() });
    }
  },

  advanceItem: () => {
    const s = get();
    if (s.phase !== "playing" || !s.itemDone) return;
    const stage = s.currentStage();
    if (!stage) return;
    // 문장 완성 순간 이미 타이머가 정지(itemStartMs=null)되어 있으므로
    // 보여주기 구간과 다음 문장 시작 전 대기 시간은 타자 시간에 포함되지 않는다.
    const lastItem = s.itemIndex + 1 >= stage.items.length;
    set({
      itemStartMs: null,
      nowMs: now(),
      phase: lastItem ? "done" : "playing",
      itemIndex: lastItem ? s.itemIndex : s.itemIndex + 1,
      typed: emptyType(s.lang),
      itemPrevCorrect: 0,
      itemDone: false,
      holdStartMs: null,
    });
  },

  pressKey: (code, key, shift) => {
    let s = get();
    if (s.phase !== "playing" || !s.currentStage()) return;
    if (key === "Backspace") {
      if (s.itemDone) return;
      // 오타 자동 리셋 직후 습관적으로 누른 Backspace 1회는 멀쩡한 앞글자를 지우지 않도록 보호한다.
      if (s.lastErrorMs != null && now() - s.lastErrorMs <= ERROR_BACKSPACE_GUARD_MS) {
        set({ lastErrorMs: null });
        return;
      }
      // 백스페이스 — 통계 미집계. itemPrevCorrect(콤보 high-water)는 낮추지 않는다.
      set({ typed: applyType(s.typed, code, key, shift), lastErrorMs: null });
      return;
    }
    if (s.itemDone) {
      // 보여주기 도중 친 키 = 빠른 타자. 기다리게 하지 않고 다음 아이템에 바로 적용한다.
      get().advanceItem();
      s = get();
      if (s.phase !== "playing") return;
    }
    const next = applyType(s.typed, code, key, shift);
    if (next === s.typed) return; // 게임과 무관한 키
    commitInput(next);
  },

  tapKey: (tap) => {
    let s = get();
    if (s.phase !== "playing" || !s.currentStage()) return;
    if (tap === "Backspace") {
      if (s.itemDone) return;
      set({ typed: applyTap(s.typed, tap, now()) });
      return;
    }
    if (s.itemDone) {
      get().advanceItem();
      s = get();
      if (s.phase !== "playing") return;
    }
    commitInput(applyTap(s.typed, tap, now()));
  },
}));

/** 오타가 난 입력을 마지막 정타 상태로 되돌린다.
 *  물리 키보드는 한 자모만 물리면 되지만, 천지인은 조합이 끝나 "확정되는 순간" 오타가
 *  드러나므로(예: 코 ← 노) 틀린 음절 전체를 걷어내야 다시 칠 수 있다.
 *  조합 중(seq/key)인 상태에 멈추면 다음 탭이 계속 오판되므로 확정 상태까지 물린다. */
export function revertToCorrect(s: TypeState, target: string): TypeState {
  let cur = s;
  for (let i = 0; i < 64; i += 1) {
    const composing = cur.lang === "ko" && (cur.tap.seq !== "" || cur.tap.key !== null);
    if (typeText(cur) === "" && !composing) return cur;
    if (!composing && !hasTypeError(cur, target)) return cur;
    cur = applyType(cur, "Backspace", "Backspace", false);
  }
  return emptyType(s.lang);
}

/** 물리 키보드·천지인 자판 공통 — 입력 결과를 통계·진행에 반영한다.
 *  두 입력 경로가 같은 채점 로직을 쓰도록 한 곳에 모았다.
 *
 *  오타 정책 = 자동 리셋. 틀린 입력은 버리고 오타만 집계해, 백스페이스 없이 바로
 *  정타를 다시 칠 수 있다(초보는 백스페이스 위치도 헤맨다 — 마스터 지시).
 *  완성 정책 = 보여주기. 마지막 글자가 조합되는 것까지 화면에 남긴 뒤 넘어간다. */
/** 실제 타이핑 경과 시간(ms) — 문장을 치는 동안만 누적되고, 문장 종료~다음 문장 시작 전에는 멈춘다. */
export function activeElapsedMs(s: {
  elapsedActiveMs: number;
  itemStartMs: number | null;
  nowMs: number;
}): number {
  if (s.itemStartMs === null) return s.elapsedActiveMs;
  return s.elapsedActiveMs + Math.max(0, s.nowMs - s.itemStartMs);
}

function commitInput(nextTyped: TypeState): void {
  const set = useGameStore.setState;
  const s = useGameStore.getState();
  const stage = s.currentStage();
  if (!stage) return;
  const target = stage.items[s.itemIndex]?.text ?? "";
  const lang = s.lang;

  const ts = now();
  const startMs = s.startMs ?? ts;
  const itemStartMs = s.itemStartMs ?? ts;
  const after = typeText(nextTyped);
  const wrong = hasTypeError(nextTyped, target);
  const hitSeq = s.hitSeq + 1;
  const keystrokes = s.keystrokes + 1;

  if (wrong) {
    const cells = Array.from(after);
    set({
      typed: revertToCorrect(nextTyped, target),
      keystrokes, errorKeys: s.errorKeys + 1, combo: 0,
      startMs, itemStartMs, nowMs: ts,
      lastWrong: cells[cells.length - 1] ?? null,
      lastErrorMs: ts,
      lastHit: "error", hitSeq,
    });
    return;
  }

  let { combo, maxCombo, itemPrevCorrect } = s;
  const correctKeys = s.correctKeys + 1;
  let syllableCompleted = false;
  const cn = correctCells(after, target, lang);
  if (cn > itemPrevCorrect) {
    combo += cn - itemPrevCorrect;
    maxCombo = Math.max(maxCombo, combo);
    itemPrevCorrect = cn;
    syllableCompleted = true;
  }

  if (textComplete(after, target, lang)) {
    const itemDuration = Math.max(0, ts - itemStartMs);
    set({
      typed: nextTyped, keystrokes, correctKeys, combo, maxCombo, itemPrevCorrect,
      correctSyllables: s.correctSyllables + Array.from(target).length,
      startMs,
      itemStartMs: null, // 문장 끝 → 타수 타이머 즉시 정지
      elapsedActiveMs: s.elapsedActiveMs + itemDuration,
      nowMs: ts,
      itemDone: true, holdStartMs: ts,
      lastHit: "complete", hitSeq,
    });
    return;
  }

  const lastHit: HitKind = syllableCompleted ? "correct" : "key";
  set({
    typed: nextTyped, keystrokes, correctKeys, combo, maxCombo,
    itemPrevCorrect, startMs, itemStartMs, nowMs: ts, lastErrorMs: null, lastHit, hitSeq,
  });
}
