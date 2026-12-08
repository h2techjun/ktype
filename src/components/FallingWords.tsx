import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { fallingReducer, initFalling, FIELD_H, type Faller } from "../arcade/fallingGame";
import { useGameLoop } from "../arcade/useGameLoop";
import { useArcadeInput, arcadeVirtualKey, arcadeTap } from "../arcade/useArcadeInput";
import { typeText, textPrefixMatches, type Lang } from "../typing/engine";
import { gameLabels, type GameLabels } from "../arcade/labels";
import { useIsTouch } from "../lib/useIsTouch";
import { useSettingsStore, resolveKeyLayout } from "../store/useSettingsStore";
import { useArcadeBestStore } from "../store/useArcadeBestStore";
import { sound } from "../lib/sound";
import { shareResult } from "../lib/share";
import { ArcadeField, ArcadeInputBar, TOUCH_FIELD_SCALE } from "./ArcadeShell";
import { Mascot, type Mood } from "./Mascot";
import { SoundToggle, GlossToggle } from "./ToolbarControls";
import { BurstLayer, FeverBadge, BestScoreBanner, useRetryOnEnter, type BurstItem } from "./ArcadeFx";

export function FallingWords({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(fallingReducer, lang, initFalling);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const [shakeOn, setShakeOn] = useState(false);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);
  const uidRef = useRef(1);
  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`falling:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);

  useArcadeInput(lang, dispatch);
  useGameLoop((dt) => dispatch({ t: "tick", dt }), s.status === "playing");

  const handleRetry = useCallback(() => {
    setShareMsg(null);
    setIsNewBest(false);
    setBursts([]);
    dispatch({ t: "reset" });
  }, []);
  useRetryOnEnter(s.status === "over", handleRetry);

  useEffect(() => {
    if (!s.fx) return;
    if (s.fx.combo >= 2) sound.combo(s.fx.combo);
    else sound.correct();
    setMood("happy");
    const uid = uidRef.current++;
    const item: BurstItem = {
      uid,
      xPct: s.fx.xPct,
      y: s.fx.y,
      yUnit: "px",
      points: s.fx.points,
      combo: s.fx.combo,
      color: s.fx.combo >= 5 ? "#fbbf24" : "#3aabf7",
    };
    setBursts((prev) => [...prev.slice(-6), item]);
    const t1 = window.setTimeout(() => setMood("idle"), 450);
    const t2 = window.setTimeout(() => setBursts((prev) => prev.filter((b) => b.uid !== uid)), 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [s.fx]);

  useEffect(() => {
    if (s.shake === 0) return;
    sound.error();
    setMood("oops");
    setShakeOn(true);
    const t1 = window.setTimeout(() => setShakeOn(false), 220);
    const t2 = window.setTimeout(() => setMood("idle"), 400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [s.shake]);

  useEffect(() => {
    if (s.status !== "over") return;
    sound.complete();
    setIsNewBest(useArcadeBestStore.getState().recordScore("falling", lang, s.score));
  }, [s.status, lang, s.score]);

  const onShare = async () => {
    const text = ["한글 타자 · K-Type 🌠 별똥별", `점수 ${s.score} · 레벨 ${s.level} · 최대 콤보 ${s.maxCombo}`, "https://workmate.tools/ktype"].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? "공유 실패" : r === "shared" ? "공유됨 ✓" : "복사됨 ✓");
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onExit} className="rounded-lg px-3 py-1.5 text-sm" style={{ color: "var(--color-text-tertiary)", border: "1px solid var(--color-border-subtle)" }}>← {L.home}</button>
        <div className="flex items-center gap-2.5 text-sm">
          <FeverBadge combo={s.combo} />
          <span style={{ color: "var(--color-text-secondary)" }}>Lv.<b style={{ color: "var(--color-accent-hover)" }}>{s.level}</b></span>
          <span aria-label={`생명 ${s.lives}`}>{"❤️".repeat(Math.max(0, s.lives))}<span style={{ opacity: 0.25 }}>{"🤍".repeat(Math.max(0, 5 - s.lives))}</span></span>
          <span className="tabular-nums font-bold" style={{ color: "var(--color-text-hero)" }}>{s.score}</span>
          <GlossToggle uiLang={uiLang} />
          <SoundToggle uiLang={uiLang} />
        </div>
      </div>

      <ArcadeField
        height={FIELD_H}
        scale={touch ? TOUCH_FIELD_SCALE : 1}
        fever={s.combo >= 5}
        shake={shakeOn}
        background="radial-gradient(120% 80% at 50% 0%, #12142b 0%, #07080b 70%)"
        overlay={
          s.status === "over" ? (
            <GameOver
              score={s.score}
              level={s.level}
              maxCombo={s.maxCombo}
              best={bestScore}
              isNewBest={isNewBest}
              uiLang={uiLang}
              shareMsg={shareMsg}
              labels={L}
              onRetry={handleRetry}
              onShare={onShare}
              onExit={onExit}
            />
          ) : null
        }
      >
        <Stars />
        {s.fallers.map((f) => (
          <FallerView key={f.id} faller={f} typedText={typedText} lang={lang} showGloss={showGloss} />
        ))}
        <BurstLayer items={bursts} />
      </ArcadeField>

      <ArcadeInputBar
        mood={mood}
        typedText={typedText}
        hint={L.hintFalling}
        lang={lang}
        uiLang={uiLang}
        layout={layout}
        onKey={arcadeVirtualKey(dispatch)}
        onTap={arcadeTap(dispatch)}
        showKeyboard={touch}
      />
    </div>
  );
}

function FallerView({ faller, typedText, lang, showGloss }: { faller: Faller; typedText: string; lang: Lang; showGloss: boolean }) {
  const isTarget = typedText !== "" && textPrefixMatches(typedText, faller.word.text, lang);
  const typedLen = isTarget ? Array.from(typedText).length : 0;
  const cells = Array.from(faller.word.text);
  const depth = faller.y / FIELD_H;

  return (
    <div
      className="absolute flex -translate-x-1/2 items-baseline gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-2xl font-bold transition-colors"
      style={{
        left: `${faller.xPct}%`, top: faller.y,
        background: isTarget ? "var(--color-accent-bg)" : "transparent",
        border: isTarget ? "1px solid var(--color-accent)" : "1px solid transparent",
        boxShadow: isTarget ? "0 0 16px -4px var(--color-accent)" : "none",
        color: depth > 0.75 ? "var(--color-danger)" : "var(--color-text-hero)",
      }}
    >
      <span>
        {cells.map((ch, i) => (
          <span key={i} style={{ color: i < typedLen ? "var(--color-accent-hover)" : undefined }}>{ch}</span>
        ))}
      </span>
      {showGloss && faller.word.gloss && (
        <span className="text-xs font-medium" style={{ color: "var(--color-text-tertiary)" }}>
          {faller.word.gloss}
        </span>
      )}
    </div>
  );
}

function Stars() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${(i * 37 + 11) % 97}%`,
            top: `${(i * 53 + 7) % 92}%`,
            width: i % 3 === 0 ? 3 : 2,
            height: i % 3 === 0 ? 3 : 2,
            background: "#fff",
            opacity: 0.15 + (i % 4) * 0.12,
          }}
        />
      ))}
    </div>
  );
}

