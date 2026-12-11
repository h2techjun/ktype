import { memo, useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { defenseReducer, initDefense, MAX_HP, type Attacker } from "../arcade/defenseGame";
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

const FIELD_H = 440;
const ACCENT = "#34d399";
const BEAM_ORIGIN = { xPct: 50, yPct: 50 };

export function WordDefense({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(defenseReducer, lang, initDefense);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`defense:${lang}`] ?? 0);
  const legacyBest = useArcadeBestStore((st) => st.legacyScores[`defense:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);
  const tier = feverTierOf(s.combo);
  const cpm = calcCpm(s.stats);
  const acc = calcAccuracy(s.stats);
  const rank = calcArcadeRank(s.stats, touch, "defense");

  const session = useArcadeSession({
    status: s.status,
    fxSeq: s.fxSeq,
    fxEvents: s.fxEvents,
    accentColor: ACCENT,
    labels: L,
    beamOrigin: BEAM_ORIGIN,
    survival: true,
  });

  const lockedAttacker = useMemo(() => {
    if (s.attackers.length === 0) return null;
    if (typedText) {
      const matched = s.attackers
        .filter((at) => textPrefixMatches(typedText, at.word.text, lang))
        .sort((a, b) => b.pos - a.pos);
      if (matched.length > 0) return matched[0];
    }
    return [...s.attackers].sort((a, b) => b.pos - a.pos)[0];
  }, [s.attackers, typedText, lang]);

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
    const newBest = useArcadeBestStore.getState().recordRun("defense", lang, {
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
      `K-Type 🛡️ ${uiLang === "en" ? "Gate Defense" : "성문 방어"} [${rank}]`,
      `${L.wave} ${s.wave} · ${L.score} ${s.score} · ${cpm} ${L.cpm} · ${acc}%`,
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
            {L.wave} {s.wave} · {cpm} {L.cpm}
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
        <span aria-label={`HP ${s.hp}`}>
          {"🛡️".repeat(Math.max(0, s.hp))}
          <span style={{ opacity: 0.25 }}>{"▫️".repeat(Math.max(0, MAX_HP - s.hp))}</span>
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
        danger={s.hp === 1 && s.status === "playing"}
        frozen={s.freezeMs > 0}
        shake={session.shakeOn}
        background="radial-gradient(120% 100% at 50% 50%, #0d1d1a 0%, #07080b 72%)"
        overlay={
          s.status === "over" ? (
            <GameOverOverlay
              title={L.breached}
              score={s.score}
              subLabel={L.wave}
              subValue={s.wave}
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
        <DefenseBackdrop hp={s.hp} />
        <BeamLayer items={session.beams} />
        {s.attackers.map((at) => (
          <AttackerView
            key={at.id}
            attacker={at}
            typedText={typedText}
            lang={lang}
            isLocked={Boolean(typedText && lockedAttacker?.id === at.id)}
          />
        ))}
        <BurstLayer items={session.bursts} />
        <BannerToast banner={session.banner} />
      </ArcadeField>

      <ArcadeInputBar
        mood={session.mood}
        typed={s.typed}
        typedText={typedText}
        hint={L.hintDefense}
        lang={lang}
        uiLang={uiLang}
        layout={layout}
        lockedWord={lockedAttacker?.word ?? null}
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

function AttackerView({
  attacker,
  typedText,
  lang,
  isLocked,
}: {
  attacker: Attacker;
  typedText: string;
  lang: Lang;
  isLocked: boolean;
}) {
  const isCandidate = typedText !== "" && textPrefixMatches(typedText, attacker.word.text, lang);
  const typedLen = isCandidate ? Array.from(typedText).length : 0;
  const cells = Array.from(attacker.word.text);
  const xPct = attacker.side === "left" ? attacker.pos * 0.45 : 100 - attacker.pos * 0.45;
  const danger = attacker.pos > 76;
  const kv = wordKindVisual(attacker.kind);

  const bg = danger
    ? "rgba(59, 10, 15, 0.92)"
    : isLocked
      ? "rgba(10, 58, 92, 0.94)"
      : kv
        ? kv.bg
        : "rgba(11, 13, 20, 0.8)";
  const border = isLocked
    ? "2px solid #3aabf7"
    : isCandidate
      ? "1.5px dashed #3aabf7"
      : danger
        ? "1.5px solid #f87171"
        : kv
          ? `2px ${kv.borderStyle} ${kv.border}`
          : "1px solid rgba(52, 211, 153, 0.28)";

  return (
    <div
      className="absolute flex items-center gap-1 whitespace-nowrap px-2.5 py-1 text-xl font-bold"
      style={{
        left: `${xPct}%`,
        top: `${attacker.laneYPct}%`,
        transform: `translateX(${attacker.side === "left" ? "0" : "-100%"}) translateY(-50%) scale(${kv?.scale ?? 1})`,
        background: bg,
        border,
        borderRadius: kv?.radius ?? "0.6rem",
        boxShadow: isLocked ? "0 0 0 1px #fde047, 0 0 14px -4px #3aabf7" : "none",
        color: danger ? "#fecaca" : "#eef0f5",
      }}
    >
      {attacker.side === "right" && (
        <span className="text-xs opacity-70" style={{ color: danger ? "#f87171" : ACCENT }} aria-hidden>◂</span>
      )}
      {kv && <span className="text-sm" aria-hidden>{kv.icon}</span>}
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
      {attacker.side === "left" && (
        <span className="text-xs opacity-70" style={{ color: danger ? "#f87171" : ACCENT }} aria-hidden>▸</span>
      )}
    </div>
  );
}

/** 5레인 트랙 + 다층 에너지 실드 성문 SVG (HP에 따라 실드 링 수 변화). */
const DefenseBackdrop = memo(function DefenseBackdrop({ hp }: { hp: number }) {
  const shieldColor = hp <= 1 ? "#f87171" : hp <= 2 ? "#fb923c" : ACCENT;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {[18, 34, 50, 66, 82].map((y) => (
        <div
          key={y}
          className="absolute inset-x-0"
          style={{ top: `${y}%`, height: 1, background: "rgba(52, 211, 153, 0.08)" }}
        />
      ))}
      <div
        className="absolute inset-y-0 left-1/2 -translate-x-1/2"
        style={{ width: 2, background: `${shieldColor}33` }}
      />
      <svg
        className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2"
        viewBox="0 0 96 96"
      >
        {hp >= 4 && (
          <circle cx="48" cy="48" r="42" fill="none" stroke={shieldColor} strokeWidth="1.5" strokeDasharray="6 4" opacity="0.4" />
        )}
        {hp >= 2 && (
          <circle cx="48" cy="48" r="32" fill="none" stroke={shieldColor} strokeWidth="2" opacity="0.55" />
        )}
        <polygon
          points="48,18 70,30 70,58 48,76 26,58 26,30"
          fill="rgba(11, 18, 22, 0.9)"
          stroke={shieldColor}
          strokeWidth="2.5"
        />
        <rect x="40" y="42" width="16" height="18" rx="3" fill={shieldColor} opacity="0.85" />
        <polygon points="48,28 60,39 36,39" fill={shieldColor} opacity="0.65" />
      </svg>
    </div>
  );
});
