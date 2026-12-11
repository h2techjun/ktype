import { useCallback, useEffect, useReducer, useState } from "react";
import { speedReducer, initSpeed, SPEED_DURATION } from "../arcade/speedGame";
import { useGameLoop } from "../arcade/useGameLoop";
import { useArcadeInput, arcadeVirtualKey, arcadeTap } from "../arcade/useArcadeInput";
import { typeText, type Lang } from "../typing/engine";
import { gameLabels } from "../arcade/labels";
import { calcAccuracy, calcArcadeRank, calcCpm, feverTierOf } from "../arcade/arcadeCore";
import { useIsTouch } from "../lib/useIsTouch";
import { useSettingsStore, resolveKeyLayout } from "../store/useSettingsStore";
import { useArcadeBestStore } from "../store/useArcadeBestStore";
import { sound } from "../lib/sound";
import { shareResult } from "../lib/share";
import { ArcadeInputBar } from "./ArcadeShell";
import {
  BannerToast,
  BurstLayer,
  FeverBadge,
  GameOverOverlay,
  PauseOverlay,
  ReadyOverlay,
  useRetryOnEnter,
  wordKindVisual,
} from "./ArcadeFx";
import { useArcadeSession } from "./useArcadeSession";

const ACCENT = "#a3e635";

