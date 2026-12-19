// Generates assets/cursed-spirit.svg: a tiny cursed spirit that feeds on commits.
// Runs in GitHub Actions (see .github/workflows/cursed-spirit.yml).
// Data: GitHub GraphQL contribution calendar. Without a token it falls back to sample stats.

import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

const LOGIN = process.env.GH_LOGIN || "notsomeonebutnoone";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
const OUT = process.env.OUT || "assets/cursed-spirit.svg";
// Optional: drop your own animated GIF at assets/pet.gif and it replaces the pixel spirit.
const PET_GIF = process.env.PET_GIF || "assets/pet.gif";

// ---------- data ----------
async function fetchStats() {
  if (!TOKEN) return null;
  const query = `query($login:String!){ user(login:$login){ createdAt
    contributionsCollection{ contributionCalendar{ weeks{ contributionDays{ date contributionCount } } } } } }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "cursed-spirit" },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  const json = await res.json();
  if (!json.data?.user) throw new Error("GraphQL error: " + JSON.stringify(json.errors || json));
  const user = json.data.user;
  const days = user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));
  return { createdAt: user.createdAt, days };
}

function summarize({ createdAt, days }) {
  const counts = days.map((d) => d.contributionCount);
  const last = (n) => counts.slice(-n).reduce((a, b) => a + b, 0);
  const week = last(7);
  const last3 = last(3);
  // streak: consecutive days with contributions, counting back from today (today may still be empty)
  let i = counts.length - 1;
  if (counts[i] === 0) i--;
  let streak = 0;
  while (i >= 0 && counts[i] > 0) { streak++; i--; }
  const age = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000);
  return { week, last3, streak, age };
}

function derive({ week, last3, streak, age }) {
  const sealed = last3 === 0;
  const mood = sealed ? "sealed (napping)" : week >= 40 ? "overflowing" : week >= 15 ? "awakened" : "lurking";
  const grade = week >= 40 ? "special grade" : week >= 25 ? "grade 1" : week >= 12 ? "grade 2" : week >= 5 ? "grade 3" : "grade 4";
  const bond = Math.max(sealed ? 0 : 1, Math.min(10, Math.ceil(week / 5)));
  return { sealed, mood, grade, bond, week, streak, age };
}

// ---------- art ----------
// Original pixel cursed spirit with a sealing talisman. 22 x 21 grid.
const SPRITE = [
  ".........TTTT.........",
  ".........TRRT.........",
  ".........TTTT.........",
  "......KKKTRRTKKK......",
  "....KKLLLTTTTLLLKK....",
  "...KLLLLLTRRTLLLLLK...",
  "..KLLBBBBTTTTBBBBLLK..",
  "..KLBBBBBBTTBBBBBBLK..",
  ".KLBBEEEBBBBBBEEEBBLK.",
  ".KLBEEPEEBBBBEEPEEBLK.",
  ".KBBEEPPEBBBBEPPEEBBK.",
  ".KBBBEEEBBBBBBEEEBBBK.",
  ".KBCCBBBBBBBBBBBBCCBK.",
  ".KBBBBBMBMBMBMBBBBBBK.",
  ".KBBBBBBMBMBMBBBBBBBK.",
  ".KBBBBBBBBBBBBBBBBBBK.",
  ".KBBBBBBBBBBBBBBBBBBK.",
  "..KBBBBBBBBBBBBBBBBK..",
  "..KBBBBKBBBBKBBBBBBK..",
  "...KBBK.KBBK.KBBBK....",
  "....KK...KK...KKK.....",
];
const PAL = {
  K: "#07040f", B: "#2e1b5c", L: "#4c2f96", E: "#f4efff", P: "#c026d3",
  M: "#e9d5ff", C: "#f472b6", T: "#f1e4c3", R: "#dc2626",
};
const PX = 7;

function spriteRects(filter) {
  let out = "";
  SPRITE.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "." || !filter(c)) return;
      out += `<rect x="${x * PX}" y="${y * PX}" width="${PX}" height="${PX}" fill="${PAL[c]}"/>`;
    })
  );
  return out;
}

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

// typed text: clip rect width steps through characters inside a looping cycle
function typed(lines, x, y0, lh, cycle) {
  const CW = 7.8; // monospace char width at 13px
  let defs = "", body = "";
  let t = 0.6;
  lines.forEach((line, i) => {
    const n = line.length;
    const start = t, perChar = 0.07, end = start + n * perChar;
    t = end + 0.35;
    const values = ["0"], keyTimes = ["0"];
    const push = (time, w) => { values.push(String(w)); keyTimes.push((time / cycle).toFixed(4)); };
    push(start, 0);
    for (let c = 1; c <= n; c++) push(start + c * perChar, (c * CW + 2).toFixed(1));
    push(cycle - 0.8, 0);
    values.push("0"); keyTimes.push("1");
    defs += `<clipPath id="ty${i}"><rect x="${x}" y="${y0 + i * lh - 13}" height="18" width="0">` +
      `<animate attributeName="width" dur="${cycle}s" repeatCount="indefinite" calcMode="discrete" values="${values.join(";")}" keyTimes="${keyTimes.join(";")}"/></rect></clipPath>`;
    body += `<text x="${x}" y="${y0 + i * lh}" clip-path="url(#ty${i})" class="say${i === 0 ? " hi" : ""}">${esc(line)}</text>`;
  });
  return { defs, body };
}

function render(s, sample) {
  const W = 860, H = 300;
  const scene = { x: 32, y: 54, w: 470, h: 214 };
  const say = typed(["hi, i'm chirag", "i build ai automations", "at tenteron"], 262, 108, 22, 12);

  const stats = [
    ["MOOD", s.mood],
    ["GRADE", s.grade],
    ["CURSED ENERGY", `${s.week} contributions`],
    ["STREAK", `${s.streak} day${s.streak === 1 ? "" : "s"}`],
    ["AGE", `${s.age} days`],
  ];
  const sx = 540, sy = 88, gap = 26;
  let statsSvg = stats.map(([k, v], i) =>
    `<text x="${sx}" y="${sy + i * gap}" class="k">${k}</text><text x="${sx + 128}" y="${sy + i * gap}" class="v">${esc(v)}</text>`
  ).join("");
  const by = sy + stats.length * gap;
  statsSvg += `<text x="${sx}" y="${by}" class="k">BOND</text>`;
  for (let i = 0; i < 10; i++) {
    const on = i < s.bond;
    statsSvg += `<rect x="${sx + 128 + i * 14}" y="${by - 10}" width="10" height="10" fill="${on ? "#a78bfa" : "none"}" stroke="${on ? "#a78bfa" : "#3b2f63"}" stroke-width="1.2"${on ? ` class="seg" style="animation-delay:${(i * 0.12).toFixed(2)}s"` : ""}/>`;
  }

  // wisps of cursed energy (pixel flames) rising
  const wisp = (x, y, d, delay, scale = 1) =>
    `<g class="wisp" style="animation-duration:${d}s;animation-delay:${delay}s"><g transform="translate(${x} ${y}) scale(${scale})">` +
    `<rect x="3" y="0" width="3" height="3" fill="#c4b5fd"/><rect x="0" y="3" width="9" height="3" fill="#8b5cf6"/>` +
    `<rect x="0" y="6" width="9" height="3" fill="#6d28d9"/><rect x="3" y="9" width="3" height="3" fill="#4c1d95"/></g></g>`;

  // stars
  const starPts = [[60, 78], [120, 70], [200, 92], [390, 74], [450, 96], [300, 66], [168, 128], [430, 140], [70, 150]];
  const stars = starPts.map(([x, y], i) =>
    `<rect x="${x}" y="${y}" width="3" height="3" fill="#ddd6fe" class="star" style="animation-delay:${(i * 0.37).toFixed(2)}s"/>`).join("");

  // pixel crescent moon
  const moon = `<g transform="translate(46 66)">` +
    [[2,0,6],[1,1,8],[0,2,4],[0,3,3],[0,4,3],[0,5,4],[1,6,8],[2,7,6]]
      .map(([x, y, w]) => `<rect x="${x * 4}" y="${y * 4}" width="${w * 4}" height="4" fill="#f1e4c3"/>`).join("") + `</g>`;

  const spriteW = SPRITE[0].length * PX, spriteH = SPRITE.length * PX;
  const spX = 70, spY = scene.y + scene.h - spriteH - 6;
  const eyesOpen = spriteRects((c) => c === "E" || c === "P");
  const eyelidRows = [8, 9, 10, 11];
  // closed-eye line drawn over the eye area
  const closed = `<rect x="${4 * PX}" y="${10 * PX}" width="${4 * PX}" height="${PX}" fill="#e9d5ff"/>` +
    `<rect x="${14 * PX}" y="${10 * PX}" width="${4 * PX}" height="${PX}" fill="#e9d5ff"/>`;
  const lids = `<rect x="${4 * PX}" y="${8 * PX}" width="${5 * PX}" height="${4 * PX}" fill="${PAL.B}"/>` +
    `<rect x="${13 * PX}" y="${8 * PX}" width="${5 * PX}" height="${4 * PX}" fill="${PAL.B}"/>`;
  void eyelidRows;

  const eyes = s.sealed
    ? `${lids}${closed}`
    : `<g>${eyesOpen}</g><g class="blink">${lids}${closed}</g>`;

  const zzz = s.sealed
    ? `<g class="zzz"><text x="${spX + spriteW - 6}" y="${spY + 22}" class="z">z</text><text x="${spX + spriteW + 8}" y="${spY + 6}" class="z" style="font-size:16px">z</text></g>`
    : "";

  // speech bubble (pixel border); while sealed it only mutters
  const bub = { x: 248, y: 80, w: 236, h: 84 };
  const bubble = `<g>
    <rect x="${bub.x + 4}" y="${bub.y}" width="${bub.w - 8}" height="${bub.h}" fill="#f4efff"/>
    <rect x="${bub.x}" y="${bub.y + 4}" width="${bub.w}" height="${bub.h - 8}" fill="#f4efff"/>
    <rect x="${bub.x + 4}" y="${bub.y + bub.h - 4}" width="${bub.w - 8}" height="4" fill="#cbbcf5"/>
    <rect x="${bub.x - 8}" y="${bub.y + bub.h - 28}" width="8" height="6" fill="#f4efff"/>
    <rect x="${bub.x - 14}" y="${bub.y + bub.h - 24}" width="6" height="4" fill="#f4efff"/>
  </g>`;
  const sayBody = s.sealed
    ? `<text x="262" y="108" class="say hi">zzz… sealed.</text><text x="262" y="130" class="say">push a commit</text><text x="262" y="152" class="say">to break the seal</text>`
    : say.body;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="A tiny cursed spirit that feeds on commits. Mood: ${esc(s.mood)}. ${s.week} contributions this week.">
