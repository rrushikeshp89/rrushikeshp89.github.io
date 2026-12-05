// Writes docs/readme/logo.svg: the site icon (src/app/icon.svg) with a short, one-time intro.
// The R's outline draws in, fills, then a faint sheen crosses the tile. Pure CSS inside the
// SVG, so it plays in GitHub's README <img> with no script. The static icon is the default; the
// intro runs only under prefers-reduced-motion: no-preference.
// Run from the repo root after `node tools/icons/generate.mjs`:  node tools/readme-shots/logo.mjs
import { readFileSync, writeFileSync } from "node:fs";

const icon = readFileSync("src/app/icon.svg", "utf8");
const tile = icon.match(/<rect [^>]*\/>/)?.[0];
const letter = icon.match(/<path d="([^"]+)" fill="([^"]+)"/);
if (!tile || !letter) throw new Error("src/app/icon.svg is not in the expected shape");
const [, d, paper] = letter;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="96" height="96" role="img" aria-label="R monogram, the site icon">
<style>
.r{fill:${paper}}
.sheen{opacity:0}
@media (prefers-reduced-motion:no-preference){
.r{fill-opacity:0;stroke:${paper};stroke-width:7;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.4s cubic-bezier(.4,0,.2,1) .2s forwards,fill .5s ease-out 1.3s forwards}
.sheen{animation:sweep 1.1s ease-in-out 1.9s forwards}
}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes fill{to{fill-opacity:1;stroke-opacity:0}}
@keyframes sweep{0%{opacity:1;transform:translateX(-360px) skewX(-18deg)}100%{opacity:1;transform:translateX(620px) skewX(-18deg)}}
</style>
<defs>
<clipPath id="tile">${tile.replace(/ fill="[^"]*"/, "")}</clipPath>
<linearGradient id="glow" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
${tile}
<path class="r" pathLength="1" d="${d}"/>
<g clip-path="url(#tile)"><rect class="sheen" width="180" height="512" fill="url(#glow)"/></g>
</svg>
`;

writeFileSync("docs/readme/logo.svg", svg);
console.log(`docs/readme/logo.svg written (${Buffer.byteLength(svg)} bytes)`);
