// Builds the data-driven profile cards:
//   assets/hero.svg   the night drifter (assets/drifter.gif) + who I am + how it's running
//   assets/stats.svg  github stats, streaks and top languages, in the same style
// Runs in GitHub Actions (.github/workflows/profile-cards.yml). No dependencies.
// Without a token it writes sample numbers so the layout can be previewed.

import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";

const LOGIN = process.env.GH_LOGIN || "notsomeonebutnoone";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
const GIF = "assets/drifter.gif";

// ---------- style ----------
export const C = {
  bg: "#0d0a1a", border: "#2a1f4d", panel: "#140c2a", line: "#3b2577",
  title: "#a78bfa", key: "#8b7fd1", val: "#ede9fe", pink: "#f0abfc", muted: "#7a72a8", bar: "#a78bfa", off: "#3b2f63",
};
const MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
const SANS = `-apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n = (x) => Number(x).toLocaleString("en-US");
const BASE_CSS = `
  text { font-family: ${MONO}; }
  .title { fill: ${C.title}; font-size: 12px; letter-spacing: 3px; font-weight: 700; }
  .k { fill: ${C.key}; font-size: 11px; letter-spacing: 1.5px; font-weight: 700; }
  .v { fill: ${C.val}; font-size: 13px; }
  .cap { fill: #a5a1c9; font-size: 13px; font-family: ${SANS}; }
  .muted { fill: ${C.muted}; font-size: 10px; }
  .seg { animation: seg 2.4s ease-in-out infinite; }
  @keyframes seg { 0%,100% { opacity: 1 } 50% { opacity: .55 } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

// ---------- data ----------
async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors || !json.data) throw new Error(JSON.stringify(json.errors || json));
  return json.data;
}

async function fetchData() {
  if (!TOKEN) return null;
  const base = await gql(`query($login:String!){ user(login:$login){
    createdAt followers{totalCount} pullRequests{totalCount} issues{totalCount}
    repositoriesContributedTo(first:1, contributionTypes:[COMMIT,PULL_REQUEST,ISSUE,REPOSITORY]){totalCount}
    repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC, orderBy:{field:PUSHED_AT,direction:DESC}){
      totalCount nodes{ isFork stargazerCount
        languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name color } } } } } } }`, { login: LOGIN });
  const u = base.user;
  // contribution history, one calendar year at a time
  const startYear = new Date(u.createdAt).getUTCFullYear();
  const nowYear = new Date().getUTCFullYear();
  const parts = [];
  for (let y = startYear; y <= nowYear; y++) {
    const from = new Date(Math.max(Date.UTC(y, 0, 1), new Date(u.createdAt).getTime())).toISOString();
    const to = new Date(Math.min(Date.UTC(y, 11, 31, 23, 59, 59), Date.now())).toISOString();
    parts.push(`y${y}: contributionsCollection(from:"${from}", to:"${to}"){ totalCommitContributions restrictedContributionsCount
      contributionCalendar{ weeks{ contributionDays{ date contributionCount } } } }`);
  }
  const hist = await gql(`query($login:String!){ user(login:$login){ ${parts.join("\n")} } }`, { login: LOGIN });
  let commits = 0;
  const dayMap = new Map();
  for (const col of Object.values(hist.user)) {
    commits += col.totalCommitContributions;
    for (const w of col.contributionCalendar.weeks) for (const d of w.contributionDays) dayMap.set(d.date, d.contributionCount);
  }
  const today = new Date().toISOString().slice(0, 10);
  const days = [...dayMap.entries()].filter(([d]) => d <= today).sort(([a], [b]) => a.localeCompare(b));

  const own = u.repositories.nodes.filter((r) => !r.isFork);
  const stars = u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
  const langs = new Map();
  for (const r of own) for (const e of r.languages.edges) {
    const cur = langs.get(e.node.name) || { size: 0, color: e.node.color || C.bar };
    cur.size += e.size; langs.set(e.node.name, cur);
  }
  return {
    createdAt: u.createdAt, days, commits, stars,
    prs: u.pullRequests.totalCount, issues: u.issues.totalCount,
    contributedTo: u.repositoriesContributedTo.totalCount,
    repos: u.repositories.totalCount, followers: u.followers.totalCount,
    langs: [...langs.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.size - a.size),
  };
}

