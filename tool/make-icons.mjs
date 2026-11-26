// public/icons/icon.svg → PNG 192 · 512 · 512 maskable.
// sharp 는 이 레포 의존성이 아니라 worktool(10_worktool) 의 것을 빌려 쓴다 — 아이콘은
// 디자인이 바뀔 때만 다시 만들면 되므로 devDependency 를 늘리지 않는다.
// 사용: node tool/make-icons.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(here, "..", "public", "icons");
const require = createRequire("D:/02_PROJECT/10_worktool/package.json");
const sharp = require("sharp");

const svg = readFileSync(join(iconsDir, "icon.svg"));

async function png(size, out, { maskable = false } = {}) {
  // maskable: 안전 영역(중앙 80%)에 그림이 들어가도록 10% 여백을 두고 배경색으로 채운다.
  const inner = maskable ? Math.round(size * 0.8) : size;
  const img = sharp(svg, { density: 384 }).resize(inner, inner);
  const buf = maskable
    ? await sharp({
        create: { width: size, height: size, channels: 4, background: "#0c0e13" },
      })
        .composite([{ input: await img.png().toBuffer(), gravity: "centre" }])
        .png()
        .toBuffer()
    : await img.png().toBuffer();
  writeFileSync(join(iconsDir, out), buf);
  console.log(`${out} ${size}x${size} ${buf.length}B`);
}

await png(192, "icon-192.png");
await png(512, "icon-512.png");
await png(512, "icon-512-maskable.png", { maskable: true });
