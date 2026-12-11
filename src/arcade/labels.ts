import type { Lang } from "../typing/engine";

// 게임 화면 공통 라벨(ko/en) — 모든 UI 문자열의 단일 진실원(SSOT).
export interface GameLabels {
  home: string;
  retry: string;
  share: string;
  copied: string;
  shared: string;
  failed: string;
  score: string;
  level: string;
  wave: string;
  cleared: string;
  popped: string;
  words: string;
  maxCombo: string;
  cpm: string;
  accuracy: string;
  rank: string;
  best: string;
  newBest: string;
  legacyBest: string;
  gameOver: string;
  timeUp: string;
  breached: string;
  hintFalling: string;
  hintSpeed: string;
  hintBubble: string;
  hintDefense: string;
  readyTitle: string;
  readySubKey: string;
  readySubTouch: string;
  pausedTitle: string;
  resume: string;
  restart: string;
  clearInput: string;
  pauseBtn: string;
  nextQueue: string;
  missedWords: string;
  feverT1: string;
  feverT2: string;
  feverT3: string;
  tagClean: string;
  tagClutch: string;
  tagQuick: string;
  tagChain: string;
  tagBoss: string;
  tagHeal: string;
  tagFreeze: string;
  tagTime: string;
  bossIncoming: string;
  frozenBanner: string;
  modeSurvival: string;
  modeWaves: string;
  mode60s: string;
  mode40s: string;
  firstTry: string;
  totalClears: string;
  topRank: string;
  playsCount: string;
}

const EN: GameLabels = {
  home: "Home",
  retry: "Retry",
  share: "Share",
  copied: "Copied ✓",
  shared: "Shared ✓",
  failed: "Failed",
  score: "Score",
  level: "Lv.",
  wave: "Wave",
  cleared: "Cleared",
  popped: "Popped",
  words: "Words",
  maxCombo: "Max Combo",
  cpm: "CPM",
  accuracy: "Acc",
  rank: "Rank",
  best: "Best",
  newBest: "🎉 NEW BEST",
  legacyBest: "v1 Best",
  gameOver: "Game Over",
  timeUp: "Time's Up!",
  breached: "Gate Breached!",
  hintFalling: "Type the falling words",
  hintSpeed: "Type the word",
  hintBubble: "Pop the bubbles",
  hintDefense: "Defend the gate",
  readyTitle: "READY",
  readySubKey: "Type the first word to start · Space clear · Esc pause",
  readySubTouch: "Tap or type to start · ✕ clear",
  pausedTitle: "PAUSED",
  resume: "Resume",
  restart: "Restart",
  clearInput: "Clear",
  pauseBtn: "Pause",
  nextQueue: "NEXT",
  missedWords: "Missed Words",
  feverT1: "FEVER ×1.25",
  feverT2: "SUPER ×1.5",
  feverT3: "OVERDRIVE ×2.0",
  tagClean: "CLEAN",
  tagClutch: "CLUTCH",
  tagQuick: "QUICK",
  tagChain: "CHAIN",
  tagBoss: "BOSS CLEAR",
  tagHeal: "HP +1",
  tagFreeze: "SLOW 4s",
  tagTime: "+3s TIME",
  bossIncoming: "👑 BOSS INCOMING",
  frozenBanner: "❄️ SLOW MOTION",
  modeSurvival: "Survival",
  modeWaves: "Waves",
  mode60s: "60s Attack",
  mode40s: "40s Sprint",
  firstTry: "Play Now",
  totalClears: "Total Clears",
  topRank: "Top Rank",
  playsCount: "Plays",
};

const KO: GameLabels = {
  home: "홈",
  retry: "다시 하기",
  share: "결과 공유",
  copied: "복사됨 ✓",
  shared: "공유됨 ✓",
  failed: "공유 실패",
  score: "점수",
  level: "Lv.",
  wave: "웨이브",
  cleared: "클리어",
  popped: "터뜨림",
  words: "단어",
  maxCombo: "최대 콤보",
  cpm: "타/분",
  accuracy: "정확도",
  rank: "랭크",
  best: "최고",
  newBest: "🎉 신기록 달성!",
  legacyBest: "이전 기록",
  gameOver: "게임 오버",
  timeUp: "시간 종료!",
  breached: "성문 함락!",
  hintFalling: "떨어지는 단어를 입력하세요",
  hintSpeed: "단어를 입력하세요",
  hintBubble: "버블 단어를 입력하세요",
  hintDefense: "다가오는 단어를 입력하세요",
  readyTitle: "준비",
  readySubKey: "첫 단어를 입력하면 시작 · Space 지우기 · Esc 일시정지",
  readySubTouch: "화면을 탭하거나 입력하면 시작 · ✕ 지우기",
  pausedTitle: "일시정지",
  resume: "계속하기",
  restart: "다시 시작",
  clearInput: "지우기",
  pauseBtn: "일시정지",
  nextQueue: "다음 단어",
  missedWords: "놓친 단어",
  feverT1: "피버 ×1.25",
  feverT2: "슈퍼 피버 ×1.5",
  feverT3: "오버드라이브 ×2.0",
  tagClean: "무결점",
  tagClutch: "극적 격추",
  tagQuick: "쾌속 격추",
  tagChain: "연쇄 폭발",
  tagBoss: "보스 격파",
  tagHeal: "체력 +1",
  tagFreeze: "슬로우 4초",
  tagTime: "시간 +3초",
  bossIncoming: "👑 보스 출현",
  frozenBanner: "❄️ 슬로우 모션",
  modeSurvival: "생존",
  modeWaves: "웨이브",
  mode60s: "60초 어택",
  mode40s: "40초 질주",
  firstTry: "처음 해보기",
  totalClears: "누적 격파",
  topRank: "최고 랭크",
  playsCount: "플레이",
};

export function gameLabels(lang: Lang): GameLabels {
  return lang === "en" ? EN : KO;
}
