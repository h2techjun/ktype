import { useEffect, useRef } from "react";
import type { Lang } from "../typing/engine";
import { RANK_COLOR, type ArcadeRank, type FeverTier, type WordKind } from "../arcade/arcadeCore";
import type { GameLabels } from "../arcade/labels";
import type { GameWord } from "../arcade/words";
import type { BannerItem, BeamItem, BurstItem } from "./useArcadeSession";
import { Mascot } from "./Mascot";
import { GlossToggle, SoundToggle } from "./ToolbarControls";

export type { BurstItem, BeamItem, BannerItem };

const SPARK_ANGLES = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];

/** 특수 기믹 3중 부호화(아이콘 + 테두리 모양 + 색) — 색각이상 대응. */
export function wordKindVisual(kind: WordKind | undefined): {
  icon: string;
  bg: string;
  border: string;
  borderStyle: "solid" | "dashed" | "double";
  radius: string;
  scale?: number;
} | null {
  switch (kind) {
    case "gold":
      return { icon: "⭐", bg: "rgba(58, 46, 5, 0.9)", border: "#fde047", borderStyle: "double", radius: "0.6rem" };
    case "freeze":
      return { icon: "❄️", bg: "rgba(12, 42, 66, 0.9)", border: "#e0f2fe", borderStyle: "dashed", radius: "0.6rem" };
    case "time":
      return { icon: "⏱️", bg: "rgba(12, 46, 58, 0.9)", border: "#22d3ee", borderStyle: "dashed", radius: "0.6rem" };
    case "heal":
      return { icon: "💚", bg: "rgba(6, 62, 42, 0.9)", border: "#4ade80", borderStyle: "solid", radius: "9999px" };
    case "chain":
      return { icon: "💣", bg: "rgba(67, 26, 8, 0.9)", border: "#fb923c", borderStyle: "solid", radius: "0.45rem" };
    case "boss":
      return { icon: "👑", bg: "rgba(49, 46, 129, 0.94)", border: "#818cf8", borderStyle: "solid", radius: "0.75rem", scale: 1.16 };
    default:
      return null;
  }
}

