/**
 * Original background art for the landing hero: a media-empire city at night, as one SVG string.
 * Served as a static, long-cached file from /bg/city.svg (app/bg/city.svg/route.ts), so it never
 * bloats the page HTML. Seeded, so it is identical on every build.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const W = 1600;
const H = 900;
type Building = { x: number; w: number; h: number };

function skyline(seed: number, minH: number, maxH: number, minW: number, maxW: number): Building[] {
  const r = rng(seed);
  const out: Building[] = [];
  let x = -20;
  while (x < W + 20) {
    const w = Math.round(minW + r() * (maxW - minW));
    const h = Math.round(minH + r() ** 1.6 * (maxH - minH));
    out.push({ x, w, h });
    x += w + Math.round(r() * 6);
  }
  return out;
}

function windows(bs: Building[], seed: number, density: number) {
  const r = rng(seed);
  const warm: string[] = [];
  const cool: string[] = [];
  for (const b of bs) {
    for (let y = H - b.h + 14; y < H - 18; y += 13) {
      for (let x = b.x + 6; x < b.x + b.w - 8; x += 9) {
        if (r() > density) continue;
        (r() < 0.78 ? warm : cool).push(`M${x} ${y}h4v6h-4z`);
      }
    }
  }
  return { warm, cool };
}

const outline = (bs: Building[]) => bs.map((b) => `M${b.x} ${H}V${H - b.h}h${b.w}V${H}z`).join("");

export function citySvg(): string {
  const far = skyline(7, 160, 420, 40, 110);
  const near = skyline(42, 120, 520, 60, 150);
  const fw = windows(far, 11, 0.08);
  const nw = windows(near, 99, 0.17);
  // landmark glass tower with a broadcast mast, just right of the headline
  const T = { x: 690, w: 120, h: 720 };
  const bands = Array.from({ length: 54 }, (_, i) => `<rect x="${T.x + 8}" y="${H - T.h + 18 + i * 13}" width="${T.w - 16}" height="1.2" fill="#ffd28a" opacity="${i % 7 === 3 ? 0.6 : 0.12}"/>`).join("");
  const mx = T.x + T.w / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<style>
@keyframes d{from{transform:translateX(0)}to{transform:translateX(-40px)}}
@keyframes b{0%,46%,100%{opacity:.15}50%,58%{opacity:1}}
@keyframes f{0%,100%{opacity:0}30%,60%{opacity:.6}}
.d{animation:d 60s ease-in-out infinite alternate}.b{animation:b 2.4s linear infinite}.f{animation:f 7s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.d,.b,.f{animation:none}}
</style>
<defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07080b"/><stop offset=".5" stop-color="#0f0e15"/><stop offset=".82" stop-color="#26180d"/><stop offset="1" stop-color="#3a220c"/></linearGradient>
<radialGradient id="g" cx=".47" cy="1" r=".75"><stop offset="0" stop-color="#ffb347" stop-opacity=".28"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c2533"/><stop offset=".42" stop-color="#3a4b64"/><stop offset=".55" stop-color="#161e2a"/><stop offset="1" stop-color="#0c1018"/></linearGradient>
<radialGradient id="bg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff4524" stop-opacity=".9"/><stop offset="1" stop-color="#ff4524" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#s)"/>
<rect width="${W}" height="${H}" fill="url(#g)"/>
<g class="d"><path d="${outline(far)}" fill="#13141c"/><path d="${fw.warm.join("")}" fill="#ffcf7a" opacity=".3"/><path d="${fw.cool.join("")}" fill="#9fd3ff" opacity=".22"/></g>
<rect x="${T.x}" y="${H - T.h}" width="${T.w}" height="${T.h}" fill="url(#t)"/>${bands}
<rect x="${mx - 2}" y="${H - T.h - 150}" width="4" height="150" fill="#202734"/>
<rect x="${mx - 14}" y="${H - T.h - 60}" width="28" height="3" fill="#202734"/>
<rect x="${mx - 9}" y="${H - T.h - 100}" width="18" height="3" fill="#202734"/>
<g class="b"><circle cx="${mx}" cy="${H - T.h - 154}" r="16" fill="url(#bg)"/><circle cx="${mx}" cy="${H - T.h - 154}" r="4.5" fill="#ff5a3c"/></g>
<path d="${outline(near)}" fill="#08090c"/>
<path d="${nw.warm.join("")}" fill="#ffcf7a" opacity=".7"/>
<path d="${nw.cool.join("")}" fill="#a8d8ff" opacity=".45"/>
<path class="f" d="${nw.warm.slice(0, 40).join("")}" fill="#fff1cf"/>
</svg>`;
}
