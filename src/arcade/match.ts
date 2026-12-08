import { jamoSequence } from "../hangul/ime";
import { textPrefixMatches, typeText, type TypeState } from "../typing/engine";

// 아케이드 타겟 매칭 — 입력한 자모 시퀀스가 목표 단어의 접두인지(받침 이동 포함).
export function typedPrefixMatches(typed: string, target: string): boolean {
  if (typed === "") return false;
  const t = jamoSequence(typed);
  const g = jamoSequence(target);
  if (t.length > g.length) return false;
  return t.every((j, i) => g[i] === j);
}

/** 아케이드 공통 접두 매칭 — 천지인 조합 중간 단계(모음/자음 순환 중)는
 *  앞 확정 글자만 검사해 정타가 오타로 튕기지 않도록 유예한다. */
export function arcadeMatchesAny(s: TypeState, targets: readonly string[]): boolean {
  if (targets.length === 0) return false;
  const txt = typeText(s);
  if (txt === "") return true;
  if (s.lang === "ko" && (s.tap.seq !== "" || s.tap.key !== null)) {
    const cells = Array.from(txt);
    const settled = cells.slice(0, -1).join("");
    if (settled === "") return true;
    return targets.some((t) => textPrefixMatches(settled, t, s.lang));
  }
  return targets.some((t) => textPrefixMatches(txt, t, s.lang));
}
