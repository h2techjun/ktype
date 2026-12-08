import { useEffect } from "react";
import type { Lang } from "../typing/engine";

export interface BurstItem {
  uid: number;
  xPct: number;
  /** yPosUnit = "px" (별똥별) 또는 "%" (성문방어·버블팝) */
  y: number;
  yUnit: "px" | "%";
  points: number;
  combo: number;
  color: string;
}

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

/** 단어 격추·방어·버블 팝 시 충격파 링 + 6방향 스파크 + 떠오르는 +점수 팝업. */
export function BurstLayer({ items }: { items: readonly BurstItem[] }) {
  return (
    <>
      {items.map((b) => (
        <div
          key={b.uid}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${b.xPct}%`, top: `${b.y}${b.yUnit}` }}
        >
          {/* 확산 충격파 링 */}
          <span
            className="ktype-fx-ring absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              width: 56,
              height: 56,
              border: `2.5px solid ${b.color}`,
              boxShadow: `0 0 18px ${b.color}`,
            }}
          />
          {/* 6방향 스파크 파티클 */}
          {SPARK_ANGLES.map((deg) => (
            <span
              key={deg}
              className="ktype-fx-spark absolute left-0 top-0 h-2 w-2 rounded-full"
              style={{
                background: b.combo >= 5 ? "#fbbf24" : b.color,
                boxShadow: `0 0 8px ${b.combo >= 5 ? "#fbbf24" : b.color}`,
                ["--spark-rot" as string]: `${deg}deg`,
              }}
            />
          ))}
          {/* 떠오르는 +점수 & 콤보 팝업 */}
          <div className="ktype-fx-float flex flex-col items-center whitespace-nowrap">
            <span
              className="text-base font-black tabular-nums"
              style={{
                color: b.combo >= 5 ? "#fde047" : "#eef0f5",
                textShadow: `0 0 12px ${b.color}`,
              }}
            >
              +{b.points}
            </span>
            {b.combo >= 2 && (
              <span
                className="text-[11px] font-extrabold"
                style={{ color: b.combo >= 5 ? "#fbbf24" : b.color }}
              >
                {b.combo >= 5 ? `🔥 ${b.combo}×` : `${b.combo}×`}
              </span>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

/** 5콤보 이상 피버 상태 배지. */
export function FeverBadge({ combo }: { combo: number }) {
  if (combo < 2) return null;
  const fever = combo >= 5;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-black tabular-nums ${fever ? "ktype-pop" : ""}`}
      style={{
        background: fever ? "rgba(245, 158, 11, 0.22)" : "var(--color-accent-bg)",
        color: fever ? "#fbbf24" : "var(--color-accent-hover)",
        border: `1px solid ${fever ? "#f59e0b" : "var(--color-accent)"}`,
      }}
    >
      {fever ? `🔥 ${combo}×` : `${combo}×`}
    </span>
  );
}

/** 게임오버 오버레이에서 Enter 키로 즉시 재도전. */
export function useRetryOnEnter(active: boolean, onRetry: () => void): void {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onRetry();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onRetry]);
}

/** 게임오버 화면 최고 기록 / 신기록 뱃지. */
export function BestScoreBanner({ best, isNewBest, uiLang }: { best: number; isNewBest: boolean; uiLang: Lang }) {
  if (best <= 0) return null;
  return (
    <div className="flex items-center gap-2">
      {isNewBest && (
        <span
          className="ktype-pop rounded-full px-3 py-1 text-xs font-black"
          style={{ background: "var(--color-success-bg)", color: "var(--color-success)", border: "1px solid var(--color-success)" }}
        >
          {uiLang === "en" ? "🎉 NEW BEST" : "🎉 신기록 달성!"}
        </span>
      )}
      <span
        className="rounded-full px-3 py-1 text-xs font-bold tabular-nums"
        style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}
      >
        🏆 {uiLang === "en" ? `Best ${best}` : `최고 ${best}`}
      </span>
    </div>
  );
}
