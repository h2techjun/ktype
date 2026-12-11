import { useSettingsStore } from "../store/useSettingsStore";
import { useProgressStore } from "../store/useProgressStore";
import { useArcadeBestStore, type ArcadeGameId } from "../store/useArcadeBestStore";
import { overallStat } from "../lib/progress";
import { gameLabels } from "../arcade/labels";
import { RANK_ORDER, type ArcadeRank } from "../arcade/arcadeCore";
import type { Lang } from "../typing/engine";
import { Mascot } from "./Mascot";
import { LangToggle } from "./LangToggle";
import { SoundToggle } from "./ToolbarControls";
import { RankBadge } from "./ArcadeFx";

// 홈 허브 — 두 언어 축(uiLang × targetLang) + 4종 아케이드 프리미엄 허브.
interface GameEntry {
  id: ArcadeGameId;
  accent: string;
  modeKey: "modeSurvival" | "modeWaves" | "mode60s" | "mode40s";
  ko: { name: string; desc: string };
  en: { name: string; desc: string };
}

const GAMES: GameEntry[] = [
  { id: "falling", accent: "#818cf8", modeKey: "modeSurvival", ko: { name: "별똥별", desc: "낙하하는 단어를 레이저로 격추" }, en: { name: "Meteor", desc: "Laser down falling words" } },
  { id: "defense", accent: "#34d399", modeKey: "modeWaves", ko: { name: "성문 방어", desc: "5레인에서 몰려오는 적을 방어" }, en: { name: "Gate Defense", desc: "Defend the 5-lane gate" } },
  { id: "bubble", accent: "#22d3ee", modeKey: "mode60s", ko: { name: "버블 팝", desc: "떠다니는 단어 버블을 연쇄 팝" }, en: { name: "Bubble Pop", desc: "Chain-pop floating bubbles" } },
  { id: "speed", accent: "#a3e635", modeKey: "mode40s", ko: { name: "스피드런", desc: "NEXT 큐를 보며 40초 폭풍 질주" }, en: { name: "Speed Run", desc: "40s sprint with NEXT queue" } },
];

const TEXT: Record<Lang, {
  subtitle: string; displayLabel: string; practiceLabel: string;
  targetKo: string; targetEn: string; practiceName: string; practiceDesc: string; gamesLabel: string; quick: string;
}> = {
  ko: {
    subtitle: "K-Type · 타자를 게임처럼",
    displayLabel: "화면",
    practiceLabel: "무엇을 연습할까요?",
    targetKo: "한글 타자",
    targetEn: "영어 타자",
    practiceName: "연습 모드",
    practiceDesc: "자판 → 단어 → 문장, 단계별로 익히기",
    gamesLabel: "🎮 아케이드 타자 게임",
    quick: "⚡ 스피드체크",
  },
  en: {
    subtitle: "K-Type · type like a game",
    displayLabel: "Display",
    practiceLabel: "What do you want to practice?",
    targetKo: "Korean typing",
    targetEn: "English typing",
    practiceName: "Practice",
    practiceDesc: "Keys → words → sentences, step by step",
    gamesLabel: "🎮 Arcade Typing Games",
    quick: "⚡ Speed check",
  },
};

function GameEmblem({ id, accent }: { id: ArcadeGameId; accent: string }) {
  return (
    <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect width="40" height="40" rx="11" fill={`${accent}1a`} stroke={`${accent}66`} strokeWidth="1.2" />
      {id === "falling" && (
        <>
          <line x1="28" y1="10" x2="17" y2="21" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="30" y1="15" x2="23" y2="22" stroke={accent} strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
          <circle cx="15" cy="24" r="5" fill={accent} />
          <circle cx="14" cy="23" r="2" fill="#ffffff" />
        </>
      )}
      {id === "defense" && (
        <>
          <polygon points="20,8 30,13 30,23 20,31 10,23 10,13" stroke={accent} strokeWidth="2.2" fill={`${accent}28`} />
          <rect x="17" y="18" width="6" height="8" rx="1.5" fill={accent} />
        </>
      )}
      {id === "bubble" && (
        <>
          <circle cx="17" cy="21" r="8" stroke={accent} strokeWidth="2.2" fill={`${accent}26`} />
          <circle cx="14.5" cy="18.5" r="2" fill="#ffffff" opacity="0.7" />
          <circle cx="28" cy="14" r="4.5" stroke={accent} strokeWidth="1.8" fill={`${accent}22`} />
        </>
      )}
      {id === "speed" && (
        <polygon points="22,8 12,22 19,22 17,32 28,18 21,18" fill={accent} />
      )}
    </svg>
  );
}

