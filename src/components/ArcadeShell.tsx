import type { ReactNode } from "react";
import { typeText, type Lang, type TypeState } from "../typing/engine";
import { nextExpectedJamo } from "../hangul/ime";
import { cjiNextTap } from "../hangul/cheonjiin";
import type { FeverTier } from "../arcade/arcadeCore";
import type { GameWord } from "../arcade/words";
import { VirtualKeyboard, type VirtualKey, type KeyLayout } from "./VirtualKeyboard";
import { Mascot, type Mood } from "./Mascot";

// 게임 4종이 공유하는 껍데기 — 플레이 필드와 입력 바.

export const TOUCH_FIELD_SCALE = 0.66;

/** 플레이 필드 — 3단계 피버 테두리 오라 + 위험 좌우 비네트 + 슬로우 모션 테두리. */
export function ArcadeField({
  height,
  scale,
  background,
  fever,
  feverTier,
  danger,
  frozen,
  shake,
  children,
  overlay,
}: {
  height: number;
  scale: number;
  background: string;
  fever?: boolean;
  feverTier?: FeverTier;
  danger?: boolean;
  frozen?: boolean;
  shake?: boolean;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  const tier: FeverTier = feverTier ?? (fever ? 1 : 0);
  const feverCls =
    tier === 3 ? "ktype-fever-t3" :
    tier === 2 ? "ktype-fever-t2" :
    tier === 1 ? "ktype-fever-glow" : "";
  const borderColor = frozen
    ? "#bae6fd"
    : tier === 3
      ? "#38bdf8"
      : tier === 2
        ? "#fb923c"
        : tier === 1
          ? "#fde047"
          : "var(--color-border-default)";
  const borderWidth = tier >= 3 ? 3 : tier >= 2 ? 2 : 1;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl transition-shadow ${feverCls} ${shake ? "ktype-shake" : ""}`}
      style={{
        height: Math.round(height * scale),
        background,
        border: `${borderWidth}px solid ${borderColor}`,
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: `${100 / scale}%`, height, transform: `scale(${scale})` }}
      >
        {children}
      </div>

      {/* 위험 구간 좌/우 가장자리 펄스 비네트 (하단 글자 가독성 보호) */}
      {danger && (
        <div
          className="ktype-danger-pulse pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(90deg, rgba(239,68,68,0.34) 0%, transparent 18%, transparent 82%, rgba(239,68,68,0.34) 100%)",
          }}
          aria-hidden
        />
      )}

      {/* 프리즈 슬로우 모션 얼음 틴트 */}
      {frozen && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background: "radial-gradient(100% 100% at 50% 50%, transparent 55%, rgba(186,230,253,0.18) 100%)",
          }}
          aria-hidden
        />
      )}

      {overlay}
    </div>
  );
}

/** 입력 바 + 락온 타겟 뜻 칩 + 고스트 완성 + ✕ 초기화 + 터치 다음 키 하이라이트. */
export function ArcadeInputBar({
  mood,
  typed,
  typedText,
  hint,
  lang,
  uiLang,
  layout,
  lockedWord,
  showGloss,
  shake,
  clearLabel,
  onClear,
  onKey,
  onTap,
  showKeyboard,
}: {
  mood: Mood;
  typed?: TypeState;
  typedText: string;
  hint: string;
  lang: Lang;
  uiLang: Lang;
  layout: KeyLayout;
  lockedWord?: GameWord | null;
  showGloss?: boolean;
  shake?: boolean;
  clearLabel?: string;
  onClear?: () => void;
  onKey: (k: VirtualKey) => void;
  onTap: (tap: string) => void;
  showKeyboard: boolean;
}) {
  // uiLang !== targetLang 일 때만 뜻 표시 (같은 언어끼리 반대 언어 뜻 노출 방지)
  const displayGloss = Boolean(showGloss && uiLang !== lang && lockedWord?.gloss);

  // 고스트 완성: 락온 타겟의 남은 글자를 은은한 회색으로 미리 표시
  const targetText = lockedWord?.text ?? "";
  const typedLen = Array.from(typedText).length;
  const targetCells = Array.from(targetText);
  const ghostTail =
    typedText && targetText && targetCells.length > typedLen
      ? targetCells.slice(typedLen).join("")
      : "";

  // 터치 가상자판 다음 키 하이라이트 연동
  let nextKey: string | null = null;
  let nextTap: string | null = null;
  if (showKeyboard && typed && targetText) {
    if (lang === "ko") {
      const nextJamo = nextExpectedJamo(targetText, typed.ime);
      nextKey = nextJamo;
      const raw = nextJamo ? cjiNextTap(nextJamo, typed.tap.seq) : null;
      nextTap = raw !== null && typed.tap.key === raw ? "Commit" : raw;
    } else {
      const cur = typeText(typed);
      nextKey = Array.from(targetText)[Array.from(cur).length] ?? null;
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      {/* 락온 타겟 뜻 칩 (고정 높이 22px, 레이아웃 밀림 방지) */}
      {showGloss && uiLang !== lang && (
        <div className="flex h-6 items-center justify-center px-2">
          {displayGloss && lockedWord && (
            <span
              className="max-w-full truncate rounded-full px-3 py-0.5 text-xs font-semibold"
              style={{
                background: "var(--color-bg-elevated)",
                color: "var(--color-text-secondary)",
                border: "1px solid var(--color-border-subtle)",
              }}
            >
              <b style={{ color: "var(--color-text-hero)" }}>{lockedWord.text}</b> · {lockedWord.gloss}
              {uiLang === "en" && lockedWord.roman ? ` (${lockedWord.roman})` : ""}
            </span>
          )}
        </div>
      )}

      <div className={`flex items-center gap-2.5 ${shake ? "ktype-shake" : ""}`}>
        <Mascot mood={mood} size={44} />
        <div
          className="relative flex h-12 flex-1 items-center justify-center rounded-xl px-10 text-2xl font-bold tracking-wide"
          style={{
            background: "var(--color-bg-card)",
            color: typedText ? "var(--color-accent-hover)" : "var(--color-text-secondary)",
            border: `1px solid ${typedText ? "var(--color-accent)" : "var(--color-border-default)"}`,
          }}
        >
          {typedText ? (
            <span className="truncate">
              <span>{typedText}</span>
              {ghostTail && (
                <span style={{ color: "var(--color-text-muted)", opacity: 0.48 }}>{ghostTail}</span>
              )}
            </span>
          ) : (
            <span className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
              {hint}
            </span>
          )}
          {typedText && onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label={clearLabel ?? "Clear"}
              title={clearLabel ?? "Space"}
              className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold transition-colors hover:bg-white/10 active:scale-95"
              style={{ color: "var(--color-text-secondary)" }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {showKeyboard && (
        <VirtualKeyboard
          lang={lang}
          uiLang={uiLang}
          layout={layout}
          next={nextKey}
          nextTap={nextTap}
          onKey={onKey}
          onTap={onTap}
          compact
          hideHint
        />
      )}
    </div>
  );
}
