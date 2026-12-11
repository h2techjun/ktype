import { useEffect } from "react";
import { isTypableKey, type Lang } from "../typing/engine";
import type { InputAction } from "./inputAction";
import { sound } from "../lib/sound";

export interface ArcadeInputOptions {
  /** false면 타이핑 입력을 받지 않는다(일시정지·게임오버). 기본 true. */
  active?: boolean;
  /** READY 대기 상태 여부. true일 때 첫 타이핑 키가 들어오면 onStart() 호출 후 입력도 반영. */
  ready?: boolean;
  onStart?: () => void;
  /** Escape 키로 일시정지 토글. */
  onTogglePause?: () => void;
}

// 게임 4종의 물리 키보드 입력을 한 곳으로 통합.
// 물리 Space → 입력 버퍼 즉시 초기화(오타 패널티 없음), Escape → 일시정지 토글.
export function useArcadeInput(
  lang: Lang,
  dispatch: (a: InputAction) => void,
  opts: ArcadeInputOptions = {},
): void {
  const { active = true, ready = false, onStart, onTogglePause } = opts;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Escape: 일시정지 토글 (ready/over가 아닐 때 컴포넌트에서 처리)
      if (e.key === "Escape") {
        if (onTogglePause) {
          e.preventDefault();
          onTogglePause();
        }
        return;
      }

      if (!active) return;

      // 물리 Space: 아케이드 단어에는 공백이 0개이므로 버퍼 즉시 초기화
      if (e.code === "Space" || e.key === " ") {
        if (ready) return;
        e.preventDefault();
        sound.unlock();
        sound.clearBuf();
        dispatch({ t: "clear" });
        return;
      }

      if (!isTypableKey(lang, e.code, e.key, e.shiftKey)) return;
      if (e.repeat && e.key !== "Backspace") return;
      e.preventDefault();
      sound.unlock();

      if (ready) {
        if (e.key === "Backspace") return;
        sound.go();
        onStart?.();
      }

      sound.key(performance.now());
      dispatch({ t: "key", code: e.code, key: e.key, shift: e.shiftKey });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lang, dispatch, active, ready, onStart, onTogglePause]);
}

/** 쿼티 화면 자판 → 게임 리듀서. */
export function arcadeVirtualKey(
  dispatch: (a: InputAction) => void,
  onStart?: () => void,
): (k: { code: string; key: string; shift: boolean }) => void {
  return (k) => {
    sound.unlock();
    if (k.code === "Space" || k.key === " ") {
      sound.clearBuf();
      dispatch({ t: "clear" });
      return;
    }
    onStart?.();
    sound.key(performance.now());
    dispatch({ t: "key", ...k });
  };
}

/** 천지인 화면 자판 → 게임 리듀서. 천지인 " " 탭은 조합 확정이므로 그대로 전달한다. */
export function arcadeTap(
  dispatch: (a: InputAction) => void,
  onStart?: () => void,
): (tap: string) => void {
  return (tap) => {
    sound.unlock();
    onStart?.();
    sound.key(performance.now());
    dispatch({ t: "tap", tap, nowMs: performance.now() });
  };
}
