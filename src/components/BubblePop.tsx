import { memo, useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { bubbleReducer, initBubble, BUBBLE_DURATION, type Bubble } from "../arcade/bubbleGame";
import { useGameLoop } from "../arcade/useGameLoop";
import { useArcadeInput, arcadeVirtualKey, arcadeTap } from "../arcade/useArcadeInput";
import { typeText, textPrefixMatches, type Lang } from "../typing/engine";
import { gameLabels } from "../arcade/labels";
import { calcAccuracy, calcArcadeRank, calcCpm, feverTierOf } from "../arcade/arcadeCore";
import { useIsTouch } from "../lib/useIsTouch";
import { useSettingsStore, resolveKeyLayout } from "../store/useSettingsStore";
import { useArcadeBestStore } from "../store/useArcadeBestStore";
import { sound } from "../lib/sound";
import { shareResult } from "../lib/share";
import { ArcadeField, ArcadeInputBar, TOUCH_FIELD_SCALE } from "./ArcadeShell";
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

const FIELD_H = 440;
const ACCENT = "#22d3ee";
// WCAG AA(>=4.7:1) 대비를 보장하는 어두운 보석 톤 버블 팔레트
const BUBBLE_TONES = [
  { fill: "#0e4d64", border: "#22d3ee" },
  { fill: "#134263", border: "#38bdf8" },
  { fill: "#064e3b", border: "#34d399" },
  { fill: "#2e2870", border: "#818cf8" },
];

export function BubblePop({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(bubbleReducer, lang, initBubble);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`bubble:${lang}`] ?? 0);
  const legacyBest = useArcadeBestStore((st) => st.legacyScores[`bubble:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);
  const tier = feverTierOf(s.combo);
  const cpm = calcCpm(s.stats);
  const acc = calcAccuracy(s.stats);
  const rank = calcArcadeRank(s.stats, touch, "bubble");
  const timeRatio = Math.min(1, s.timeLeftMs / BUBBLE_DURATION);

  const session = useArcadeSession({
    status: s.status,
    fxSeq: s.fxSeq,
    fxEvents: s.fxEvents,
    accentColor: ACCENT,
    labels: L,
    survival: false,
  });

  const lockedBubble = useMemo(() => {
    if (s.bubbles.length === 0) return null;
    if (typedText) {
      const matched = s.bubbles.find((b) => textPrefixMatches(typedText, b.word.text, lang));
      if (matched) return matched;
    }
    return s.bubbles[0];
  }, [s.bubbles, typedText, lang]);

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
    const newBest = useArcadeBestStore.getState().recordRun("bubble", lang, {
      score: s.score,
      cpm,
      accuracy: acc,
      rank,
      maxCombo: s.maxCombo,
      cleared: s.popped,
    });
    setIsNewBest(newBest);
  }, [s.status, lang, s.score, cpm, acc, rank, s.maxCombo, s.popped]);

  const onShare = async () => {
    const text = [
      `K-Type 🫧 ${uiLang === "en" ? "Bubble Pop" : "버블 팝"} [${rank}]`,
      `${s.popped} ${L.popped} · ${L.score} ${s.score} · ${cpm} ${L.cpm} · ${acc}%`,
      "https://workmate.tools/ktype",
    ].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? L.failed : r === "shared" ? L.shared : L.copied);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-2.5 px-4 py-3">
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
            {L.popped} {s.popped} · {cpm} {L.cpm}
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

      <ArcadeField
        height={FIELD_H}
        scale={touch ? TOUCH_FIELD_SCALE : 1}
        feverTier={tier}
        danger={s.timeLeftMs <= 8000 && s.status === "playing"}
        shake={session.shakeOn}
        background="radial-gradient(120% 90% at 50% 100%, #0b1c26 0%, #07080b 72%)"
        overlay={
          s.status === "over" ? (
            <GameOverOverlay
              title={L.timeUp}
              score={s.score}
              subLabel={L.popped}
              subValue={s.popped}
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
          ) : null
        }
      >
        <TankBackdrop />
        {s.bubbles.map((b) => (
          <BubbleView
            key={b.id}
            bubble={b}
            tone={BUBBLE_TONES[b.id % BUBBLE_TONES.length]}
            typedText={typedText}
            lang={lang}
            isLocked={Boolean(typedText && lockedBubble?.id === b.id)}
          />
        ))}
        <BurstLayer items={session.bursts} />
        <BannerToast banner={session.banner} />
      </ArcadeField>

      <ArcadeInputBar
        mood={session.mood}
        typed={s.typed}
        typedText={typedText}
        hint={L.hintBubble}
        lang={lang}
        uiLang={uiLang}
        layout={layout}
        lockedWord={lockedBubble?.word ?? null}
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

function BubbleView({
  bubble,
  tone,
  typedText,
  lang,
  isLocked,
}: {
  bubble: Bubble;
  tone: { fill: string; border: string };
  typedText: string;
  lang: Lang;
  isLocked: boolean;
}) {
  const isCandidate = typedText !== "" && textPrefixMatches(typedText, bubble.word.text, lang);
  const typedLen = isCandidate ? Array.from(typedText).length : 0;
  const cells = Array.from(bubble.word.text);
  const size = 58 + cells.length * 14;
  const kv = wordKindVisual(bubble.kind);
  const fill = kv ? kv.bg : tone.fill;
  const borderColor = isLocked ? "#fde047" : kv ? kv.border : tone.border;

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${bubble.xPct}%`, top: `${bubble.yPct}%`, width: size, height: size }}
    >
      {isLocked && (
        <span
          className="ktype-lock-spin pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: size + 12,
            height: size + 12,
            border: "2px dashed #fde047",
          }}
          aria-hidden
        />
      )}
      <div
        className="relative flex h-full w-full flex-col items-center justify-center rounded-full px-1 text-center font-bold"
        style={{
          background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.22) 0%, ${fill} 48%, #071018 100%)`,
          border: `2px ${kv?.borderStyle ?? "solid"} ${borderColor}`,
          boxShadow: isLocked ? `0 0 20px -2px ${borderColor}` : `0 0 10px -5px ${borderColor}`,
        }}
      >
        {kv && (
          <span className="text-xs leading-none" aria-hidden>
            {kv.icon}
          </span>
        )}
        <span className="text-lg leading-tight" style={{ color: "#ffffff" }}>
          {cells.map((ch, i) => (
            <span
              key={i}
              style={{
                color: i < typedLen ? "#7dd3fc" : "#ffffff",
                textDecoration: i < typedLen ? "underline" : undefined,
                textUnderlineOffset: "3px",
                textDecorationThickness: "2px",
              }}
            >
              {ch}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

const TankBackdrop = memo(function TankBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${(i * 41 + 9) % 92}%`,
            top: `${(i * 59 + 11) % 90}%`,
            width: 4 + (i % 3) * 3,
            height: 4 + (i % 3) * 3,
            border: "1px solid rgba(34, 211, 238, 0.16)",
            opacity: 0.22,
          }}
        />
      ))}
    </div>
  );
});
