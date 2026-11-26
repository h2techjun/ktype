import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { detectLaunchSource, reportLaunch } from "./lib/launchSource";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root 엘리먼트를 찾을 수 없습니다.");

// MS 스토어 설치본·standalone PWA 로 열렸을 때만 GA4 에 app_launch 1건(랜딩 iframe 은 제외).
reportLaunch(detectLaunchSource());

// service worker — 프로덕션 빌드에서만. scope 는 base(/ktype/) 와 같다.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* SW 는 부가 기능 — 실패해도 게임은 그대로 돈다 */
    });
  });
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