export function HomeScreen({ onQuick, onPractice, onGame }: { onQuick: () => void; onPractice: () => void; onGame: (id: string) => void }) {
  const uiLang = useSettingsStore((s) => s.uiLang);
  const setUiLang = useSettingsStore((s) => s.setUiLang);
  const targetLang = useSettingsStore((s) => s.targetLang);
  const setTargetLang = useSettingsStore((s) => s.setTargetLang);
  const best = useProgressStore((s) => s.best);
  const arcadeRecords = useArcadeBestStore((s) => s.records);
  const arcadeBest = useArcadeBestStore((s) => s.scores);
  const overall = overallStat(targetLang, best);
  const t = TEXT[uiLang];
  const L = gameLabels(uiLang);

  // 아케이드 종합 전적 집계 (선택된 targetLang 기준)
  let totalCleared = 0;
  let totalPlays = 0;
  let topRank: ArcadeRank = "-";
  for (const g of GAMES) {
    const rec = arcadeRecords[`${g.id}:${targetLang}`];
    if (!rec) continue;
    totalCleared += rec.totalCleared;
    totalPlays += rec.plays;
    if (RANK_ORDER[rec.bestRank] > RANK_ORDER[topRank]) topRank = rec.bestRank;
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onQuick} className="min-h-[44px] rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: "var(--color-bg-card)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-default)" }}>
          ← {t.quick}
        </button>
        <div className="flex items-center gap-2">
          <SoundToggle uiLang={uiLang} />
          <span className="text-[11px]" style={{ color: "var(--color-text-secondary)" }}>{t.displayLabel}</span>
          <LangToggle value={uiLang} onChange={setUiLang} ariaLabel={t.displayLabel} />
        </div>
      </div>

      <header className="flex flex-col items-center gap-1.5 text-center">
        <div className="ktype-float"><Mascot mood="happy" size={74} /></div>
        <h1 className="text-4xl font-black tracking-tight" style={{ color: "var(--color-text-hero)" }}>
          {uiLang === "en" ? "K-Type" : "한글 타자"}
        </h1>
        <p className="text-sm" style={{ color: "var(--color-text-secondary)" }}>{t.subtitle}</p>
      </header>

      {/* 연습 언어 */}
      <div className="flex flex-col items-center gap-2 rounded-2xl px-4 py-3.5" style={{ background: "var(--color-bg-card)", border: "1px solid var(--color-border-default)" }}>
        <span className="text-sm font-semibold" style={{ color: "var(--color-text-secondary)" }}>{t.practiceLabel}</span>
        <LangToggle
          value={targetLang}
          onChange={setTargetLang}
          ariaLabel={t.practiceLabel}
          options={[{ lang: "ko", label: `🇰🇷 ${t.targetKo}` }, { lang: "en", label: `🔤 ${t.targetEn}` }]}
        />
      </div>

      {/* 연습 모드 */}
      <button
        onClick={onPractice}
        className="flex items-center gap-4 rounded-2xl px-5 py-4 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde047]"
        style={{ background: "var(--color-bg-card)", border: "1px solid var(--color-border-default)" }}
      >
        <span className="text-3xl">📚</span>
        <div className="flex flex-1 flex-col gap-1">
          <span className="text-lg font-bold" style={{ color: "var(--color-text-hero)" }}>{t.practiceName}</span>
          <span className="text-xs" style={{ color: "var(--color-text-secondary)" }}>{t.practiceDesc}</span>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--color-bg-elevated)" }}>
              <div className="h-full rounded-full" style={{ width: `${overall.total ? Math.round((overall.done / overall.total) * 100) : 0}%`, background: "var(--color-accent)" }} />
            </div>
            <span className="text-[11px] tabular-nums" style={{ color: "var(--color-text-secondary)" }}>{overall.done}/{overall.total} · {overall.stars}★</span>
          </div>
        </div>
        <span className="text-xl" style={{ color: "var(--color-accent-hover)" }}>›</span>
      </button>

      {/* 아케이드 게임 허브 */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold" style={{ color: "var(--color-text-secondary)" }}>{t.gamesLabel}</h2>
          {totalPlays > 0 && (
            <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
              <span>{L.totalClears} <b style={{ color: "var(--color-text-hero)" }}>{totalCleared}</b></span>
              {topRank !== "-" && <RankBadge rank={topRank} size="sm" />}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {GAMES.map((g) => {
            const info = g[uiLang];
            const k = `${g.id}:${targetLang}`;
            const rec = arcadeRecords[k];
            const bestScore = rec?.bestScore ?? arcadeBest[k] ?? 0;
            const bestRank = rec?.bestRank ?? "-";
            return (
              <button
                key={g.id}
                onClick={() => onGame(g.id)}
                className="group relative flex flex-col gap-2 rounded-2xl px-4 py-4 text-left transition-all hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde047]"
                style={{
                  background: "var(--color-bg-card)",
                  border: `1px solid var(--color-border-strong)`,
                }}
              >
                <div className="flex w-full items-start justify-between gap-1">
                  <GameEmblem id={g.id} accent={g.accent} />
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{ background: `${g.accent}1f`, color: g.accent, border: `1px solid ${g.accent}55` }}
                  >
                    {L[g.modeKey]}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-base font-extrabold" style={{ color: "var(--color-text-hero)" }}>{info.name}</span>
                  <span className="text-[11px] leading-snug" style={{ color: "var(--color-text-secondary)" }}>{info.desc}</span>
                </div>
                <div className="mt-auto flex items-center justify-between pt-1">
                  {bestScore > 0 ? (
                    <>
                      <span className="text-xs font-bold tabular-nums" style={{ color: "#fde047" }}>
                        🏆 {bestScore.toLocaleString()}
                      </span>
                      <RankBadge rank={bestRank} size="sm" />
                    </>
                  ) : (
                    <span className="text-xs font-bold" style={{ color: g.accent }}>
                      {L.firstTry} →
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
