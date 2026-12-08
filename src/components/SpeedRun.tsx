import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { speedReducer, initSpeed, SPEED_DURATION } from "../arcade/speedGame";
import { useGameLoop } from "../arcade/useGameLoop";
import { useArcadeInput, arcadeVirtualKey, arcadeTap } from "../arcade/useArcadeInput";
import { typeText, type Lang } from "../typing/engine";
import { gameLabels } from "../arcade/labels";
import { useIsTouch } from "../lib/useIsTouch";
import { useSettingsStore, resolveKeyLayout } from "../store/useSettingsStore";
import { useArcadeBestStore } from "../store/useArcadeBestStore";
import { sound } from "../lib/sound";
import { shareResult } from "../lib/share";
import { VirtualKeyboard } from "./VirtualKeyboard";
import { Mascot, type Mood } from "./Mascot";
import { SoundToggle, GlossToggle, GlossBadge } from "./ToolbarControls";
import { BurstLayer, FeverBadge, BestScoreBanner, useRetryOnEnter, type BurstItem } from "./ArcadeFx";

export function SpeedRun({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(speedReducer, lang, initSpeed);
  const [mood, setMood] = useState<Mood>("idle");
  const [shakeOn, setShakeOn] = useState(false);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const uidRef = useRef(1);
  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`speed:${lang}`] ?? 0);

  const typedText = typeText(s.typed);
  const L = gameLabels(uiLang);
  const cells = Array.from(s.word.text);
  const typedLen = Array.from(typedText).length;
  const timeRatio = s.timeLeftMs / SPEED_DURATION;
  const fever = s.combo >= 5;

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
    if (s.fxSeq === 0) return;
    if (s.combo >= 2) sound.combo(s.combo);
    else sound.correct();
    setMood("happy");
    const uid = uidRef.current++;
    const item: BurstItem = {
      uid,
      xPct: 50,
      y: 42,
      yUnit: "%",
      points: s.lastPoints,
      combo: s.combo,
      color: s.combo >= 5 ? "#fbbf24" : "#3aabf7",
    };
    setBursts((prev) => [...prev.slice(-4), item]);
    const t1 = window.setTimeout(() => setMood("idle"), 350);
    const t2 = window.setTimeout(() => setBursts((prev) => prev.filter((b) => b.uid !== uid)), 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [s.fxSeq, s.combo, s.lastPoints]);

  useEffect(() => {
    if (s.shake === 0) return;
    sound.error();
    setShakeOn(true);
    setMood("oops");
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
    setIsNewBest(useArcadeBestStore.getState().recordScore("speed", lang, s.score));
  }, [s.status, lang, s.score]);

  const onShare = async () => {
    const text = ["한글 타자 · K-Type ⚡ 스피드런", `${s.cleared}단어 · 점수 ${s.score} · 최대 콤보 ${s.maxCombo}`, "https://workmate.tools/ktype"].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? "공유 실패" : r === "shared" ? "공유됨 ✓" : "복사됨 ✓");
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onExit} className="rounded-lg px-3 py-1.5 text-sm" style={{ color: "var(--color-text-tertiary)", border: "1px solid var(--color-border-subtle)" }}>← {L.home}</button>
        <div className="flex items-center gap-2.5 text-sm">
          <FeverBadge combo={s.combo} />
          <span style={{ color: "var(--color-text-secondary)" }}>{L.cleared} <b style={{ color: "var(--color-text-hero)" }}>{s.cleared}</b></span>
          <span className="tabular-nums font-bold" style={{ color: "var(--color-text-hero)" }}>{s.score}</span>
          <GlossToggle uiLang={uiLang} />
          <SoundToggle uiLang={uiLang} />
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--color-bg-card)" }}>
        <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${timeRatio * 100}%`, background: timeRatio < 0.25 ? "var(--color-danger)" : fever ? "#f59e0b" : "var(--color-accent)" }} />
      </div>

      <div
        className={`relative flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl px-4 py-6 transition-shadow ${fever ? "ktype-fever-glow" : ""}`}
        style={{
          background: "var(--color-bg-card)",
          border: `1px solid ${fever ? "#f59e0b" : "var(--color-border-subtle)"}`,
        }}
      >
        <div className={`flex flex-wrap items-center justify-center gap-4 text-center ${shakeOn ? "ktype-shake" : ""}`}>
          <div className="text-6xl font-black tracking-wide">
            {cells.map((ch, i) => (
              <span key={i} style={{ color: i < typedLen ? "var(--color-accent-hover)" : "var(--color-text-hero)" }}>{ch}</span>
            ))}
          </div>
          {showGloss && (
            <GlossBadge gloss={s.word.gloss} roman={s.word.roman} showRoman={uiLang === "en"} />
          )}
        </div>
        <Mascot mood={mood} size={56} />
        <BurstLayer items={bursts} />

        {s.status === "over" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 rounded-3xl backdrop-blur-sm" style={{ background: "rgba(7,8,11,0.86)" }}>
            <Mascot mood="celebrate" size={68} />
            <div className="text-lg font-bold" style={{ color: "var(--color-text-hero)" }}>{L.timeUp}</div>
            <BestScoreBanner best={bestScore} isNewBest={isNewBest} uiLang={uiLang} />
            <div className="flex items-center gap-6">
              <Stat label={L.words} value={s.cleared} />
              <Stat label={L.score} value={s.score} accent />
              <Stat label={L.maxCombo} value={s.maxCombo} />
            </div>
            <div className="flex w-64 flex-col gap-2">
              <button onClick={handleRetry} className="ktype-btn-hard w-full rounded-xl py-3 text-base font-bold" style={{ background: "var(--color-accent)", color: "#fff" }}>
                {L.retry} <span className="ml-1 text-xs opacity-80">Enter ↵</span>
              </button>
              <div className="flex gap-2">
                <button onClick={onShare} className="flex-1 rounded-xl py-2.5 text-sm active:scale-95" style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}>{shareMsg ?? L.share}</button>
                <button onClick={onExit} className="flex-1 rounded-xl py-2.5 text-sm active:scale-95" style={{ background: "var(--color-bg-elevated)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-subtle)" }}>{L.home}</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex h-12 items-center justify-center rounded-xl text-2xl font-bold" style={{ background: "var(--color-bg-card)", color: typedText ? "var(--color-accent-hover)" : "var(--color-text-muted)", border: "1px solid var(--color-border-subtle)" }}>
        {typedText || L.hintSpeed}
      </div>

      {touch && (
        <VirtualKeyboard
          lang={lang}
          uiLang={uiLang}
          layout={layout}
          next={null}
          nextTap={null}
          onKey={arcadeVirtualKey(dispatch)}
          onTap={arcadeTap(dispatch)}
          compact
          hideHint
        />
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-3xl font-extrabold tabular-nums" style={{ color: accent ? "var(--color-accent-hover)" : "var(--color-text-hero)" }}>{value}</span>
      <span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{label}</span>
    </div>
  );
}
