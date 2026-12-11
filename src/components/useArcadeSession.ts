import { useCallback, useEffect, useRef, useState } from "react";
import type { FxEvent } from "../arcade/arcadeCore";
import type { GameLabels } from "../arcade/labels";
import { sound } from "../lib/sound";
import type { Mood } from "./Mascot";

export type PlayPhase = "ready" | "playing" | "paused";

export interface BurstItem {
  uid: number;
  xPct: number;
  y: number;
  yUnit: "px" | "%";
  points: number;
  combo: number;
  color: string;
  tagLabel?: string;
}

export interface BeamItem {
  uid: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
}

export interface BannerItem {
  uid: number;
  text: string;
  color: string;
}

export interface ArcadeSessionOptions {
  status: "playing" | "over";
  fxSeq: number;
  fxEvents: readonly FxEvent[];
  accentColor: string;
  labels: GameLabels;
  /** 빔 발사 원점(% 좌표). 미지정 시 빔 생략. */
  beamOrigin?: { xPct: number; yPct: number };
  /** px 좌표를 %로 변환하기 위한 필드 높이(별똥별 = 440). */
  fieldHeight?: number;
  /** 생존형 게임 여부(게임오버 시 패배음 vs 완주음 구분). */
  survival?: boolean;
}

function tagTextOf(tag: FxEvent["tag"], L: GameLabels): string | undefined {
  switch (tag) {
    case "OVERDRIVE": return L.feverT3;
    case "CLUTCH": return L.tagClutch;
    case "CLEAN": return L.tagClean;
    case "QUICK": return L.tagQuick;
    case "CHAIN": return L.tagChain;
    case "BOSS": return L.tagBoss;
    case "HEAL": return L.tagHeal;
    case "FREEZE": return L.tagFreeze;
    case "TIME": return L.tagTime;
    default: return undefined;
  }
}

/** 4종 아케이드 게임이 공유하는 세션/FX 디렉터 훅.
 *  - ready/playing/paused 상태 + visibilitychange/blur 자동 일시정지
 *  - fxSeq 단조 증가 기반 단일 소비 + ref 타이머 장부(기존 useEffect([s.fx]) cleanup 버그 원천 해결) */
