import { describe, expect, it } from "vitest";
import { classifyLaunch, MS_STORE_REFERRER } from "./launchSource";

describe("classifyLaunch — 실행 출처 판정", () => {
  it("MS 스토어 referrer 면 standalone 여부와 무관하게 msstore", () => {
    expect(classifyLaunch(MS_STORE_REFERRER, false, null)).toBe("msstore");
    expect(classifyLaunch(MS_STORE_REFERRER, true, null)).toBe("msstore");
  });

  it("한 번 msstore 로 기억했으면 이후 실행(referrer 없음)도 msstore", () => {
    expect(classifyLaunch("", true, "msstore")).toBe("msstore");
    expect(classifyLaunch("", false, "msstore")).toBe("msstore");
  });

  it("referrer 없이 standalone 이면 standalone(브라우저 메뉴로 설치한 PWA)", () => {
    expect(classifyLaunch("", true, null)).toBe("standalone");
  });

  it("랜딩 iframe 처럼 보통 브라우저 문맥이면 browser — 기억값이 엉뚱해도 승격하지 않는다", () => {
    expect(classifyLaunch("https://workmate.tools/korean-typing", false, null)).toBe("browser");
    expect(classifyLaunch("", false, "garbage")).toBe("browser");
  });
});
