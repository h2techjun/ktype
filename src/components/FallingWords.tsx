import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useReducer } from "react";
import { fallingReducer, initFalling, FIELD_H, type Faller } from "../arcade/fallingGame";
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
  BeamLayer,
  BurstLayer,
  FeverBadge,
  GameOverOverlay,
  PauseOverlay,
  ReadyOverlay,
  useRetryOnEnter,
  wordKindVisual,
} from "./ArcadeFx";
import { useArcadeSession } from "./useArcadeSession";

const ACCENT = "#818cf8";
const BEAM_ORIGIN = { xPct: 50, yPct: 95 };

export function FallingWords({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(fallingReducer, lang, initFalling);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`falling:${lang}`] ?? 0);
  const legacyBest = useArcadeBestStore((st) => st.legacyScores[`falling:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);
  const tier = feverTierOf(s.combo);
  const cpm = calcCpm(s.stats);
  const acc = calcAccuracy(s.stats);
  const rank = calcArcadeRank(s.stats, touch, "falling");

  const session = useArcadeSession({
    status: s.status,
    fxSeq: s.fxSeq,
    fxEvents: s.fxEvents,
    accentColor: ACCENT,
    labels: L,
    beamOrigin: BEAM_ORIGIN,
    fieldHeight: FIELD_H,
    survival: true,
  });

  // 락온 타겟: 입력 매칭 중 가장 아래(위협적) 1순위, 입력이 없으면 가장 위협적인 단어
  const lockedFaller = useMemo(() => {
    if (s.fallers.length === 0) return null;
    if (typedText) {
      const matched = s.fallers
        .filter((f) => textPrefixMatches(typedText, f.word.text, lang))
        .sort((a, b) => b.y - a.y);
      if (matched.length > 0) return matched[0];
    }
    return [...s.fallers].sort((a, b) => b.y - a.y)[0];
  }, [s.fallers, typedText, lang]);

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
    const newBest = useArcadeBestStore.getState().recordRun("falling", lang, {
      score: s.score,
      cpm,
      accuracy: acc,
      rank,
      maxCombo: s.maxCombo,
      cleared: s.stats.cleared,
    });
    setIsNewBest(newBest);
    if (newBest) sound.complete();
    else sound.gameOver();
  }, [s.status, lang, s.score, cpm, acc, rank, s.maxCombo, s.stats.cleared]);

  const onShare = async () => {
    const text = [
      `K-Type 🌠 ${uiLang === "en" ? "Meteor" : "별똥별"} [${rank}]`,
      `${L.score} ${s.score} · ${L.level}${s.level} · ${cpm} ${L.cpm} · ${acc}%`,
      "https://workmate.tools/ktype",
    ].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? L.failed : r === "shared" ? L.shared : L.copied);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-2.5 px-4 py-3">
      {/* 2단 반응형 HUD */}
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
            {L.level}{s.level} · {cpm} {L.cpm}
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

      <div className="flex items-center justify-between px-1 text-xs">
        <span aria-label={`HP ${s.lives}`}>
          {"❤️".repeat(Math.max(0, s.lives))}
          <span style={{ opacity: 0.25 }}>{"🤍".repeat(Math.max(0, 5 - s.lives))}</span>
        </span>
        <div className="flex items-center gap-2">
          {s.freezeMs > 0 && (
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "rgba(186,230,253,0.18)", color: "#e0f2fe" }}>
              ❄️ {Math.ceil(s.freezeMs / 1000)}s
            </span>
          )}
          <FeverBadge combo={s.combo} labels={L} />
        </div>
      </div>

      <ArcadeField
        height={FIELD_H}
        scale={touch ? TOUCH_FIELD_SCALE : 1}
        feverTier={tier}
        danger={s.lives === 1 && s.status === "playing"}
        frozen={s.freezeMs > 0}
        shake={session.shakeOn}
        background="radial-gradient(120% 80% at 50% 0%, #111530 0%, #07080b 72%)"
        overlay={
          s.status === "over" ? (
            <GameOverOverlay
              title={L.gameOver}
              score={s.score}
              subLabel={L.level}
              subValue={`${L.level}${s.level}`}
              maxCombo={s.maxCombo}
              cpm={cpm}
              accuracy={acc}
              rank={rank}
              best={bestScore}
              legacyBest={legacyBest}
              isNewBest={isNewBest}
              missedWords={s.missedWords}
              showMissedGloss={uiLang !== lang}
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
        <MeteorBackdrop />
        <BeamLayer items={session.beams} />
        {s.fallers.map((f) => (
          <FallerView
            key={f.id}
            faller={f}
            typedText={typedText}
            lang={lang}
            isLocked={Boolean(typedText && lockedFaller?.id === f.id)}
          />
        ))}
        <BurstLayer items={session.bursts} />
        <BannerToast banner={session.banner} />
      </ArcadeField>

      <ArcadeInputBar
        mood={session.mood}
        typed={s.typed}
        typedText={typedText}
        hint={L.hintFalling}
        lang={lang}
        uiLang={uiLang}
        layout={layout}
        lockedWord={lockedFaller?.word ?? null}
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

function FallerView({
  faller,
  typedText,
  lang,
  isLocked,
}: {
  faller: Faller;
  typedText: string;
  lang: Lang;
  isLocked: boolean;
}) {
  const isCandidate = typedText !== "" && textPrefixMatches(typedText, faller.word.text, lang);
  const typedLen = isCandidate ? Array.from(typedText).length : 0;
  const cells = Array.from(faller.word.text);
  const danger = faller.y / FIELD_H > 0.76;
  const kv = wordKindVisual(faller.kind);

  const bg = danger
    ? "rgba(59, 10, 15, 0.92)"
    : isLocked
      ? "rgba(10, 58, 92, 0.94)"
      : kv
        ? kv.bg
        : "rgba(11, 13, 20, 0.76)";
  const border = isLocked
    ? "2px solid #3aabf7"
    : isCandidate
      ? "1.5px dashed #3aabf7"
      : danger
        ? "1.5px solid #f87171"
        : kv
          ? `2px ${kv.borderStyle} ${kv.border}`
          : "1px solid rgba(129, 140, 248, 0.25)";

  return (
    <div
      className="absolute whitespace-nowrap"
      style={{
        left: `${faller.xPct}%`,
        top: faller.y,
        transform: `translateX(-50%) scale(${kv?.scale ?? 1})`,
      }}
    >
      {/* 유성 꼬리 */}
      <span
        className="pointer-events-none absolute -top-7 left-1/2 h-7 w-1 -translate-x-1/2 rounded-full"
        style={{
          background: `linear-gradient(to top, ${kv?.border ?? ACCENT}88, transparent)`,
        }}
        aria-hidden
      />
      <div
        className="flex items-center gap-1 px-2.5 py-1 text-2xl font-bold"
        style={{
          background: bg,
          border,
          borderRadius: kv?.radius ?? "0.6rem",
          boxShadow: isLocked ? "0 0 0 1px #fde047, 0 0 16px -4px #3aabf7" : "none",
          color: danger ? "#fecaca" : "#eef0f5",
        }}
      >
        {kv && <span className="text-base" aria-hidden>{kv.icon}</span>}
        <span>
          {cells.map((ch, i) => (
            <span
              key={i}
              style={{
                color: i < typedLen ? "#7dd3fc" : undefined,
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

/** 정적 성운 + 원근 그리드 + 하단 행성 방어선(memo 처리, 배경 휘도 ≤1.6:1). */
const MeteorBackdrop = memo(function MeteorBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${(i * 37 + 11) % 96}%`,
            top: `${(i * 53 + 7) % 86}%`,
            width: i % 4 === 0 ? 3 : 2,
            height: i % 4 === 0 ? 3 : 2,
            background: i % 3 === 0 ? "#818cf8" : "#ffffff",
            opacity: 0.14 + (i % 4) * 0.06,
          }}
        />
      ))}
      {/* 하단 행성 에너지 방어선 + 중앙 발사대 */}
      <div
        className="absolute inset-x-0 bottom-0 h-8"
        style={{
          background: "linear-gradient(to top, rgba(129, 140, 248, 0.18), transparent)",
          borderBottom: "2px solid rgba(129, 140, 248, 0.45)",
        }}
      />
      <div
        className="absolute bottom-1 left-1/2 h-3 w-8 -translate-x-1/2 rounded-t-full"
        style={{ background: "rgba(129, 140, 248, 0.55)", boxShadow: "0 0 12px rgba(129,140,248,0.6)" }}
      />
    </div>
  );
});
