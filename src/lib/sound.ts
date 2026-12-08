// Web Audio 합성 사운드 — 오디오 파일 없이(0 바이트) 기계식 키보드 타건감과 피드백을 합성한다.
// AudioContext 는 브라우저 정책상 사용자 제스처 이후에만 소리가 나므로 lazy 생성 + resume.

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = true;

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** 20ms 화이트노이즈 버퍼를 1회만 생성해 재사용(타건 클릭감용). */
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.02);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    // 앞쪽이 날카롭고 뒤로 갈수록 빠르게 감쇠하는 클릭 엔벨로프
    const env = Math.pow(1 - i / len, 2.4);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuf = buf;
  return buf;
}

type Wave = "sine" | "square" | "triangle" | "sawtooth";

/** 짧은 톤 하나(ADSR 간이). when = 시작 지연(초). */
function tone(freq: number, dur: number, type: Wave, gain: number, when = 0): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** 기계식 스위치 타건음 — 밴드패스 노이즈 클릭 + 짧은 저음 바디("타닥" 손맛). */
function mechanicalClick(seed: number): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const pitchOffset = (seed % 7) * 28;

  // 1) 스위치 클릭(고주파 노이즈 버스트)
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1850 + pitchOffset * 3;
  filter.Q.value = 2.2;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.09, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
  src.connect(filter);
  filter.connect(ng);
  ng.connect(c.destination);
  src.start(t);

  // 2) 키캡 바닥 타격음(짧고 따뜻한 저음 바디)
  const osc = c.createOscillator();
  const og = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(240 + pitchOffset * 0.4, t);
  osc.frequency.exponentialRampToValueAtTime(95, t + 0.026);
  og.gain.setValueAtTime(0.045, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
  osc.connect(og);
  og.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.032);
}

export const sound = {
  setEnabled(v: boolean): void {
    enabled = v;
  },
  isEnabled(): boolean {
    return enabled;
  },
  /** 사용자 제스처 시점에 오디오 컨텍스트를 깨운다(첫 입력 시 호출). */
  unlock(): void {
    ac();
  },
  /** 매 타건 — 경쾌한 기계식 스위치 클릭. */
  key(seed: number): void {
    mechanicalClick(seed);
  },
  /** 음절 정타 완성 — 맑고 부드러운 딩. */
  correct(): void {
    tone(740, 0.075, "sine", 0.05);
  },
  /** 오타 — 귀에 거슬리지 않으면서 명확한 저음 톡. */
  error(): void {
    tone(185, 0.08, "triangle", 0.08);
    tone(140, 0.1, "triangle", 0.06, 0.045);
  },
  /** 콤보 상승 — 콤보 수에 따라 음이 올라간다. */
  combo(n: number): void {
    tone(520 + Math.min(n, 14) * 36, 0.1, "triangle", 0.07);
  },
  /** 스테이지 완주 — 상승 아르페지오. */
  complete(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "sine", 0.09, i * 0.08));
  },
};