export function SpeedRun({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(speedReducer, lang, initSpeed);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`speed:${lang}`] ?? 0);
  const legacyBest = useArcadeBestStore((st) => st.legacyScores[`speed:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);
  const cells = Array.from(s.word.text);
  const typedCells = Array.from(typedText);
  const typedLen = typedCells.length;
  const timeRatio = s.timeLeftMs / SPEED_DURATION;
  const tier = feverTierOf(s.combo);
  const cpm = calcCpm(s.stats);
  const acc = calcAccuracy(s.stats);
  const rank = calcArcadeRank(s.stats, touch, "speed");
  const kv = wordKindVisual(s.wordKind);

  const session = useArcadeSession({
    status: s.status,
    fxSeq: s.fxSeq,
    fxEvents: s.fxEvents,
    accentColor: ACCENT,
    labels: L,
    survival: false,
  });

  useArcadeInput(lang, dispatch, {
    active: s.status === "playing" && session.phase !== "paused",
    ready: session.phase === "ready",
    onStart: session.startPlay,
    onTogglePause: session.phase === "ready" ? undefined : session.togglePause,
  });
  useGameLoop((dt) => dispatch({ t: "tick", dt }), session.running);

  const handleRetry = useCallback(() => {
    setShareMsg(null);
    setIsNewBest(false);
    session.resetSession();
    dispatch({ t: "reset" });
  }, [session]);
  useRetryOnEnter(s.status === "over", handleRetry);

  useEffect(() => {
    if (s.status !== "over") return;
    sound.complete();
    const newBest = useArcadeBestStore.getState().recordRun("speed", lang, {
      score: s.score,
      cpm,
      accuracy: acc,
      rank,
      maxCombo: s.maxCombo,
      cleared: s.cleared,
    });
    setIsNewBest(newBest);
  }, [s.status, lang, s.score, cpm, acc, rank, s.maxCombo, s.cleared]);

  const onShare = async () => {
    const text = [
      `K-Type ⚡ ${uiLang === "en" ? "Speed Run" : "스피드런"} [${rank}]`,
      `${s.cleared} ${L.words} · ${L.score} ${s.score} · ${cpm} ${L.cpm} · ${acc}%`,
      "https://workmate.tools/ktype",
    ].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? L.failed : r === "shared" ? L.shared : L.copied);
  };

  const feverCls =
    tier === 3 ? "ktype-fever-t3" :
    tier === 2 ? "ktype-fever-t2" :
    tier === 1 ? "ktype-fever-glow" : "";
  const borderColor =
    tier === 3 ? "#38bdf8" :
    tier === 2 ? "#fb923c" :
    tier === 1 ? "#fde047" : "var(--color-border-default)";
  const previewQueue = touch ? s.queue.slice(0, 1) : s.queue.slice(0, 2);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] min-w-[44px] rounded-xl px-3 text-sm font-semibold"
          style={{ color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
        >
          ← {L.home}
        </button>
        <div className="flex flex-col items-center">
          <span className="text-xl font-black tabular-nums leading-tight" style={{ color: "var(--color-text-hero)" }}>
            {s.score.toLocaleString()}
          </span>
          <span className="text-[11px] font-semibold tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
            {L.cleared} {s.cleared} · {cpm} {L.cpm}
          </span>
        </div>
        <button
          type="button"
          onClick={session.togglePause}
          disabled={s.status === "over" || session.phase === "ready"}
          aria-label={L.pauseBtn}
          className="min-h-[44px] min-w-[44px] rounded-xl px-3 text-sm font-bold disabled:opacity-40"
          style={{ color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}
        >
          ⏸
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: "var(--color-bg-card)" }}>
          <div
            className="h-full rounded-full transition-[width] duration-100"
            style={{
              width: `${timeRatio * 100}%`,
              background: s.timeLeftMs <= 8000 ? "var(--color-danger)" : ACCENT,
            }}
          />
        </div>
        <span className="w-10 text-right text-xs font-bold tabular-nums" style={{ color: s.timeLeftMs <= 8000 ? "#f87171" : "var(--color-text-secondary)" }}>
          {Math.ceil(s.timeLeftMs / 1000)}s
        </span>
        <FeverBadge combo={s.combo} labels={L} />
      </div>

      <div
        className={`relative flex min-h-[280px] flex-1 flex-col items-center justify-center gap-5 overflow-hidden rounded-3xl px-4 py-6 transition-shadow ${feverCls}`}
        style={{
          background: "radial-gradient(120% 90% at 50% 0%, #141c12 0%, #0c0e13 75%)",
          border: `${tier >= 2 ? 2 : 1}px solid ${borderColor}`,
        }}
      >
        {/* NEXT ×2 프리뷰 큐 */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold tracking-wider" style={{ color: "var(--color-text-secondary)" }}>
            {L.nextQueue}
          </span>
          {previewQueue.map((item, idx) => (
            <span
              key={`${item.word.text}-${idx}`}
              className="rounded-lg px-2.5 py-1 text-sm font-bold"
              style={{
                background: item.kind === "gold" ? "rgba(58,46,5,0.85)" : "var(--color-bg-elevated)",
                color: idx === 0 ? "var(--color-text-hero)" : "var(--color-text-secondary)",
                border: `1px solid ${item.kind === "gold" ? "#fde047" : "var(--color-border-subtle)"}`,
                opacity: idx === 0 ? 0.92 : 0.6,
              }}
            >
              {item.kind === "gold" ? "⭐ " : ""}
              {item.word.text}
            </span>
          ))}
        </div>

        {/* 대형 음절 타일 랙 */}
        <div className={`flex flex-wrap items-center justify-center gap-2 ${session.inputShake ? "ktype-shake" : ""}`}>
          {kv && <span className="text-2xl" aria-hidden>{kv.icon}</span>}
          {cells.map((ch, i) => {
            const done = i < typedLen && typedCells[i]?.toLowerCase() === ch.toLowerCase();
            const composing = i < typedLen && !done;
            const current = i === typedLen || composing;
            return (
              <span
                key={`${s.word.text}-${i}`}
                className={`flex h-16 min-w-[3.4rem] items-center justify-center rounded-2xl px-3 text-4xl font-black transition-transform ${done ? "ktype-squash" : ""} ${current ? "ktype-tile-cursor" : ""}`}
                style={{
                  background: done
                    ? "rgba(163, 230, 53, 0.16)"
                    : composing
                      ? "rgba(58, 171, 247, 0.16)"
                      : kv
                        ? kv.bg
                        : "var(--color-bg-card)",
                  color: done ? ACCENT : composing ? "#7dd3fc" : "#eef0f5",
                  border: `2px solid ${done ? ACCENT : current ? "#3aabf7" : kv ? kv.border : "var(--color-border-default)"}`,
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>

        {s.timeLeftMs <= 8000 && s.status === "playing" && (
          <div
            className="ktype-danger-pulse pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(239,68,68,0.3) 0%, transparent 18%, transparent 82%, rgba(239,68,68,0.3) 100%)",
            }}
            aria-hidden
          />
        )}

        <BurstLayer items={session.bursts} />
        <BannerToast banner={session.banner} />

        {s.status === "over" ? (
          <GameOverOverlay
            title={L.timeUp}
            score={s.score}
            subLabel={L.words}
            subValue={s.cleared}
            maxCombo={s.maxCombo}
            cpm={cpm}
            accuracy={acc}
            rank={rank}
            best={bestScore}
            legacyBest={legacyBest}
            isNewBest={isNewBest}
            celebrate
            shareMsg={shareMsg}
            labels={L}
            onRetry={handleRetry}
            onShare={onShare}
            onExit={onExit}
          />
        ) : session.phase === "paused" ? (
          <PauseOverlay
            labels={L}
            uiLang={uiLang}
            onResume={session.togglePause}
            onRestart={handleRetry}
            onExit={onExit}
          />
        ) : session.phase === "ready" ? (
          <ReadyOverlay labels={L} touch={touch} accent={ACCENT} onStart={session.startPlay} />
        ) : null}
      </div>

      <ArcadeInputBar
        mood={session.mood}
        typed={s.typed}
        typedText={typedText}
        hint={L.hintSpeed}
        lang={lang}
        uiLang={uiLang}
        layout={layout}
        lockedWord={s.word}
        showGloss={showGloss}
        shake={session.inputShake}
        clearLabel={L.clearInput}
        onClear={() => {
          sound.clearBuf();
          dispatch({ t: "clear" });
        }}
        onKey={arcadeVirtualKey(dispatch, session.startPlay)}
        onTap={arcadeTap(dispatch, session.startPlay)}
        showKeyboard={touch}
      />
    </div>
  );
}
