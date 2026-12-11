// Web Audio 합성 사운드 — 오디오 파일 없이(0 바이트) 기계식 키보드 타건감과
// 아케이드 히트마커·피버·특수 기믹 효과음을 합성한다.
// 마스터 게인 + DynamicsCompressor + 동시 발음 12개 상한으로 클리핑을 방지한다.

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let compressor: DynamicsCompressorNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = true;
let activeVoices = 0;
let lastJitter = 0;
const MAX_VOICES = 22;
const lastEventAt: Record<string, number> = {};

function bus(): { c: AudioContext; out: AudioNode } | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 12;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.12;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.82;
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return masterGain ? { c: ctx, out: masterGain } : null;
}

function throttle(tag: string, minMs = 32): boolean {
  const now = performance.now();
  const prev = lastEventAt[tag] ?? 0;
  if (now - prev < minMs) return true;
  lastEventAt[tag] = now;
  return false;
}

/** ±semitones 범위의 균등 피치 지터(직전 값과 너무 비슷하면 재추첨). */
function jitterFactor(semitones: number): number {
  let r = (Math.random() * 2 - 1) * semitones;
  if (Math.abs(r - lastJitter) < semitones * 0.25) {
    r = -r * 0.85;
  }
  lastJitter = r;
  return Math.pow(2, r / 12);
}

/** 24ms 화이트노이즈 버퍼를 1회만 생성해 재사용. */
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.024);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    const env = Math.pow(1 - i / len, 2.2);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuf = buf;
  return buf;
}

type Wave = "sine" | "square" | "triangle" | "sawtooth";