export function useArcadeSession(opts: ArcadeSessionOptions) {
  const { status, fxSeq, fxEvents, accentColor, labels, beamOrigin, fieldHeight = 440 } = opts;
  const [phase, setPhase] = useState<PlayPhase>("ready");
  const [mood, setMood] = useState<Mood>("idle");
  const [shakeOn, setShakeOn] = useState(false);
  const [inputShake, setInputShake] = useState(false);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [beams, setBeams] = useState<BeamItem[]>([]);
  const [banner, setBanner] = useState<BannerItem | null>(null);

  const lastSeqRef = useRef(0);
  const uidRef = useRef(1);
  const timersRef = useRef<Set<number>>(new Set());

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);

  // 언마운트 시 모든 예약 타이머 정리
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  // 탭 전환 / 창 포커스 이탈 시 자동 일시정지
  useEffect(() => {
    const pauseIfPlaying = () => {
      setPhase((p) => (p === "playing" && status === "playing" ? "paused" : p));
    };
    const onVis = () => {
      if (document.hidden) pauseIfPlaying();
    };
    window.addEventListener("blur", pauseIfPlaying);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", pauseIfPlaying);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [status]);

  // fxSeq 변경 시에만 신규 이벤트를 소비(tick이 와도 기존 버스트 타이머가 끊기지 않는다)
  useEffect(() => {
    if (fxSeq === 0 || fxSeq === lastSeqRef.current) return;
    lastSeqRef.current = fxSeq;

    for (const ev of fxEvents) {
      if (ev.type === "hit" || ev.type === "chain" || ev.type === "boss") {
        const isChain = ev.type === "chain";
        const isBoss = ev.type === "boss";
        if (isBoss) sound.bossClear();
        else if (isChain) sound.chain(1);
        else if (ev.kind === "gold") sound.gold();
        else if (ev.kind === "freeze" || ev.kind === "time") sound.freeze();
        else if (ev.kind === "heal") sound.heal();
        else sound.hit(ev.combo ?? 1, ev.tag === "CLEAN");

        setMood("happy");
        schedule(() => setMood("idle"), 420);

        const uid = uidRef.current++;
        const color =
          isBoss ? "#818cf8" :
          ev.kind === "gold" ? "#fde047" :
          ev.kind === "freeze" || ev.kind === "time" ? "#e0f2fe" :
          ev.kind === "heal" ? "#4ade80" :
          isChain ? "#fb923c" : accentColor;

        if (ev.xPct != null && ev.y != null) {
          const item: BurstItem = {
            uid,
            xPct: ev.xPct,
            y: ev.y,
            yUnit: ev.yUnit ?? "%",
            points: ev.points ?? 0,
            combo: ev.combo ?? 0,
            color,
            tagLabel: tagTextOf(ev.tag, labels),
          };
          setBursts((prev) => [...prev.slice(-3), item]);
          schedule(() => setBursts((prev) => prev.filter((b) => b.uid !== uid)), 680);

          if (beamOrigin && !isChain) {
            const toY = ev.yUnit === "px" ? (ev.y / fieldHeight) * 100 : ev.y;
            const beamUid = uidRef.current++;
            const beam: BeamItem = {
              uid: beamUid,
              fromX: beamOrigin.xPct,
              fromY: beamOrigin.yPct,
              toX: ev.xPct,
              toY,
              color,
            };
            setBeams((prev) => [...prev.slice(-3), beam]);
            schedule(() => setBeams((prev) => prev.filter((b) => b.uid !== beamUid)), 200);
          }
        }
      } else if (ev.type === "damage") {
        sound.damage();
        setMood("oops");
        setShakeOn(true);
        schedule(() => setShakeOn(false), 260);
        schedule(() => setMood("idle"), 450);
      } else if (ev.type === "typo") {
        sound.error();
        setMood("oops");
        setInputShake(true);
        schedule(() => setInputShake(false), 140);
        schedule(() => setMood("idle"), 350);
      } else if (ev.type === "fever" && ev.tier && ev.tier >= 1) {
        sound.fever(ev.tier as 1 | 2 | 3);
        const uid = uidRef.current++;
        const text =
          ev.tier === 3 ? labels.feverT3 : ev.tier === 2 ? labels.feverT2 : labels.feverT1;
        const color = ev.tier === 3 ? "#38bdf8" : ev.tier === 2 ? "#fb923c" : "#fde047";
        setBanner({ uid, text, color });
        schedule(() => setBanner((cur) => (cur?.uid === uid ? null : cur)), 1200);
      } else if (ev.type === "wave" && ev.wave) {
        sound.waveUp();
        const uid = uidRef.current++;
        const isBossWave = ev.wave >= 5 && ev.wave % 5 === 0;
        const text = isBossWave ? labels.bossIncoming : `${labels.wave} ${ev.wave}`;
        setBanner({ uid, text, color: isBossWave ? "#818cf8" : accentColor });
        schedule(() => setBanner((cur) => (cur?.uid === uid ? null : cur)), 1200);
      }
    }
  }, [fxSeq, fxEvents, accentColor, labels, beamOrigin, fieldHeight, schedule]);

  const startPlay = useCallback(() => {
    setPhase((p) => (p === "ready" ? "playing" : p));
  }, []);

  const togglePause = useCallback(() => {
    if (status !== "playing") return;
    setPhase((p) => (p === "playing" ? "paused" : p === "paused" ? "playing" : p));
  }, [status]);

  const resetSession = useCallback(() => {
    lastSeqRef.current = 0;
    setPhase("ready");
    setMood("idle");
    setShakeOn(false);
    setInputShake(false);
    setBursts([]);
    setBeams([]);
    setBanner(null);
  }, []);

  return {
    phase,
    setPhase,
    mood,
    shakeOn,
    inputShake,
    bursts,
    beams,
    banner,
    startPlay,
    togglePause,
    resetSession,
    running: status === "playing" && phase === "playing",
  };
}
