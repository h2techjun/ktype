import { useSettingsStore } from "../store/useSettingsStore";
import type { Lang } from "../typing/engine";

/** 상단 헤더용 타건 효과음 켜기/끄기 버튼. */
export function SoundToggle({ uiLang }: { uiLang: Lang }) {
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const toggleSound = useSettingsStore((s) => s.toggleSound);
  const label =
    uiLang === "en"
      ? soundEnabled
        ? "Mute sound"
        : "Unmute sound"
      : soundEnabled
        ? "효과음 끄기"
        : "효과음 켜기";

  return (
    <button
      type="button"
      onClick={toggleSound}
      aria-label={label}
      aria-pressed={soundEnabled}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-full text-sm transition-colors active:scale-95"
      style={{
        background: soundEnabled ? "var(--color-bg-card)" : "var(--color-bg-elevated)",
        color: soundEnabled ? "var(--color-text-primary)" : "var(--color-text-muted)",
        border: `1px solid ${soundEnabled ? "var(--color-border-default)" : "var(--color-border-subtle)"}`,
      }}
    >
      {soundEnabled ? "🔊" : "🔇"}
    </button>
  );
}

/** 상단 헤더용 단어·문장 뜻 표시 켜기/끄기 버튼. */
export function GlossToggle({ uiLang }: { uiLang: Lang }) {
  const showGloss = useSettingsStore((s) => s.showGloss);
  const toggleGloss = useSettingsStore((s) => s.toggleGloss);
  const label = uiLang === "en" ? "Meaning" : "뜻";

  return (
    <button
      type="button"
      onClick={toggleGloss}
      aria-pressed={showGloss}
      title={uiLang === "en" ? "Toggle word meaning" : "단어·문장 뜻 표시 전환"}
      className="flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition-colors active:scale-95"
      style={{
        background: showGloss ? "var(--color-accent-bg)" : "var(--color-bg-elevated)",
        color: showGloss ? "var(--color-accent-hover)" : "var(--color-text-muted)",
        border: `1px solid ${showGloss ? "var(--color-accent)" : "var(--color-border-subtle)"}`,
      }}
    >
      <span>💡</span>
      <span>{label}</span>
    </button>
  );
}

/** 단어·문장 바로 옆에 표시되는 뜻(gloss) 배지. */
export function GlossBadge({
  gloss,
  roman,
  showRoman,
}: {
  gloss?: string;
  roman?: string;
  showRoman?: boolean;
}) {
  if (!gloss && !(showRoman && roman)) return null;
  return (
    <div
      className="flex flex-col items-start justify-center rounded-2xl px-3.5 py-2 text-left"
      style={{
        background: "var(--color-bg-elevated)",
        border: "1px solid var(--color-border-default)",
      }}
    >
      {gloss && (
        <span className="text-sm font-bold leading-snug sm:text-base" style={{ color: "var(--color-text-primary)" }}>
          {gloss}
        </span>
      )}
      {showRoman && roman && (
        <span className="mt-0.5 text-xs italic leading-tight" style={{ color: "var(--color-text-tertiary)" }}>
          {roman}
        </span>
      )}
    </div>
  );
}