function tone(
  freq: number,
  dur: number,
  type: Wave,
  gain: number,
  when = 0,
  endFreq?: number,
  highPriority = false,
): void {
  const b = bus();
  if (!b || (!highPriority && activeVoices >= MAX_VOICES)) return;
  const { c, out } = b;
  const t = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(out);
  activeVoices += 1;
  osc.onended = () => {
    activeVoices = Math.max(0, activeVoices - 1);
  };
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(freq: number, q: number, dur: number, gain: number, when = 0): void {
  const b = bus();
  if (!b || activeVoices >= MAX_VOICES) return;
  const { c, out } = b;
  const t = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  const ng = c.createGain();
  ng.gain.setValueAtTime(gain, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(ng);
  ng.connect(out);
  activeVoices += 1;
  src.onended = () => {
    activeVoices = Math.max(0, activeVoices - 1);
  };
  src.start(t);
}

/** 5음계 콤보 주파수(C5=523.25Hz 기준, 10콤보 이상 옥타브 순환). */
export function comboPitch(n: number): number {
  const pentatonic = [0, 2, 4, 7, 9];
  const idx = Math.max(0, n - 1) % 10;
  const octave = Math.floor(idx / 5);
  const semi = pentatonic[idx % 5] + octave * 12;
  return 523.25 * Math.pow(2, semi / 12);
}

/** 기계식 스위치 타건음 — ±0.7반음 피치 지터로 자연스러운 타건감. */
function mechanicalClick(_seed: number): void {
  if (throttle("key", 18)) return;
  const jf = jitterFactor(0.7);
  noiseBurst(1900 * jf, 2.2, 0.018, 0.085);
  tone(245 * jf, 0.028, "triangle", 0.045, 0, 95);
}

export const sound = {
  setEnabled(v: boolean): void {
    enabled = v;
  },
  isEnabled(): boolean {
    return enabled;
  },
  unlock(): void {
    bus();
  },
  /** 매 타건 — 기계식 스위치 클릭. */
  key(seed: number): void {
    mechanicalClick(seed);
  },
  /** 음절 정타 완성. */
  correct(): void {
    tone(740 * jitterFactor(0.5), 0.075, "sine", 0.055);
  },
  /** 오타 — 귀에 거슬리지 않는 짧은 저음 톡. */
  error(): void {
    if (throttle("error", 45)) return;
    const jf = jitterFactor(0.5);
    tone(185 * jf, 0.075, "triangle", 0.075);
    tone(138 * jf, 0.09, "triangle", 0.055, 0.04);
  },
  /** 콤보 상승 — 5음계 반음 상승. */
  combo(n: number): void {
    const f = comboPitch(n) * jitterFactor(0.35);
    tone(f, 0.095, "triangle", 0.075);
  },
  /** 아케이드 격추 — CoD식 3겹 히트마커 + 피버 10+ 배음 레이어. */
  hit(comboN: number, clean = false): void {
    if (throttle("hit", 28)) return;
    const f = comboPitch(Math.max(1, comboN)) * jitterFactor(0.4);
    noiseBurst(4100, 3.5, 0.014, 0.09);
    tone(f, 0.08, "triangle", 0.08);
    tone(125, 0.06, "sine", 0.065, 0, 58);
    if (comboN >= 10) tone(f * 1.5, 0.075, "sine", 0.04, 0.01);
    if (clean || comboN >= 20) tone(f * 2, 0.055, "sine", 0.035, 0.015);
  },
  /** 체력 손실 / 성문 피격 — 오타와 확실히 분리된 묵직한 충격음. */
  damage(): void {
    if (throttle("damage", 80)) return;
    noiseBurst(420, 1.2, 0.024, 0.16);
    tone(110, 0.19, "sawtooth", 0.12, 0, 48, true);
    tone(72, 0.22, "sine", 0.13, 0.02, 38, true);
  },
  /** 피버 티어 진입(1/2/3). */
  fever(tier: 1 | 2 | 3): void {
    const base = tier === 3 ? 659 : tier === 2 ? 587 : 523;
    [1, 1.25, 1.5].forEach((m, i) => tone(base * m, 0.14, "triangle", 0.08, i * 0.05, undefined, true));
  },
  /** ⭐ 골드 단어 격파. */
  gold(): void {
    tone(880, 0.11, "sine", 0.085);
    tone(1318.5, 0.16, "sine", 0.09, 0.055);
  },
  /** ❄️ 프리즈 / ⏱️ 타임. */
  freeze(): void {
    tone(420, 0.22, "sine", 0.08, 0, 1680);
    tone(1046, 0.14, "triangle", 0.05, 0.06);
  },
  /** 💚 회복. */
  heal(): void {
    tone(523.25, 0.12, "sine", 0.08);
    tone(659.25, 0.16, "sine", 0.085, 0.065);
  },
  /** 💣 체인 폭발. */
  chain(step = 0): void {
    const delay = step * 0.06;
    const mult = Math.pow(2, (step * 2) / 12);
    noiseBurst(680 * mult, 1.6, 0.024, 0.13, delay);
    tone(160 * mult, 0.16, "sawtooth", 0.09, delay, 55);
  },
  /** 👑 보스 격파. */
  bossClear(): void {
    tone(65, 0.32, "sine", 0.14, 0, 42, true);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.2, "triangle", 0.09, i * 0.06, undefined, true));
  },
  /** 웨이브/레벨 업. */
  waveUp(): void {
    tone(392, 0.14, "triangle", 0.07, 0, 784);
  },
  /** 시작 GO 2음. */
  go(): void {
    tone(523.25, 0.08, "triangle", 0.07);
    tone(783.99, 0.12, "triangle", 0.085, 0.06);
  },
  /** Space 버퍼 초기화 — 가벼운 "슉". */
  clearBuf(): void {
    tone(620, 0.045, "sine", 0.045, 0, 310);
  },
  /** 생존형 패배 — 하강 단조 3음(승리 팡파르와 분리). */
  gameOver(): void {
    [392, 311.13, 261.63].forEach((f, i) => tone(f, 0.22, "triangle", 0.085, i * 0.11));
  },
  /** 스테이지 완주 / 신기록 상승 아르페지오. */
  complete(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "sine", 0.09, i * 0.08));
  },
};