function sampleData() {
  const days = [];
  const start = Date.now() - 460 * 86400000;
  for (let i = 0; i <= 460; i++) {
    const d = new Date(start + i * 86400000).toISOString().slice(0, 10);
    days.push([d, (i * 7919) % 11 > 5 ? (i * 31) % 9 : 0]);
  }
  return {
    createdAt: new Date(start).toISOString(), days, commits: 812, stars: 14, prs: 23, issues: 9, contributedTo: 6, repos: 21, followers: 18,
    langs: [
      { name: "Python", size: 52, color: "#3572A5" }, { name: "TypeScript", size: 21, color: "#3178c6" },
      { name: "JavaScript", size: 12, color: "#f1e05a" }, { name: "C", size: 7, color: "#555555" },
      { name: "HTML", size: 5, color: "#e34c26" }, { name: "Verilog", size: 3, color: "#b2b7f8" },
    ],
  };
}

function summarize(d) {
  const counts = d.days.map(([, c]) => c);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const week = sum(counts.slice(-7));
  const last3 = sum(counts.slice(-3));
  const total = sum(counts);
  // current streak (today may still be empty)
  let i = counts.length - 1;
  if (counts[i] === 0) i--;
  let cur = 0, curEnd = i;
  while (i >= 0 && counts[i] > 0) { cur++; i--; }
  const curStart = curEnd - cur + 1;
  // longest streak
  let best = 0, bestEnd = -1, run = 0;
  counts.forEach((c, j) => { run = c > 0 ? run + 1 : 0; if (run > best) { best = run; bestEnd = j; } });
  const date = (j) => (j >= 0 && d.days[j] ? new Date(d.days[j][0] + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");
  return {
    week, last3, total, firstDay: date(0),
    cur, curRange: cur ? `${date(curStart)} – ${date(curEnd)}` : "no active streak",
    best, bestRange: best ? `${date(bestEnd - best + 1)} – ${date(bestEnd)}` : "",
  };
}

// ---------- hero ----------
function typed(lines, x, y0, lh, cycle) {
  let defs = "", body = "", t = 0.5;
  lines.forEach(({ text, cls, cw }, i) => {
    const len = text.length, start = t, per = 0.06;
    t = start + len * per + 0.35;
    const values = ["0"], keys = ["0"];
    const push = (time, w) => { values.push(String(w)); keys.push((time / cycle).toFixed(4)); };
    push(start, 0);
    for (let c = 1; c <= len; c++) push(start + c * per, (c * cw + 2).toFixed(1));
    push(cycle - 0.6, 0);
    values.push("0"); keys.push("1");
    defs += `<clipPath id="ty${i}"><rect x="${x}" y="${y0 + i * lh - 15}" height="20" width="0"><animate attributeName="width" dur="${cycle}s" repeatCount="indefinite" calcMode="discrete" values="${values.join(";")}" keyTimes="${keys.join(";")}"/></rect></clipPath>`;
    body += `<text x="${x}" y="${y0 + i * lh}" class="${cls}" clip-path="url(#ty${i})">${esc(text)}</text>`;
  });
  return { defs, body };
}

function hero(s, age, sample) {
  const W = 860, H = 320;
  const scene = { x: 32, y: 54, w: 470, h: 240 };
  const parked = s.last3 === 0;
  const mood = parked ? "parked, engine cold" : s.week >= 40 ? "full send" : s.week >= 15 ? "drifting" : "cruising";
  const nitro = parked ? 0 : Math.max(1, Math.min(10, Math.ceil(s.week / 5)));
  const gif = existsSync(GIF) ? readFileSync(GIF).toString("base64") : "";

  const sx = 540;
  const say = parked
    ? { defs: "", body: `<text x="${sx}" y="80" class="hi">engine's cold.</text><text x="${sx}" y="102" class="say">push a commit</text><text x="${sx}" y="122" class="say">to start it up</text>` }
    : typed([
        { text: "hi, i'm chirag", cls: "hi", cw: 9.6 },
        { text: "i build ai automations", cls: "say", cw: 7.8 },
        { text: "at tenteron", cls: "say", cw: 7.8 },
      ], sx, 80, 21, 12);

  const rows = [
    ["MOOD", mood],
    ["FUEL THIS WEEK", `${n(s.week)} contributions`],
    ["STREAK", `${n(s.cur)} day${s.cur === 1 ? "" : "s"}`],
    ["ODOMETER", `${n(s.total)} contributions`],
  ];
  const y0 = 160, gap = 24;
  let stats = rows.map(([k, v], i) => `<text x="${sx}" y="${y0 + i * gap}" class="k">${k}</text><text x="${sx + 128}" y="${y0 + i * gap}" class="v">${esc(v)}</text>`).join("");
  const by = y0 + rows.length * gap;
  stats += `<text x="${sx}" y="${by}" class="k">NITRO</text>`;
  for (let i = 0; i < 10; i++) {
    const on = i < nitro;
    stats += `<rect x="${sx + 128 + i * 14}" y="${by - 10}" width="10" height="10" fill="${on ? C.bar : "none"}" stroke="${on ? C.bar : C.off}" stroke-width="1.2"${on ? ` class="seg" style="animation-delay:${(i * 0.12).toFixed(2)}s"` : ""}/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Night drifter: a car that runs on my commits. Mood: ${esc(mood)}. ${s.week} contributions this week.">
<title>night drifter</title>
<defs>
  <clipPath id="scene"><rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" rx="8"/></clipPath>
  ${say.defs}
</defs>
<style>${BASE_CSS}
  .hi { fill: ${C.pink}; font-size: 16px; font-weight: 700; }
  .say { fill: ${C.val}; font-size: 13px; }
  .tag { fill: ${C.muted}; font-size: 11px; letter-spacing: 1px; }
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>
<text x="32" y="38" class="title">NIGHT DRIFTER</text>
<text x="${sx}" y="38" class="tag">it runs on my commits</text>
<g clip-path="url(#scene)">
  <rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" fill="${C.panel}"/>
  ${gif ? `<image x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" preserveAspectRatio="xMidYMid slice" href="data:image/gif;base64,${gif}"${parked ? ' opacity="0.35"' : ""}/>` : ""}
  ${parked ? `<text x="${scene.x + scene.w / 2}" y="${scene.y + scene.h / 2 + 6}" text-anchor="middle" class="title" style="font-size:18px">PARKED</text>` : ""}
</g>
<rect x="${scene.x}" y="${scene.y}" width="${scene.w}" height="${scene.h}" rx="8" fill="none" stroke="${C.line}" stroke-width="2"/>
${say.body}
${stats}
<text x="${sx}" y="${by + 32}" class="cap">it drifts on my commits</text>
<text x="${sx}" y="${by + 50}" class="cap">no commits, it parks</text>
${sample ? `<text x="${W - 32}" y="${H - 10}" text-anchor="end" class="muted">sample numbers · refresh on next run</text>` : ""}
</svg>
`;
}

// ---------- stats ----------
function statsCard(d, s, sample) {
  const W = 860, H = 280;
  const col1 = 32, col2 = 322, col3 = 598, right1 = 282, right3 = 828;
  const rows = [
    ["TOTAL STARS", d.stars], ["COMMITS", d.commits], ["PULL REQUESTS", d.prs], ["ISSUES", d.issues],
    ["CONTRIBUTED TO", d.contributedTo], ["PUBLIC REPOS", d.repos], ["FOLLOWERS", d.followers],
  ];
  const g1 = rows.map(([k, v], i) => `<text x="${col1}" y="${86 + i * 25}" class="k">${k}</text><text x="${right1}" y="${86 + i * 25}" text-anchor="end" class="v">${n(v)}</text>`).join("");

  const blocks = [
    [n(s.total), "TOTAL CONTRIBUTIONS", s.firstDay ? `${s.firstDay} – present` : ""],
    [n(s.cur), "CURRENT STREAK", s.curRange],
    [n(s.best), "LONGEST STREAK", s.bestRange],
  ];
  const g2 = blocks.map(([v, k, r], i) => {
    const y = 92 + i * 62;
    return `<text x="${col2}" y="${y}" class="big${i === 1 ? " hot" : ""}">${v}</text><text x="${col2}" y="${y + 18}" class="k">${k}</text><text x="${col2}" y="${y + 32}" class="muted">${esc(r)}</text>`;
  }).join("");

  const top = d.langs.slice(0, 6);
  const totalSize = top.reduce((a, l) => a + l.size, 0) || 1;
  let bx = col3, bar = "";
  const bw = right3 - col3;
  top.forEach((l) => { const w = (l.size / totalSize) * bw; bar += `<rect x="${bx.toFixed(1)}" y="68" width="${Math.max(w, 1).toFixed(1)}" height="8" fill="${l.color}"/>`; bx += w; });
  const g3 = top.map((l, i) => {
    const y = 106 + i * 24;
    return `<circle cx="${col3 + 5}" cy="${y - 4}" r="4.5" fill="${l.color}"/><text x="${col3 + 18}" y="${y}" class="v">${esc(l.name)}</text><text x="${right3}" y="${y}" text-anchor="end" class="pct">${((l.size / totalSize) * 100).toFixed(1)}%</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub stats: ${d.stars} stars, ${d.commits} commits, ${s.total} contributions, current streak ${s.cur} days, longest streak ${s.best} days.">
<title>github stats</title>
<defs><clipPath id="bar"><rect x="${col3}" y="68" width="${bw}" height="8" rx="4"/></clipPath></defs>
<style>${BASE_CSS}
  .big { fill: ${C.val}; font-size: 24px; font-weight: 700; }
  .hot { fill: ${C.pink}; }
  .pct { fill: ${C.key}; font-size: 12px; }
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>
<text x="${col1}" y="42" class="title">GITHUB</text>
<text x="${col2}" y="42" class="title">STREAK</text>
<text x="${col3}" y="42" class="title">TOP LANGUAGES</text>
<line x1="${col2 - 22}" y1="30" x2="${col2 - 22}" y2="${H - 30}" stroke="${C.border}"/>
<line x1="${col3 - 22}" y1="30" x2="${col3 - 22}" y2="${H - 30}" stroke="${C.border}"/>
${g1}
${g2}
<rect x="${col3}" y="68" width="${bw}" height="8" rx="4" fill="${C.off}"/>
<g clip-path="url(#bar)">${bar}</g>
${g3}
${sample ? `<text x="${W - 32}" y="${H - 10}" text-anchor="end" class="muted">sample numbers · refresh on next run</text>` : ""}
</svg>
`;
}

// ---------- main ----------
let data = null;
try { data = await fetchData(); } catch (e) { console.error("data fetch failed:", e.message); }
const sample = !data;
const d = data || sampleData();
const s = summarize(d);
const age = Math.floor((Date.now() - new Date(d.createdAt).getTime()) / 86400000);
mkdirSync("assets", { recursive: true });
writeFileSync("assets/hero.svg", hero(s, age, sample));
writeFileSync("assets/stats.svg", statsCard(d, s, sample));
console.log("wrote assets/hero.svg, assets/stats.svg", { sample, week: s.week, total: s.total, cur: s.cur, best: s.best, stars: d.stars, commits: d.commits });