<title>tiny cursed spirit</title>
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1a1040"/><stop offset="1" stop-color="#2b1563"/>
  </linearGradient>
  <radialGradient id="aura" cx="0.5" cy="0.6" r="0.5">
    <stop offset="0" stop-color="#a855f7" stop-opacity="0.55"/><stop offset="1" stop-color="#a855f7" stop-opacity="0"/>
  </radialGradient>
  <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="1.6" height="1.6" fill="#ffffff" opacity="0.08"/></pattern>
  <clipPath id="sceneClip"><rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}"/></clipPath>
  ${s.sealed ? "" : say.defs}
</defs>
<style>
  text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace; }
  .title { fill: #a78bfa; font-size: 12px; letter-spacing: 3px; font-weight: 700; }
  .kanji { fill: #dc2626; font-size: 13px; letter-spacing: 2px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif; }
  .k { fill: #8b7fd1; font-size: 11px; letter-spacing: 1.5px; font-weight: 700; }
  .v { fill: #ede9fe; font-size: 13px; }
  .cap { fill: #a5a1c9; font-size: 13px; font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; }
  .say { fill: #1b1033; font-size: 13px; font-weight: 600; }
  .hi { fill: #7c3aed; }
  .z { fill: #c4b5fd; font-size: 12px; font-weight: 700; }
  .sample { fill: #6b5fa8; font-size: 10px; }
  .bob { animation: bob 2.4s ease-in-out infinite; }
  @keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
  .sway { transform-box: fill-box; transform-origin: 50% 100%; animation: sway 3.2s ease-in-out infinite; }
  @keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
  .blink { opacity: 0; animation: blink 5s steps(1) infinite; }
  @keyframes blink { 0%,92% { opacity: 0 } 93%,96% { opacity: 1 } 97%,100% { opacity: 0 } }
  .aura { transform-box: fill-box; transform-origin: center; animation: pulse 2.4s ease-in-out infinite; }
  @keyframes pulse { 0%,100% { opacity: .55; transform: scale(1) } 50% { opacity: .95; transform: scale(1.08) } }
  .wisp { opacity: 0; animation-name: rise; animation-iteration-count: infinite; animation-timing-function: linear; }
  @keyframes rise { 0% { opacity: 0; transform: translateY(0) } 15% { opacity: .9 } 80% { opacity: .5 } 100% { opacity: 0; transform: translateY(-120px) } }
  .star { animation: tw 3s steps(2) infinite; }
  @keyframes tw { 0%,100% { opacity: .9 } 50% { opacity: .2 } }
  .seg { animation: seg 2.4s ease-in-out infinite; }
  @keyframes seg { 0%,100% { opacity: 1 } 50% { opacity: .55 } }
  .zzz { animation: zz 3s ease-in-out infinite; }
  @keyframes zz { 0%,100% { transform: translateY(0); opacity: .9 } 50% { transform: translateY(-6px); opacity: .4 } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>

<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="#0d0a1a" stroke="#2a1f4d"/>
<text x="32" y="38" class="title">TINY CURSED SPIRIT</text>
<text x="234" y="38" class="kanji">呪霊 · 封</text>

<g clip-path="url(#sceneClip)">
  <rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" fill="url(#sky)"/>
  <rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" fill="url(#dots)"/>
  ${stars}
  ${moon}
  <rect x="${scene.x}" y="${scene.y + scene.h - 14}" width="${scene.w}" height="14" fill="#12092b"/>
  <rect x="${scene.x}" y="${scene.y + scene.h - 14}" width="${scene.w}" height="2" fill="#3b2577"/>
  ${s.sealed ? "" : [wisp(60, 230, 4.2, 0), wisp(210, 236, 5.1, 1.4, 0.8), wisp(150, 240, 3.8, 2.6, 1.2), wisp(36 + 190, 250, 4.6, 0.7), wisp(100, 250, 5.4, 3.1, 0.7)].join("")}
  <ellipse cx="${spX + spriteW / 2}" cy="${spY + spriteH * 0.62}" rx="${spriteW * 0.75}" ry="${spriteH * 0.62}" fill="url(#aura)" class="aura"${s.sealed ? ' opacity="0.25" style="animation:none"' : ""}/>
  ${existsSync(PET_GIF)
    ? `<image x="${scene.x + 8}" y="${scene.y + 8}" width="200" height="${scene.h - 22}" preserveAspectRatio="xMidYMax meet" href="data:image/gif;base64,${readFileSync(PET_GIF).toString("base64")}"${s.sealed ? ' opacity="0.45"' : ""}/>`
    : `<g class="bob"${s.sealed ? ' style="animation-duration:5s"' : ""}>
    <g transform="translate(${spX} ${spY})">
      ${spriteRects((c) => !"TRE P".includes(c))}
      ${eyes}
      <g class="sway">${spriteRects((c) => c === "T" || c === "R")}</g>
    </g>
  </g>
  ${zzz}`}
  ${bubble}
  ${sayBody}
  <rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" fill="none" stroke="#3b2577" stroke-width="3"/>
</g>

${statsSvg}
<text x="${sx}" y="250" class="cap">it feeds on my commits</text>
<text x="${sx}" y="270" class="cap">no commits, it gets sealed</text>
${sample ? `<text x="${W - 32}" y="${H - 10}" text-anchor="end" class="sample">sample stats · refreshes on next run</text>` : ""}
</svg>
`;
}

// ---------- main ----------
let data = null;
try { data = await fetchStats(); } catch (e) { console.error(e.message); }
const sample = !data;
const base = data ? summarize(data) : {
  week: Number(process.env.SAMPLE_WEEK ?? 23), last3: Number(process.env.SAMPLE_LAST3 ?? 5),
  streak: Number(process.env.SAMPLE_STREAK ?? 6), age: Number(process.env.SAMPLE_AGE ?? 700),
};
const s = derive(base);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, render(s, sample));
console.log(`wrote ${OUT}`, { ...s, sample });
