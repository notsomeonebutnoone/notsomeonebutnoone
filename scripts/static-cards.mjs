// Builds the cards that don't change with data: assets/tech-stack.svg and assets/social-*.svg.
// Icons come from Simple Icons (CC0) and Font Awesome Free (CC BY 4.0).
// Run: cd scripts && npm install && node static-cards.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import * as si from "simple-icons";
import { faLinkedin } from "@fortawesome/free-brands-svg-icons";
import { faGlobe } from "@fortawesome/free-solid-svg-icons";

const OUT = process.argv[2] || "../assets";
const C = { bg: "#0d0a1a", border: "#2a1f4d", panel: "#140c2a", line: "#3b2577", title: "#a78bfa", icon: "#c4b5fd", val: "#ede9fe" };
const MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
const CW = 7.3; // char width at 12px mono

const simple = (icon) => ({ vw: 24, vh: 24, d: icon.path });
const fa = (def) => ({ vw: def.icon[0], vh: def.icon[1], d: def.icon[4] });

function pill(x, y, label, icon, h = 30, size = 14) {
  const pad = 12, gap = icon ? 8 : 0, iw = icon ? size : 0;
  const w = pad * 2 + iw + gap + label.length * CW;
  let g = `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="${h / 2}" fill="${C.panel}" stroke="${C.line}"/>`;
  if (icon) {
    const sc = size / Math.max(icon.vw, icon.vh);
    const ox = x + pad + (size - icon.vw * sc) / 2, oy = y + (h - icon.vh * sc) / 2;
    g += `<path transform="translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${sc.toFixed(4)})" d="${icon.d}" fill="${C.icon}"/>`;
  }
  g += `<text x="${(x + pad + iw + gap).toFixed(1)}" y="${y + h / 2 + 4}" class="t">${label}</text>`;
  return { g, w };
}

const style = `<style>text { font-family: ${MONO}; } .t { fill: ${C.val}; font-size: 12px; letter-spacing: .3px; } .title { fill: ${C.title}; font-size: 12px; letter-spacing: 3px; font-weight: 700; }</style>`;

// tech stack card
const tech = [
  ["C", si.siC], ["Python", si.siPython], ["JavaScript", si.siJavascript], ["Anaconda", si.siAnaconda],
  ["Angular", si.siAngular], ["Vue.js", si.siVuedotjs], ["Vite", si.siVite], ["OpenGL", si.siOpengl],
  ["Django", si.siDjango], ["FastAPI", si.siFastapi], ["After Effects"], ["Photoshop"], ["Premiere Pro"], ["Audition"],
  ["NumPy", si.siNumpy], ["Pandas", si.siPandas], ["PyTorch", si.siPytorch], ["Matplotlib"],
  ["scikit-learn", si.siScikitlearn], ["TensorFlow", si.siTensorflow],
];
const W = 860, left = 32, right = W - 32;
let x = left, y = 62, body = "";
for (const [label, icon] of tech) {
  const probe = pill(0, 0, label, icon && simple(icon));
  if (x + probe.w > right) { x = left; y += 40; }
  const p = pill(x, y, label, icon && simple(icon));
  body += p.g; x += p.w + 10;
}
const H = y + 30 + 28;
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/tech-stack.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tech stack: ${tech.map((t) => t[0]).join(", ")}">
<title>tech stack</title>${style}
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>
<text x="32" y="38" class="title">TECH STACK</text>
${body}
</svg>
`);

// social pills, one file each so every one can be a link
const socials = [
  ["x", "X", simple(si.siX)], ["youtube", "YOUTUBE", simple(si.siYoutube)], ["instagram", "INSTAGRAM", simple(si.siInstagram)],
  ["twitch", "TWITCH", simple(si.siTwitch)], ["linkedin", "LINKEDIN", fa(faLinkedin)], ["portfolio", "PORTFOLIO", fa(faGlobe)],
];
for (const [file, label, icon] of socials) {
  const h = 34;
  const p = pill(1, 1, label, icon, h, 15);
  const w = Math.ceil(p.w + 2);
  writeFileSync(`${OUT}/social-${file}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 2}" viewBox="0 0 ${w} ${h + 2}" role="img" aria-label="${label}">
<title>${label.toLowerCase()}</title>${style.replace(".t {", ".t { font-weight: 700; letter-spacing: 1.5px;")}
${p.g.replace(`fill="${C.panel}"`, `fill="${C.bg}"`)}
</svg>
`);
}
console.log("wrote tech-stack.svg and", socials.length, "social pills");
