import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { defenseReducer, initDefense, MAX_HP, type Attacker } from "../arcade/defenseGame";
import { useGameLoop } from "../arcade/useGameLoop";
import { useArcadeInput, arcadeVirtualKey, arcadeTap } from "../arcade/useArcadeInput";
import { typeText, textPrefixMatches, type Lang } from "../typing/engine";
import { gameLabels } from "../arcade/labels";
import { useIsTouch } from "../lib/useIsTouch";
import { useSettingsStore, resolveKeyLayout } from "../store/useSettingsStore";
import { useArcadeBestStore } from "../store/useArcadeBestStore";
import { sound } from "../lib/sound";
import { shareResult } from "../lib/share";
import { ArcadeField, ArcadeInputBar, TOUCH_FIELD_SCALE } from "./ArcadeShell";
import { Mascot, type Mood } from "./Mascot";
import { SoundToggle, GlossToggle } from "./ToolbarControls";
import { BurstLayer, FeverBadge, BestScoreBanner, useRetryOnEnter, type BurstItem } from "./ArcadeFx";

const FIELD_H = 440;

export function WordDefense({ onExit, uiLang, targetLang }: { onExit: () => void; uiLang: Lang; targetLang: Lang }) {
  const lang = targetLang;
  const [s, dispatch] = useReducer(defenseReducer, lang, initDefense);
  const [mood, setMood] = useState<Mood>("idle");
  const [shakeOn, setShakeOn] = useState(false);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const uidRef = useRef(1);
  const touch = useIsTouch();
  const layout = resolveKeyLayout(useSettingsStore((st) => st.keyLayout), touch);
  const showGloss = useSettingsStore((st) => st.showGloss);
  const bestScore = useArcadeBestStore((st) => st.scores[`defense:${lang}`] ?? 0);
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
      y: s.fx.laneYPct,
      yUnit: "%",
      points: s.fx.points,
      combo: s.fx.combo,
      color: s.fx.combo >= 5 ? "#fbbf24" : "#10b981",
    };
    setBursts((prev) => [...prev.slice(-6), item]);
    const t1 = window.setTimeout(() => setMood("idle"), 350);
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
    setIsNewBest(useArcadeBestStore.getState().recordScore("defense", lang, s.score));
  }, [s.status, lang, s.score]);

  const onShare = async () => {
    const text = ["한글 타자 · K-Type 🛡️ 성문 방어", `웨이브 ${s.wave} · 점수 ${s.score} · 최대 콤보 ${s.maxCombo}`, "https://workmate.tools/ktype"].join("\n");
    const r = await shareResult(text);
    setShareMsg(r === "failed" ? "공유 실패" : r === "shared" ? "공유됨 ✓" : "복사됨 ✓");
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onExit} className="rounded-lg px-3 py-1.5 text-sm" style={{ color: "var(--color-text-tertiary)", border: "1px solid var(--color-border-subtle)" }}>← {L.home}</button>
        <div className="flex items-center gap-2.5 text-sm">
          <FeverBadge combo={s.combo} />
          <span style={{ color: "var(--color-text-secondary)" }}>{L.wave} <b style={{ color: "var(--color-accent-hover)" }}>{s.wave}</b></span>
          <span aria-label={`성문 HP ${s.hp}`}>{"🛡️".repeat(Math.max(0, s.hp))}<span style={{ opacity: 0.25 }}>{"▫️".repeat(Math.max(0, MAX_HP - s.hp))}</span></span>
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
        background="radial-gradient(120% 100% at 50% 50%, #1a1226 0%, #07080b 72%)"
        overlay={
          s.status === "over" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 backdrop-blur-sm" style={{ background: "rgba(7,8,11,0.86)" }}>
              <Mascot mood={isNewBest ? "celebrate" : "oops"} size={68} />
              <div className="text-lg font-bold" style={{ color: "var(--color-text-hero)" }}>{L.breached}</div>
              <BestScoreBanner best={bestScore} isNewBest={isNewBest} uiLang={uiLang} />
              <div className="flex items-center gap-6">
                <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "var(--color-accent-hover)" }}>{s.score}</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{L.score}</span></div>
                <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "var(--color-text-hero)" }}>{s.wave}</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{L.wave}</span></div>
                <div className="flex flex-col items-center"><span className="text-3xl font-extrabold tabular-nums" style={{ color: "#fbbf24" }}>{s.maxCombo}×</span><span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{L.maxCombo}</span></div>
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
          ) : null
        }
      >
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2" style={{ width: 2, background: "var(--color-border-strong)" }} />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl">🏯</div>
        {s.attackers.map((at) => (
          <AttackerView key={at.id} attacker={at} typedText={typedText} lang={lang} showGloss={showGloss} />
        ))}
        <BurstLayer items={bursts} />
      </ArcadeField>

      <ArcadeInputBar
        mood={mood}
        typedText={typedText}
        hint={L.hintDefense}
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

function AttackerView({ attacker, typedText, lang, showGloss }: { attacker: Attacker; typedText: string; lang: Lang; showGloss: boolean }) {
  const isTarget = typedText !== "" && textPrefixMatches(typedText, attacker.word.text, lang);
  const typedLen = isTarget ? Array.from(typedText).length : 0;
  const cells = Array.from(attacker.word.text);
  const xPct = attacker.side === "left" ? attacker.pos * 0.5 : 100 - attacker.pos * 0.5;
  const danger = attacker.pos > 75;

  return (
    <div
      className="absolute flex items-baseline gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xl font-bold transition-colors"
      style={{
        left: `${xPct}%`, top: `${attacker.laneYPct}%`,
        transform: `translateX(${attacker.side === "left" ? "0" : "-100%"}) translateY(-50%)`,
        background: isTarget ? "var(--color-accent-bg)" : "transparent",
        border: isTarget ? "1px solid var(--color-accent)" : "1px solid transparent",
        boxShadow: isTarget ? "0 0 14px -4px var(--color-accent)" : "none",
        color: danger ? "var(--color-danger)" : "var(--color-text-hero)",
      }}
    >
      <span>
        {cells.map((ch, i) => (
          <span key={i} style={{ color: i < typedLen ? "var(--color-accent-hover)" : undefined }}>{ch}</span>
        ))}
      </span>
      {showGloss && attacker.word.gloss && (
        <span className="text-[11px] font-medium" style={{ color: "var(--color-text-tertiary)" }}>
          {attacker.word.gloss}
        </span>
      )}
    </div>
  );
}