/** 격추 시 발사대/성문에서 목표 좌표로 발사되는 레이저/에너지 볼트 SVG 레이어. */
export function BeamLayer({ items }: { items: readonly BeamItem[] }) {
  if (items.length === 0) return null;
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
    >
      {items.map((b) => (
        <g key={b.uid} className="ktype-beam-fade">
          <line x1={b.fromX} y1={b.fromY} x2={b.toX} y2={b.toY} stroke={b.color} strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
          <line x1={b.fromX} y1={b.fromY} x2={b.toX} y2={b.toY} stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/** 2겹 충격파 링 + 10방향 스파크 + 떠오르는 +점수 & 수식어 팝업. */
export function BurstLayer({ items }: { items: readonly BurstItem[] }) {
  return (
    <>
      {items.map((b) => (
        <div
          key={b.uid}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${b.xPct}%`, top: `${b.y}${b.yUnit}` }}
        >
          <span
            className="ktype-fx-ring absolute left-0 top-0 rounded-full"
            style={{ width: 54, height: 54, border: `2.5px solid ${b.color}`, boxShadow: `0 0 16px ${b.color}` }}
          />
          <span
            className="ktype-fx-ring-2 absolute left-0 top-0 rounded-full"
            style={{ width: 54, height: 54, border: `1px solid ${b.color}` }}
          />
          {SPARK_ANGLES.map((deg) => (
            <span
              key={deg}
              className="ktype-fx-spark absolute left-0 top-0 h-1.5 w-1.5 rounded-full"
              style={{
                background: b.color,
                boxShadow: `0 0 8px ${b.color}`,
                ["--spark-rot" as string]: `${deg}deg`,
              }}
            />
          ))}
          <div className="ktype-fx-float flex flex-col items-center whitespace-nowrap">
            <span
              className="text-base font-black tabular-nums"
              style={{ color: "#eef0f5", textShadow: `0 0 12px ${b.color}` }}
            >
              +{b.points}
            </span>
            {b.tagLabel ? (
              <span className="text-[11px] font-black tracking-wide" style={{ color: b.color }}>
                {b.tagLabel}
              </span>
            ) : b.combo >= 2 ? (
              <span className="text-[11px] font-extrabold" style={{ color: b.color }}>
                {b.combo >= 5 ? `🔥 ${b.combo}×` : `${b.combo}×`}
              </span>
            ) : null}
          </div>
        </div>
      ))}
    </>
  );
}

/** 3단계 피버 배지(5× FEVER / 10× SUPER / 20× OVERDRIVE). */
export function FeverBadge({ combo, labels }: { combo: number; labels?: GameLabels }) {
  if (combo < 2) return null;
  const tier: FeverTier = combo >= 20 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0;
  const color = tier === 3 ? "#38bdf8" : tier === 2 ? "#fb923c" : tier === 1 ? "#fde047" : "var(--color-accent-hover)";
  const bg =
    tier === 3 ? "rgba(56, 189, 248, 0.22)" :
    tier === 2 ? "rgba(251, 146, 60, 0.22)" :
    tier === 1 ? "rgba(253, 224, 71, 0.2)" : "var(--color-accent-bg)";
  const label =
    tier === 3 ? (labels?.feverT3 ?? "OVERDRIVE") :
    tier === 2 ? (labels?.feverT2 ?? "SUPER") :
    tier === 1 ? (labels?.feverT1 ?? "FEVER") : "";

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-black tabular-nums ${tier >= 1 ? "ktype-pop" : ""}`}
      style={{ background: bg, color, border: `1px solid ${color}` }}
    >
      {tier >= 1 ? `🔥 ${combo}× ${label.split(" ")[0]}` : `${combo}×`}
    </span>
  );
}

/** 비차단 상단 Punch-In 배너 (웨이브 업·피버 승격·슬로우 모션). */
export function BannerToast({ banner }: { banner: BannerItem | null }) {
  if (!banner) return null;
  return (
    <div
      key={banner.uid}
      className="ktype-punch-in pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1 text-sm font-black tracking-wide"
      style={{
        background: "rgba(7, 8, 11, 0.88)",
        color: banner.color,
        border: `1.5px solid ${banner.color}`,
        boxShadow: `0 0 20px -4px ${banner.color}`,
      }}
      aria-live="polite"
    >
      {banner.text}
    </div>
  );
}

/** READY 대기 하단 띠 — 첫 단어를 가리지 않으면서 조작법을 안내하고 탭으로 시작 가능. */
export function ReadyOverlay({
  labels,
  touch,
  accent,
  onStart,
}: {
  labels: GameLabels;
  touch: boolean;
  accent: string;
  onStart: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onStart}
      className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center justify-center gap-1 px-4 py-3.5 text-center backdrop-blur-[2px]"
      style={{
        background: "linear-gradient(to top, rgba(7,8,11,0.92) 70%, rgba(7,8,11,0.2) 100%)",
        borderTop: `1px solid ${accent}66`,
      }}
    >
      <span className="ktype-pulse text-lg font-black tracking-widest" style={{ color: accent }}>
        {labels.readyTitle}
      </span>
      <span className="text-xs font-medium" style={{ color: "var(--color-text-secondary)" }}>
        {touch ? labels.readySubTouch : labels.readySubKey}
      </span>
    </button>
  );
}

/** 일시정지 오버레이 — 필드를 완전히 가려 미리 읽기 꼼수를 차단하고 설정 토글을 제공. */
export function PauseOverlay({
  labels,
  uiLang,
  onResume,
  onRestart,
  onExit,
}: {
  labels: GameLabels;
  uiLang: Lang;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 px-4 backdrop-blur-md"
      style={{ background: "rgba(7, 8, 11, 0.94)" }}
      role="dialog"
      aria-label={labels.pausedTitle}
    >
      <div className="text-2xl font-black tracking-widest" style={{ color: "var(--color-text-hero)" }}>
        ⏸ {labels.pausedTitle}
      </div>
      <div className="flex items-center gap-2">
        <GlossToggle uiLang={uiLang} />
        <SoundToggle uiLang={uiLang} />
      </div>
      <div className="flex w-60 flex-col gap-2">
        <button
          type="button"
          onClick={onResume}
          className="ktype-btn-hard min-h-[44px] w-full rounded-xl py-2.5 text-base font-bold"
          style={{ background: "var(--color-accent)", color: "#fff" }}
        >
          {labels.resume} <span className="ml-1 text-xs opacity-80">Esc</span>
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[44px] flex-1 rounded-xl py-2.5 text-sm font-semibold active:scale-95"
            style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
          >
            {labels.restart}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] flex-1 rounded-xl py-2.5 text-sm font-semibold active:scale-95"
            style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
          >
            {labels.home}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 게임오버 오버레이에서 Enter 키로 즉시 재도전 (400ms 연타 가드 + 버튼 포커스 중복 방지). */
export function useRetryOnEnter(active: boolean, onRetry: () => void): void {
  const armedAtRef = useRef(0);
  useEffect(() => {
    if (!active) return;
    armedAtRef.current = performance.now() + 400;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      if (performance.now() < armedAtRef.current) return;
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      onRetry();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onRetry]);
}

/** 게임오버 최고 기록 / 신기록 뱃지 (labels.ts 단일 진실원). */
export function BestScoreBanner({
  best,
  legacyBest,
  isNewBest,
  labels,
}: {
  best: number;
  legacyBest?: number;
  isNewBest: boolean;
  labels: GameLabels;
}) {
  if (best <= 0 && (!legacyBest || legacyBest <= 0)) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {isNewBest && (
        <span
          className="ktype-pop rounded-full px-3 py-1 text-xs font-black"
          style={{ background: "var(--color-success-bg)", color: "var(--color-success)", border: "1px solid var(--color-success)" }}
        >
          {labels.newBest}
        </span>
      )}
      {best > 0 && (
        <span
          className="rounded-full px-3 py-1 text-xs font-bold tabular-nums"
          style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}
        >
          🏆 {labels.best} {best}
        </span>
      )}
      {legacyBest && legacyBest > 0 ? (
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums"
          style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-muted)", border: "1px solid var(--color-border-subtle)" }}
        >
          {labels.legacyBest} {legacyBest}
        </span>
      ) : null}
    </div>
  );
}

/** 결과 랭크 배지 (S/A/B/C/D). */
export function RankBadge({ rank, size = "md" }: { rank: ArcadeRank; size?: "sm" | "md" }) {
  if (rank === "-") return null;
  const color = RANK_COLOR[rank];
  const cls =
    size === "sm"
      ? "inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-black"
      : "ktype-punch-in inline-flex h-12 w-12 items-center justify-center rounded-xl text-2xl font-black";
  return (
    <span
      className={cls}
      style={{
        background: `${color}22`,
        color,
        border: `2px solid ${color}`,
        boxShadow: `0 0 14px -4px ${color}`,
      }}
    >
      {rank}
    </span>
  );
}

/** 4종 공통 게임오버 결과 오버레이 (랭크·CPM·정확도·놓친 단어 리포트 포함). */
export function GameOverOverlay({
  title,
  score,
  subLabel,
  subValue,
  maxCombo,
  cpm,
  accuracy,
  rank,
  best,
  legacyBest,
  isNewBest,
  celebrate,
  missedWords,
  showMissedGloss,
  shareMsg,
  labels,
  onRetry,
  onShare,
  onExit,
}: {
  title: string;
  score: number;
  subLabel: string;
  subValue: string | number;
  maxCombo: number;
  cpm: number;
  accuracy: number;
  rank: ArcadeRank;
  best: number;
  legacyBest?: number;
  isNewBest: boolean;
  celebrate?: boolean;
  missedWords?: readonly GameWord[];
  showMissedGloss?: boolean;
  shareMsg: string | null;
  labels: GameLabels;
  onRetry: () => void;
  onShare: () => void;
  onExit: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-start overflow-y-auto px-4 py-4 backdrop-blur-sm"
      style={{ background: "rgba(7,8,11,0.9)" }}
      aria-live="polite"
    >
      <div className="my-auto flex w-full flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <Mascot mood={isNewBest || celebrate ? "celebrate" : "oops"} size={58} />
        <RankBadge rank={rank} size="md" />
      </div>
      <div className="text-lg font-extrabold" style={{ color: "var(--color-text-hero)" }}>
        {title}
      </div>
      <BestScoreBanner best={best} legacyBest={legacyBest} isNewBest={isNewBest} labels={labels} />

      <div className="grid w-full max-w-xs grid-cols-4 gap-2 rounded-xl px-3 py-2.5 text-center" style={{ background: "var(--color-bg-card)", border: "1px solid var(--color-border-subtle)" }}>
        <div className="flex flex-col">
          <span className="text-xl font-black tabular-nums" style={{ color: "var(--color-accent-hover)" }}>{score}</span>
          <span className="text-[11px]" style={{ color: "var(--color-text-secondary)" }}>{labels.score}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-black tabular-nums" style={{ color: "var(--color-text-hero)" }}>{subValue}</span>
          <span className="text-[11px]" style={{ color: "var(--color-text-secondary)" }}>{subLabel}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-black tabular-nums" style={{ color: "#34d399" }}>{cpm}</span>
          <span className="text-[11px]" style={{ color: "var(--color-text-secondary)" }}>{labels.cpm}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-black tabular-nums" style={{ color: "#fde047" }}>{accuracy}%</span>
          <span className="text-[11px]" style={{ color: "var(--color-text-secondary)" }}>{labels.accuracy}</span>
        </div>
      </div>

      <div className="text-xs font-semibold tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
        {labels.maxCombo} <b style={{ color: "#fde047" }}>{maxCombo}×</b>
      </div>

      {missedWords && missedWords.length > 0 && (
        <div className="flex w-full max-w-xs flex-wrap items-center justify-center gap-1.5">
          <span className="text-[11px] font-semibold" style={{ color: "var(--color-text-secondary)" }}>
            {labels.missedWords}:
          </span>
          {missedWords.slice(0, 4).map((w, i) => (
            <span
              key={`${w.text}-${i}`}
              className="rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{ background: "rgba(239, 68, 68, 0.14)", color: "#fecaca", border: "1px solid rgba(248, 113, 113, 0.4)" }}
            >
              {w.text}
              {showMissedGloss && w.gloss ? ` (${w.gloss})` : ""}
            </span>
          ))}
        </div>
      )}

      <div className="flex w-64 flex-col gap-2">
        <button
          type="button"
          autoFocus
          onClick={onRetry}
          className="ktype-btn-hard min-h-[44px] w-full rounded-xl py-2.5 text-base font-bold"
          style={{ background: "var(--color-accent)", color: "#fff" }}
        >
          {labels.retry} <span className="ml-1 text-xs opacity-80">Enter ↵</span>
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onShare}
            className="min-h-[44px] flex-1 rounded-xl py-2 text-sm font-semibold active:scale-95"
            style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
          >
            {shareMsg ?? labels.share}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] flex-1 rounded-xl py-2 text-sm font-semibold active:scale-95"
            style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
          >
            {labels.home}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
