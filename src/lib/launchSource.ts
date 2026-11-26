// 앱이 어디서 열렸는지 — MS 스토어 설치본인지, 설치형(standalone) PWA 인지, 그냥 브라우저인지.
//
// MS 스토어에서 설치된 PWA 는 Edge 가 첫 내비게이션에 Referer `app-info://platform/microsoft-store`
// 를 붙인다(Microsoft Learn, progressive-web-apps/how-to/microsoft-store). 이 값이 스토어 유입을
// 세는 유일한 신호라 localStorage 에 한 번 남겨 두고, 이후 실행도 같은 출처로 집계한다.
//
// 측정은 workmate.tools 의 GA4 속성(G-SB1N3M6YM1)에 이벤트 하나만 보낸다 — page_view 는 끈다.
// 랜딩의 iframe 안에서 열릴 때(= browser)는 아무것도 보내지 않아 기존 랜딩 집계와 겹치지 않는다.

export type LaunchSource = "msstore" | "standalone" | "browser";

export const MS_STORE_REFERRER = "app-info://platform/microsoft-store";
const STORAGE_KEY = "ktype.launchSource";
const GA_ID = "G-SB1N3M6YM1";

/** 순수 판정 — 테스트 가능. referrer 가 스토어면 msstore, 아니면 standalone 여부, 둘 다 아니면 browser. */
export function classifyLaunch(referrer: string, standalone: boolean, remembered: string | null): LaunchSource {
  if (referrer === MS_STORE_REFERRER || remembered === "msstore") return "msstore";
  if (standalone) return "standalone";
  return "browser";
}

export function detectLaunchSource(): LaunchSource {
  let remembered: string | null = null;
  try {
    remembered = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* 저장소 차단 환경 — 기억 없이 판정 */
  }
  const standalone =
    typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
  const source = classifyLaunch(document.referrer, standalone, remembered);
  if (source === "msstore" && remembered !== "msstore") {
    try {
      localStorage.setItem(STORAGE_KEY, "msstore");
    } catch {
      /* 무시 */
    }
  }
  return source;
}

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** 설치형으로 열렸을 때만 GA4 에 app_launch 이벤트 1건. 브라우저(iframe 포함)는 보내지 않는다. */
export function reportLaunch(source: LaunchSource): void {
  if (source === "browser") return;
  window.dataLayer = window.dataLayer ?? [];
  const gtag: Gtag = (...args) => {
    window.dataLayer!.push(args);
  };
  window.gtag = window.gtag ?? gtag;
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { send_page_view: false });
  window.gtag("event", "app_launch", { launch_source: source, app: "ktype" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}