function GameOver({
  score,
  level,
  maxCombo,
  best,
  isNewBest,
  uiLang,
  shareMsg,
  labels,
  onRetry,
  onShare,
  onExit,
}: {
  score: number;
  level: number;
  maxCombo: number;
  best: number;
  isNewBest: boolean;
  uiLang: Lang;
  shareMsg: string | null;
  labels: GameLabels;
  onRetry: () => void;
  onShare: () => void;
  onExit: () => void;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 backdrop-blur-sm" style={{ background: "rgba(7,8,11,0.86)" }}>
      <Mascot mood={isNewBest ? "celebrate" : "oops"} size={68} />
      <div className="text-lg font-bold" style={{ color: "var(--color-text-hero)" }}>{labels.gameOver}</div>
      <BestScoreBanner best={best} isNewBest={isNewBest} uiLang={uiLang} />
      <div className="flex items-center gap-6">
        <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "var(--color-accent-hover)" }}>{score}</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{labels.score}</span></div>
        <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "var(--color-text-hero)" }}>Lv.{level}</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{labels.level}</span></div>
        <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "#fbbf24" }}>{maxCombo}×</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{labels.maxCombo}</span></div>
      </div>
      <div className="flex w-64 flex-col gap-2">
        <button onClick={onRetry} className="ktype-btn-hard w-full rounded-xl py-3 text-base font-bold" style={{ background: "var(--color-accent)", color: "#fff" }}>
          {labels.retry} <span className="ml-1 text-xs opacity-80">Enter ↵</span>
        </button>
        <div className="flex gap-2">
          <button onClick={onShare} className="flex-1 rounded-xl py-2.5 text-sm active:scale-95" style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}>{shareMsg ?? labels.share}</button>
          <button onClick={onExit} className="flex-1 rounded-xl py-2.5 text-sm active:scale-95" style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}>{labels.home}</button>
        </div>
      </div>
    </div>
  );
}
