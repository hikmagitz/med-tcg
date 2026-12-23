// Every card picture is drawn by code: one scene per topic, varied by the card's own seed.
import type { Card, SubjectId } from "./types";

export const SUBJECT_COLOR: Record<SubjectId, string> = {
  anat: "#b5443a", hist: "#c2548c", bioc: "#b97a12", gene: "#7a55b3",
  phys: "#1f78b0", micr: "#5b8a2c", neur: "#44509e", clin: "#0f8a7e",
};
/** Darker versions that carry white text. */
export const SUBJECT_DARK: Record<SubjectId, string> = {
  anat: "#a23a31", hist: "#a63b73", bioc: "#8a590a", gene: "#69469f",
  phys: "#19679a", micr: "#45701e", neur: "#3a458c", clin: "#0a6d64",
};
const SECOND: Record<SubjectId, string> = {
  anat: "#e3a84a", hist: "#6a58b0", bioc: "#2f8f83", gene: "#e07a5f",
  phys: "#d2483f", micr: "#8f4fa8", neur: "#e0913a", clin: "#d9553f",
};
const INK = "#1f2d33";

interface Kit {
  a: string; b: string;
  r: (lo: number, hi: number) => number;
  i: (lo: number, hi: number) => number;
}
const f = (n: number) => Math.round(n * 10) / 10;
const circle = (x: number, y: number, r: number, fill: string, more = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${more}/>`;
const oval = (x: number, y: number, rx: number, ry: number, rot: number, fill: string, more = "") =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" fill="${fill}" ${more}/>`;
const path = (d: string, fill = "none", stroke = INK, w = 2, more = "") => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${f(w)}" ${more}/>`;
const rod = (x: number, y: number, len: number, w: number, rot: number, fill: string) =>
  `<rect x="${f(x - len / 2)}" y="${f(y - w / 2)}" width="${f(len)}" height="${f(w)}" rx="${f(w / 2)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" fill="${fill}" stroke="${INK}" stroke-width="1.6"/>`;
const ink = `stroke="${INK}" stroke-width="1.8"`;
const many = (n: number, fn: (k: number) => string) => Array.from({ length: n }, (_, k) => fn(k)).join("");
const polar = (x: number, y: number, r: number, deg: number): [number, number] => [x + r * Math.cos((deg * Math.PI) / 180), y + r * Math.sin((deg * Math.PI) / 180)];
const wave = (y: number, amp: number, len: number, shift: number, x0 = -10, x1 = 210) => {
  let d = "";
  for (let x = x0; x <= x1; x += 5) d += `${x === x0 ? "M" : "L"}${x} ${f(y + amp * Math.sin((x + shift) / len))}`;
  return d;
};
const blob = (k: Kit, x: number, y: number, r: number, wobble: number, n = 9) => {
  const p = Array.from({ length: n }, (_, j) => polar(x, y, r * (1 + k.r(-wobble, wobble)), (360 / n) * j));
  const mid = (a: [number, number], b: [number, number]) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  return `M${mid(p[n - 1], p[0])}` + p.map((q, j) => `Q${f(q[0])} ${f(q[1])} ${mid(q, p[(j + 1) % n])}`).join("") + "Z";
};

type Scene = (k: Kit) => string;

const heartShape = (x: number, y: number, s: number, rot: number, inner: string) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s * 10) / 10})">${inner}</g>`;

const SCENES: Record<string, Scene> = {
  bone: (k) => {
    const len = k.r(62, 100), w = k.r(9, 15), e = w * k.r(0.95, 1.3), rot = k.r(-50, 50);
    const h = len / 2;
    return `<g transform="translate(100 65) rotate(${f(rot)})">` +
      path(`M${-h} ${-w / 2}C${-h / 2} ${-w / 3} ${h / 2} ${-w / 3} ${h} ${-w / 2}A${e / 1.5} ${e / 1.5} 0 1 1 ${h + e * 0.9} 0A${e / 1.5} ${e / 1.5} 0 1 1 ${h} ${w / 2}C${h / 2} ${w / 3} ${-h / 2} ${w / 3} ${-h} ${w / 2}A${e / 1.5} ${e / 1.5} 0 1 1 ${-h - e * 0.9} 0A${e / 1.5} ${e / 1.5} 0 1 1 ${-h} ${-w / 2}Z`, "#f7edd6", INK, 2.2) +
      many(k.i(5, 9), () => { const x = k.r(-h * 0.8, h * 0.6); return path(`M${f(x)} ${f(k.r(0, w / 3.4))}h${f(k.r(6, 20))}`, "none", k.a, 1.2); }) + "</g>" +
      path(`M${f(k.r(12, 40))} ${f(k.r(98, 116))}h${f(k.r(20, 50))}m-4 -3v6`, "none", INK, 1);
  },
  joint: (k) => {
    const r = k.r(20, 29), x = k.r(84, 116), rot = k.r(-35, 35);
    return `<g transform="rotate(${f(rot)} 100 65)">` +
      path(`M${x - r * 1.5} -20V28Q${x - r * 1.5} 48 ${x} 48T${x + r * 1.5} 28V-20Z`, "#f7edd6", INK, 2.2) +
      path(`M${x - r * 1.3} 42Q${x} 64 ${x + r * 1.3} 42`, "none", k.b, 5) +
      path(`M${x - 11} 160V${66 + r}A${r} ${r} 0 1 1 ${x + 11} ${66 + r}V160Z`, "#f2e2c0", INK, 2.2) +
      path(`M${x - r * 0.9} 58A${r} ${r} 0 0 1 ${x + r * 0.9} 58`, "none", k.a, 5) +
      many(k.i(2, 4), (j) => path(`M${x + r * 1.5 + j * 5} 16Q${x + r * 1.5 + 14 + j * 6} 60 ${x + 13} ${104 + j * 6}`, "none", k.a, 2.4)) + "</g>";
  },
  muscle: (k) => {
    const bulge = k.r(20, 34), n = k.i(6, 10), rot = k.r(-42, 42);
    return `<g transform="rotate(${f(rot)} 100 65)">` +
      path(`M8 65Q40 60 62 ${65 - bulge}Q100 ${50 - bulge} 138 ${65 - bulge}Q160 60 194 65Q160 70 138 ${65 + bulge}Q100 ${80 + bulge} 62 ${65 + bulge}Q40 70 8 65Z`, k.a, INK, 2.2) +
      many(n, (j) => { const t = (j + 0.5) / n * 2 - 1; return path(`M46 ${f(65 + t * 8)}Q100 ${f(65 + t * bulge * 1.45)} 154 ${f(65 + t * 8)}`, "none", "#fff4e2", 1.4, `opacity=".65"`); }) +
      path("M-4 65H30M170 65H204", "none", "#f7edd6", 9) + path("M-4 60H34M-4 70H34M166 60H204M166 70H204", "none", INK, 1.6) + "</g>";
  },
  nerve: (k) => {
    const y = k.r(44, 84), n = k.i(3, 6);
    const branch = many(n, (j) => {
      const x = 46 + j * (130 / n), up = j % 2 ? 1 : -1, l = k.r(30, 58);
      return path(`M${f(x)} ${f(y)}q${f(k.r(12, 26))} ${f(up * l * 0.4)} ${f(k.r(24, 44))} ${f(up * l)}m-9 ${f(-up * l * 0.35)}q9 ${f(up * 2)} 17 ${f(up * 13)}`, "none", k.b, 3.2, `stroke-linecap="round"`);
    });
    return branch + path(`M-6 ${f(y + k.r(-14, 14))}Q50 ${f(y - 12)} 100 ${f(y)}T206 ${f(y + k.r(-12, 12))}`, "none", INK, 13) +
      path(`M-6 ${f(y)}Q50 ${f(y - 12)} 100 ${f(y)}T206 ${f(y)}`, "none", k.b, 9.4) + path(`M-6 ${f(y - 1)}Q50 ${f(y - 13)} 100 ${f(y - 1)}T206 ${f(y - 1)}`, "none", "#fff4e2", 1.8, `stroke-dasharray="${f(k.r(8, 18))} 5"`);
  },
  vessel: (k) => {
    const t = k.r(15, 23), s = k.r(24, 40), side = k.i(0, 1) ? 1 : -1, x = k.r(76, 124);
    const main = `M-10 ${65 + s * side}C50 ${65 + s * side} 60 ${65 - s * side * 0.4} ${x} 65S160 ${65 - s * side} 210 ${65 - s * side * 0.8}`;
    const twig = `M${x} 65q${f(k.r(14, 26))} ${26 * side} ${f(k.r(26, 48))} ${80 * side}`;
    return path(twig, "none", INK, t * 0.7 + 4) + path(main, "none", INK, t + 4) + path(twig, "none", k.a, t * 0.7) + path(main, "none", k.a, t) +
      path(main, "none", "#fff", t * 0.22, `opacity=".4" transform="translate(0 ${f(-t * 0.25)})"`) +
      many(k.i(5, 9), (j) => oval(14 + j * 22, 65 + side * s * (0.9 - j * 0.22) * (j < 4 ? 1 : 0.5), 5, 3.2, k.r(0, 180), "#f9d9d0", `opacity=".85"`));
  },
  organ: (k) => {
    const r = k.r(33, 43), x = k.r(88, 112), y = 65;
    return path(blob(k, x, y, r + 6, 0.17, k.i(7, 10)), k.a, INK, 2.4) +
      path(`M${f(x - r * 0.6)} ${f(y - r * 0.5)}q${f(r * 0.4)} ${f(-r * 0.3)} ${f(r * 0.9)} ${f(-r * 0.1)}`, "none", "#fff", 5, `opacity=".35" stroke-linecap="round"`) +
      many(k.i(3, 5), (j) => path(`M${f(x)} ${f(y + 8)}q${f(k.r(-34, 34))} ${f(-9 + j * 5)} ${f(k.r(-26, 26))} ${f(k.r(-24, 26))}`, "none", "#fff4e2", 1.8, `opacity=".7"`)) +
      path(`M${f(x + r * 0.3)} ${f(y + r * 0.7)}q${f(k.r(8, 22))} 14 ${f(k.r(16, 40))} 60`, "none", INK, 13) + path(`M${f(x + r * 0.3)} ${f(y + r * 0.7)}q${f(k.r(8, 22))} 14 ${f(k.r(16, 40))} 60`, "none", k.b, 9);
  },
  vertebra: (k) => {
    const n = k.i(3, 4), w = k.r(48, 64), rot = k.r(-12, 12), h = 112 / n;
    return `<g transform="rotate(${f(rot)} 100 65)">` + many(n, (j) => { const y = 8 + j * h, x = 78 + Math.sin(j + k.r(0, 0.4)) * 6; return rod(x + w / 2, y + h - 6, w - 4, 8, 0, k.b) + path(`M${f(x)} ${f(y)}Q${f(x + w / 2)} ${f(y + 5)} ${f(x + w)} ${f(y)}Q${f(x + w - 5)} ${f(y + h / 2 - 5)} ${f(x + w)} ${f(y + h - 11)}Q${f(x + w / 2)} ${f(y + h - 16)} ${f(x)} ${f(y + h - 11)}Q${f(x + 5)} ${f(y + h / 2 - 5)} ${f(x)} ${f(y)}Z`, "#f7edd6", INK, 2.2) + path(`M${f(x)} ${f(y + 4)}L${f(x - 18)} ${f(y + 2)}L${f(x - k.r(44, 58))} ${f(y + h - 6)}L${f(x - 16)} ${f(y + h - 14)}L${f(x + 2)} ${f(y + h - 15)}Z`, "#f2e2c0", INK, 2.2); }) + "</g>";
  },
  skull: (k) => {
    const x = k.r(84, 112), s = k.r(0.92, 1.08);
    return `<g transform="translate(${f(x)} 62) scale(${f(s * 100) / 100})">` + path("M-46 -4C-48 -42 -18 -56 8 -54C42 -52 56 -26 50 0L46 18L34 22V34H4L-6 24C-20 26 -42 20 -46 -4Z", "#f7edd6", INK, 2.4) + path("M34 40H8L-4 26L-12 30L-2 52Q14 62 34 54Z", k.a, INK, 2.2) + oval(28, 0, 10, 9, 0, INK) + path("M46 8l-6 10h9z", INK) + many(6, (j) => path(`M${8 + j * 5} 34v6`, "none", INK, 1.6)) + path(`M-12 -52q${f(k.r(4, 10))} 20 -2 34t8 26`, "none", k.b, 1.6, `stroke-dasharray="3 2"`) + "</g>";
  },
  pebbles: (k) => {
    const hit = k.i(0, 7);
    return many(8, (j) => { const x = 46 + (j % 4) * 36 + k.r(-4, 4), y = 46 + Math.floor(j / 4) * 40 + k.r(-5, 5); return path(blob(k, x, y, k.r(16, 20), 0.2, 7), j === hit ? k.a : "#f7edd6", INK, 2.2); }) + many(5, (j) => rod(24 + j * 38, 130, 46, 16, 90, "#f2e2c0")) + path("M30 2v18M70 -4v22M120 -4v22", "none", INK, 1.4);
  },
  flatbone: (k) => {
    const rot = k.r(-24, 24);
    return `<g transform="translate(${f(k.r(92, 108))} 65) rotate(${f(rot)})">` + path(`M-40 -46Q0 ${f(k.r(-62, -48))} 38 -40Q48 -30 34 -22Q16 10 ${f(k.r(-6, 8))} 56Q-20 40 -40 -46Z`, "#f7edd6", INK, 2.4) + path("M-38 -28Q0 -30 50 -46", "none", INK, 8) + path("M-38 -28Q0 -30 50 -46", "none", k.a, 4.6) + many(k.i(3, 6), () => path(`M${f(k.r(-22, 2))} ${f(k.r(-14, 24))}q8 3 ${f(k.r(8, 18))} ${f(k.r(-4, 4))}`, "none", k.b, 1.6)) + "</g>";
  },
  matrix: (k) => {
    const cx = k.r(70, 130), cy = k.r(50, 80), n = k.i(4, 6), gap = k.r(12, 16);
    return `<rect width="200" height="130" fill="${k.a}" opacity=".16"/>` + many(n, (j) => circle(cx, cy, 14 + (n - 1 - j) * gap, "none", `stroke="${k.a}" stroke-width="${f(k.r(2, 5))}" opacity=".6"`)) + circle(cx, cy, 9, k.b, ink) +
      many(n, (j) => many(4 + j * 2, (q) => { const d = (360 / (4 + j * 2)) * q + k.r(-9, 9), [x, y] = polar(cx, cy, 20 + j * gap, d); return oval(x, y, 6.4, 3.4, d + 90, "#fff4e2", `stroke="${INK}" stroke-width="1.4"`) + circle(x, y, 1.7, INK); }));
  },
  stomach: (k) => {
    const x = k.r(-8, 8), n = k.i(4, 6);
    return `<g transform="translate(${f(x)} 0) rotate(${f(k.r(-8, 8))} 100 65)">` + path("M84 -10Q88 26 82 36C70 48 74 72 58 78Q44 82 26 74V94Q46 106 74 102C120 110 156 74 148 40C142 8 112 8 102 28L102 -10Z", k.a, INK, 2.5) + many(n, (j) => path(`M${f(84 + j * 5)} ${f(50 + j * 3)}q${f(k.r(10, 20))} ${f(k.r(4, 12))} ${f(k.r(4, 12))} ${f(k.r(22, 34))}`, "none", "#fff4e2", 2.2, `opacity=".8" stroke-linecap="round"`)) + path("M126 24q14 8 12 26", "none", "#fff", 5, `opacity=".4" stroke-linecap="round"`) + many(k.i(3, 6), () => circle(k.r(86, 126), k.r(76, 92), k.r(2, 4), k.b, ink)) + "</g>";
  },
  gut: (k) => {
    const rows = 4, a = k.r(56, 66), x = k.r(94, 106), w = k.r(13, 17);
    let d = `M${f(x - a)} 14`;
    for (let j = 0; j < rows; j++) { const s = j % 2 ? -1 : 1; d += `H${f(x + s * a)}` + (j < rows - 1 ? `a14 14 0 0 ${s > 0 ? 1 : 0} 0 28` : ""); if (j === rows - 1) d += `q${s * 14} 6 ${s * 12} 40`; }
    return path(d, "none", INK, w + 5, `stroke-linecap="round"`) + path(d, "none", k.a, w, `stroke-linecap="round"`) + path(d, "none", "#fff4e2", w, `stroke-dasharray="1.8 ${f(k.r(8, 15))}" opacity=".6"`) + path(d, "none", k.b, 2);
  },
  liver: (k) => {
    const s = k.r(0.95, 1.1);
    return `<g transform="translate(100 62) scale(${f(s * 100) / 100}) rotate(${f(k.r(-7, 7))})">` + path("M-72 -10C-74 -44 -30 -46 6 -40C40 -36 68 -34 76 -18C62 -4 34 4 16 16C-10 40 -44 54 -62 36C-72 26 -72 8 -72 -10Z", k.a, INK, 2.5) + path(`M${f(k.r(4, 14))} -40Q8 -12 14 17`, "none", INK, 2) + path("M-28 34C-38 44 -34 62 -22 60C-10 58 -12 44 -14 32Z", "#6f9a3c", INK, 2.2) + path("M-14 34Q10 34 14 72", "none", "#6f9a3c", 5) + path("M-58 -16Q-52 -34 -26 -33", "none", "#fff", 5, `opacity=".4" stroke-linecap="round"`) + many(k.i(4, 7), () => circle(k.r(-54, 0), k.r(-22, 20), k.r(2, 4), k.b, `opacity=".6"`)) + "</g>";
  },
  uterus: (k) => {
    const w = k.r(26, 32), o = k.r(9, 13);
    const tube = (m: number) => path(`M${m * 18} -34C${m * 44} -52 ${m * 62} -38 ${m * 64} -14m0 0l${m * -7} 9m${m * 7} -9l${m * 1} 11m${m * -1} -11l${m * 8} 8`, "none", INK, 7.4) + path(`M${m * 18} -34C${m * 44} -52 ${m * 62} -38 ${m * 64} -14`, "none", k.a, 4) + oval(m * 48, 6, o + 3, o, m * 20, k.b, ink) + circle(m * 48 + k.r(-4, 4), 5, 3.4, "#fff4e2", ink);
    return `<g transform="translate(${f(k.r(94, 106))} 62) rotate(${f(k.r(-6, 6))})">` + tube(1) + tube(-1) + path(`M${f(-w)} -36Q0 -50 ${f(w)} -36C${f(w)} -8 13 10 12 34V60H-12V34C-13 10 ${f(-w)} -8 ${f(-w)} -36Z`, k.a, INK, 2.5) + path("M-13 -26Q0 -32 13 -26Q4 0 1 54H-1Q-4 0 -13 -26Z", "#fff4e2", INK, 1.6) + "</g>";
  },
  epithelium: (k) => {
    const h = k.r(24, 56), w = k.r(17, 30), hair = k.i(0, 1), y = 104;
    let s = `<rect x="-5" y="${y}" width="210" height="40" fill="${k.b}" opacity=".28"/>` + path(`M-5 ${y}H205`, "none", k.b, 4);
    for (let x = -8; x < 206; x += w) {
      s += path(`M${f(x)} ${y}V${f(y - h)}q${f(w / 2)} ${f(k.r(-7, -1))} ${f(w)} 0V${y}Z`, k.a, INK, 1.6, `fill-opacity="${f(k.r(0.45, 0.75) * 10) / 10}"`);
      s += oval(x + w / 2, y - h * k.r(0.25, 0.6), w * 0.27, Math.min(h * 0.24, w * 0.42), 0, "#4a2c5e");
      if (hair) for (let q = 3; q < w; q += 4.5) s += path(`M${f(x + q)} ${f(y - h - 2)}q${f(k.r(-2, 3))} -5 1 -10`, "none", INK, 1);
    }
    return s;
  },
  gland: (k) => {
    const n = k.i(7, 10), x = k.r(80, 120), y = 52, r = k.r(25, 31);
    const duct = `M${f(x)} ${f(y)}Q${f(x + k.r(-8, 8))} 100 ${f(x + k.r(-20, 20))} 140`;
    return path(duct, "none", INK, 17) + path(duct, "none", k.b, 12) +
      many(n, (j) => { const [px, py] = polar(x, y, r, (360 / n) * j + 12); return circle(px, py, k.r(12, 15), k.a, ink) + circle(...polar(x, y, r + 5, (360 / n) * j + 12), 4, "#4a2c5e"); }) +
      circle(x, y, r * 0.5, "#fff4e2", ink) + many(k.i(3, 6), () => circle(x + k.r(-8, 8), y + k.r(-8, 8), k.r(1.5, 3), k.b));
  },
  fiber: (k) => many(k.i(6, 9), (j) => {
    const y = 8 + j * 15, a = k.r(5, 15), l = k.r(16, 30), s = k.r(0, 90), w = k.r(5, 11), c = j % 3 === 1 ? k.b : k.a;
    return path(wave(y, a, l, s), "none", INK, w + 2.6) + path(wave(y, a, l, s), "none", c, w) + path(wave(y, a, l, s), "none", "#fff4e2", w * 0.8, `stroke-dasharray="1.4 5" opacity=".7"`);
  }),
  blood: (k) => many(k.i(8, 13), (j) => {
    const x = (j % 5) * 44 + k.r(0, 22), y = Math.floor(j / 5) * 46 + k.r(10, 32), r = k.r(12, 18), q = k.r(0.55, 1);
    return oval(x, y, r, r * q, k.r(0, 180), k.b === "#6a58b0" ? "#cf4a45" : k.a, ink) + oval(x, y, r * 0.45, r * q * 0.42, 0, "#fff", `opacity=".35"`);
  }) + circle(k.r(60, 140), k.r(48, 82), k.r(19, 25), "#efe4f4", ink) + "",
  clot: (k) => many(k.i(16, 24), () => path(`M${f(k.r(-10, 200))} ${f(k.r(-10, 140))}L${f(k.r(-10, 210))} ${f(k.r(-10, 140))}`, "none", k.a, k.r(1, 3.6), `opacity=".7"`)) +
    many(k.i(5, 8), () => oval(k.r(24, 176), k.r(22, 108), k.r(12, 17), k.r(8, 13), k.r(0, 180), "#cf4a45", ink)) + many(k.i(6, 10), () => path(blob(k, k.r(20, 180), k.r(15, 115), k.r(4, 7), 0.4, 6), k.b, INK, 1.2)),
  neuron: (k) => {
    const x = k.r(52, 76), y = k.r(50, 80), n = k.i(5, 8), beads = k.i(3, 5);
    const arms = many(n, (j) => { const d = 60 + (240 / n) * j, [ex, ey] = polar(x, y, k.r(38, 60), d), [mx, my] = polar(x, y, 26, d + k.r(-20, 20)), [tx, ty] = polar(ex, ey, 14, d + 35); return path(`M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}M${f(mx)} ${f(my)}L${f(tx)} ${f(ty)}`, "none", k.a, 4.4, `stroke-linecap="round"`); });
    const end = k.r(40, 95);
    return arms + path(`M${f(x)} ${f(y)}Q120 ${f(y)} 206 ${f(end)}`, "none", INK, 3.4) +
      many(beads, (j) => { const t = 0.32 + j * (0.62 / beads), px = (1 - t) ** 2 * x + 2 * t * (1 - t) * 120 + t * t * 206, py = (1 - t) ** 2 * y + 2 * t * (1 - t) * y + t * t * end; return rod(px, py, 70 / beads + 7, 11, (end - y) * 0.45 * t, k.b); }) +
      path(blob(k, x, y, 18, 0.22, 7), k.a, INK, 2) + circle(x, y, 7, "#fff4e2", ink) + circle(x + 1, y, 2.6, INK);
  },
  slide: (k) => {
    const rot = k.r(-14, 14);
    return `<g transform="rotate(${f(rot)} 100 65)"><rect x="18" y="34" width="164" height="62" rx="3" fill="#eef6f5" ${ink}/><rect x="18" y="34" width="34" height="62" rx="3" fill="${k.b}" opacity=".55"/>` + path("M25 50h18M25 58h13M25 66h16", "none", INK, 1.4) +
      `<rect x="78" y="39" width="66" height="52" fill="#fff" fill-opacity=".8" stroke="${INK}" stroke-width="1"/>` + path(blob(k, 111, 65, k.r(17, 22), 0.25), k.a, INK, 1.4, `fill-opacity=".7"`) + many(k.i(7, 14), () => circle(111 + k.r(-13, 13), 65 + k.r(-12, 12), k.r(1.6, 3), "#4a2c5e")) + "</g>";
  },
  molecule: (k) => {
    const n = k.i(5, 8), pts: [number, number][] = []; let x = k.r(30, 46), y = 65, up = k.i(0, 1) ? 1 : -1;
    for (let j = 0; j < n; j++) { pts.push([x, y]); x += 140 / n; y = 65 + up * k.r(12, 26); up = -up; }
    let s = "";
    for (let j = 1; j < n; j++) s += path(`M${f(pts[j - 1][0])} ${f(pts[j - 1][1])}L${f(pts[j][0])} ${f(pts[j][1])}`, "none", INK, 5) + (k.i(0, 2) === 0 ? path(`M${f(pts[j - 1][0])} ${f(pts[j - 1][1] + 7)}L${f(pts[j][0])} ${f(pts[j][1] + 7)}`, "none", INK, 2) : "");
    return s + pts.map(([px, py], j) => { const d = k.r(-120, -60) + (py > 65 ? 180 : 0), [ox, oy] = polar(px, py, 27, d); return path(`M${f(px)} ${f(py)}L${f(ox)} ${f(oy)}`, "none", INK, 3) + circle(ox, oy, k.r(5, 8), j % 2 ? "#f7f3ea" : k.b, ink) + circle(px, py, k.r(10, 14), j % 3 === 1 ? "#3b4a51" : k.a, ink); }).join("");
  },
  protein: (k) => {
    const amp = k.r(18, 28), len = k.r(9, 13), y = k.r(56, 74);
    let back = "", front = "";
    for (let x = 14; x < 186; x += 3) {
      const p = Math.sin(x / len), q = Math.sin((x + 3) / len), seg = path(`M${x} ${f(y + amp * p)}L${x + 3.4} ${f(y + amp * q)}`, "none", Math.cos(x / len) > 0 ? k.a : k.b, 12);
      const line = path(`M${x} ${f(y + amp * p)}L${x + 3.4} ${f(y + amp * q)}`, "none", INK, 15.5);
      if (Math.cos(x / len) > 0) front += line; else back += line + seg;
      if (Math.cos(x / len) > 0) front += seg;
    }
    return back + front + path(`M-6 ${f(y + k.r(-30, 30))}Q6 ${f(y)} 15 ${f(y + amp * Math.sin(14 / len))}M186 ${f(y + amp * Math.sin(186 / len))}Q196 ${f(y)} 208 ${f(y + k.r(-30, 30))}`, "none", INK, 4);
  },
  enzyme: (k) => {
    const x = k.r(78, 96), r = k.r(35, 43), gap = k.r(24, 36), rot = k.r(-30, 30);
    const [ax, ay] = polar(x, 65, r, gap), [bx, by] = polar(x, 65, r, -gap);
    return `<g transform="rotate(${f(rot)} ${f(x)} 65)">` + path(`M${f(x + 6)} 65L${f(ax)} ${f(ay)}A${f(r)} ${f(r)} 0 1 1 ${f(bx)} ${f(by)}Z`, k.a, INK, 2.4) + circle(x - 8, 65 - r * 0.5, 5, "#fff4e2", ink) +
      many(k.i(6, 11), () => { const [px, py] = polar(x - 8, 68, k.r(6, r * 0.62), k.r(80, 290)); return circle(px, py, k.r(2, 5), "#fff", `opacity=".28"`); }) +
      path(`M${f(x + r * 0.75)} 65l20 -11v22z`, k.b, INK, 2) + path(`M${f(x + r + 28)} 54v22l24 -11z`, k.b, INK, 2) + "</g>";
  },
  vitamin: (k) => {
    const x = k.r(84, 116), r = k.r(26, 34), n = k.i(8, 14);
    return many(n, (j) => { const [ax, ay] = polar(x, 65, r + 8, (360 / n) * j), [bx, by] = polar(x, 65, r + k.r(17, 28), (360 / n) * j); return path(`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`, "none", k.a, 4.4, `stroke-linecap="round"`); }) +
      circle(x, 65, r, "#f6c65b", ink) + path(Array.from({ length: 6 }, (_, j) => { const [px, py] = polar(x, 65, r * 0.56, 60 * j + k.i(0, 1) * 30); return `${j ? "L" : "M"}${f(px)} ${f(py)}`; }).join("") + "Z", "#fff4e2", INK, 2.2) + circle(x, 65, r * 0.25, k.b, ink);
  },
  cycle: (k) => {
    const n = k.i(4, 8), r = k.r(38, 45), t0 = k.r(0, 360);
    return circle(100, 65, r, "none", `stroke="${INK}" stroke-width="7"`) + circle(100, 65, r, "none", `stroke="${k.a}" stroke-width="3.6" stroke-dasharray="${f(k.r(12, 26))} 5"`) +
      many(n, (j) => { const d = t0 + (360 / n) * j, [x, y] = polar(100, 65, r, d), [ox, oy] = polar(100, 65, r + 27, d + 9); return (j % 2 ? path(`M${f(x)} ${f(y)}Q${f((x + ox) / 2 + 5)} ${f((y + oy) / 2)} ${f(ox)} ${f(oy)}`, "none", INK, 2) + circle(ox, oy, 4.6, "#f6c65b", ink) : "") + circle(x, y, k.r(7, 11), j % 3 === 0 ? k.b : "#fff4e2", ink); }) +
      path("M90 60a13 13 0 1 1 -1 11m0 0l-4 -7m4 7l7 -4", "none", INK, 2.6);
  },
  mitochondrion: (k) => {
    const rot = k.r(-32, 32), n = k.i(5, 8), w = 78, h = k.r(35, 42);
    return `<g transform="translate(100 65) rotate(${f(rot)})">` + oval(0, 0, w, h, 0, k.a, ink) + oval(0, 0, w - 7, h - 7, 0, "#fff4e2", ink) +
      many(n, (j) => { const x = -w * 0.72 + (j + 0.5) * ((w * 1.44) / n), lim = (h - 8) * Math.sqrt(Math.max(0.05, 1 - (x / (w - 7)) ** 2)), s = j % 2 ? 1 : -1; return path(`M${f(x)} ${f(s * lim)}V${f(-s * lim * k.r(0.25, 0.65))}`, "none", INK, 9.5, `stroke-linecap="round"`) + path(`M${f(x)} ${f(s * (lim + 2))}V${f(-s * lim * 0.3)}`, "none", k.a, 6, `stroke-linecap="round"`); }) + "</g>" + many(4, () => circle(k.r(8, 192), k.i(0, 1) ? k.r(6, 14) : k.r(116, 124), 3.4, "#f6c65b", ink));
  },
  lipid: (k) => {
    const x = k.r(84, 116), r = k.r(24, 32), n = k.i(16, 24);
    return circle(x, 65, r + 14, "#fbe7b8", ink) + many(n, (j) => { const [hx, hy] = polar(x, 65, r + 14, (360 / n) * j), [tx, ty] = polar(x, 65, r - 3, (360 / n) * j + 4); return path(`M${f(hx)} ${f(hy)}L${f(tx)} ${f(ty)}`, "none", INK, 1.5) + circle(hx, hy, 5, k.a, ink); }) +
      many(k.i(6, 11), () => circle(x + k.r(-14, 14), 65 + k.r(-14, 14), k.r(4, 8), "#f6c65b", `stroke="${INK}" stroke-width="1"`)) + many(4, () => circle(k.r(8, 192), k.i(0, 1) ? k.r(6, 16) : k.r(114, 124), k.r(3, 7), "#f6c65b", ink));
  },
  hormone: (k) => {
    const y = 88, n = k.i(8, 14), x = k.r(76, 124);
    return `<rect x="-5" y="${y}" width="210" height="50" fill="${k.b}" opacity=".3"/>` + path(`M-5 ${y}H${f(x - 20)}V${y - 14}q0 -6 7 -6v14q13 14 26 0v-14q7 0 7 6v14H205`, k.b, INK, 2.4) +
      path(`M${f(x)} ${y - 48}l13 9v15l-13 9l-13 -9v-15z`, k.a, INK, 2.2) + many(n, () => { const px = k.r(6, 194), py = k.r(8, 58), s = k.r(4, 7); return Math.abs(px - x) < 24 && py > 30 ? "" : path(`M${f(px)} ${f(py - s)}l${f(s)} ${f(s * 0.6)}v${f(s)}l${f(-s)} ${f(s * 0.6)}l${f(-s)} ${f(-s * 0.6)}v${f(-s)}z`, k.a, INK, 1.2, `opacity=".8"`); }) +
      path(`M${f(x)} 112v12m-6 -6l6 7l6 -7`, "none", INK, 2);
  },
  cell: (k) => {
    const x = k.r(88, 112), r = k.r(50, 56), nx = x + k.r(-16, 16), ny = 65 + k.r(-11, 11);
    return path(blob(k, x, 65, r + 5, 0.08, 10), k.a, INK, 2.4, `fill-opacity=".45"`) +
      many(k.i(3, 5), (j) => path(`M${f(nx - 24 - j * 3)} ${f(ny + 14 + j * 6)}q${f(24 + j * 3)} 14 ${f(48 + j * 6)} 0`, "none", INK, 1.6)) +
      many(k.i(3, 5), () => { const [px, py] = polar(x, 65, k.r(34, 44), k.r(0, 360)); return oval(px, py, 9, 5, k.r(0, 180), k.b, ink); }) + many(k.i(8, 16), () => { const [px, py] = polar(x, 65, k.r(24, 48), k.r(0, 360)); return circle(px, py, k.r(1, 2.6), INK); }) +
      circle(nx, ny, k.r(15, 20), "#fff4e2", ink) + circle(nx + k.r(-5, 5), ny + k.r(-5, 5), k.r(4, 7), k.a, ink);
  },
  membrane: (k) => {
    const amp = k.r(3, 10), l = k.r(26, 44), s = k.r(0, 200), p = k.r(74, 126);
    let out = "";
    for (let x = 2; x < 202; x += 11) {
      if (Math.abs(x - p) < 18) continue;
      const y = 65 + amp * Math.sin((x + s) / l);
      out += path(`M${x - 2} ${f(y - 16)}v14M${x + 2} ${f(y - 16)}v14M${x - 2} ${f(y + 16)}v-14M${x + 2} ${f(y + 16)}v-14`, "none", INK, 1.4) + circle(x, y - 19, 5.4, k.a, ink) + circle(x, y + 19, 5.4, k.a, ink);
    }
    const py = 65 + amp * Math.sin((p + s) / l);
    return out + `<rect x="${f(p - 17)}" y="${f(py - 32)}" width="13" height="64" rx="6.5" fill="${k.b}" ${ink}/><rect x="${f(p + 4)}" y="${f(py - 32)}" width="13" height="64" rx="6.5" fill="${k.b}" ${ink}/>` + many(k.i(6, 10), (j) => circle(j < 3 ? p : k.r(10, 190), j < 3 ? py - 22 + j * 22 : k.i(0, 1) ? k.r(6, 24) : k.r(106, 124), 3.2, "#f6c65b", ink));
  },
  signal: (k) => {
    const n = k.i(3, 5);
    return `<rect x="-5" y="22" width="210" height="13" fill="${k.b}" opacity=".5"/>` + path("M-5 22H205M-5 35H205", "none", INK, 1.6) + path(`M${f(k.r(26, 44))} 4l14 12l14 -12M50 12v26`, "none", INK, 5) +
      many(n, (j) => { const x = 50 + j * (118 / (n - 1)), y = 58 + (j % 2) * k.r(18, 38), nx = 50 + (j + 1) * (118 / (n - 1)), ny = 78; return (j < n - 1 ? path(`M${f(x + 13)} ${f(y)}L${f(nx - 17)} ${f(ny)}m-8 -3l8 3l-5 7`, "none", INK, 2.2) : "") + path(blob(k, x, y, 15, 0.18, 7), j % 2 ? k.a : k.b, INK, 2) + circle(x + 10, y - 10, 5, "#f6c65b", ink); });
  },
  dna: (k) => {
    const rot = k.r(-38, 38), len = k.r(14, 19), amp = k.r(20, 27), s = k.r(0, 60), cols = [k.a, "#f6c65b", k.b, "#6fae9a"];
    let rungs = "";
    for (let x = -30; x < 232; x += 8.5) { const a = amp * Math.sin((x + s) / len); rungs += path(`M${f(x)} ${f(65 + a)}V65`, "none", cols[k.i(0, 3)], 3.6) + path(`M${f(x)} 65V${f(65 - a)}`, "none", cols[k.i(0, 3)], 3.6); }
    const up = wave(65, amp, len, s, -30, 230), down = wave(65, -amp, len, s, -30, 230);
    return `<g transform="rotate(${f(rot)} 100 65)">${rungs}${path(up, "none", INK, 8)}${path(up, "none", k.a, 5)}${path(down, "none", INK, 8)}${path(down, "none", k.b, 5)}</g>`;
  },
  chromosome: (k) => many(k.i(2, 3), (j) => {
    const x = 42 + j * k.r(50, 58), up = k.r(20, 38), dn = k.r(30, 46), c = j % 2 ? k.b : k.a, rot = k.r(-24, 24);
    const d = `M-9 ${-up}Q-2 -8 0 0Q-2 12 -10 ${dn}M9 ${-up}Q2 -8 0 0Q2 12 10 ${dn}`;
    return `<g transform="translate(${f(x)} ${f(k.r(54, 66))}) rotate(${f(rot)})">${path(d, "none", INK, 15, `stroke-linecap="round"`)}${path(d, "none", c, 11, `stroke-linecap="round"`)}${path(d, "none", "#fff4e2", 11, `stroke-dasharray="${f(k.r(2, 5))} ${f(k.r(6, 12))}" opacity=".65"`)}${circle(0, 0, 4.4, INK)}</g>`;
  }),
  embryo: (k) => {
    const rot = k.r(-40, 40), n = k.i(6, 10), x = k.r(90, 110);
    return circle(x, 65, 56, "#fff4e2", ink) + circle(x, 65, 48, k.a, `opacity=".22"`) + `<g transform="rotate(${f(rot)} ${f(x)} 65)">` +
      path(`M${f(x - 6)} 34C${f(x + 38)} 22 ${f(x + 42)} 98 ${f(x + 2)} 99C${f(x - 20)} 99 ${f(x - 16)} 80 ${f(x)} 82C${f(x + 12)} 82 ${f(x + 8)} 60 ${f(x - 8)} 60C${f(x - 32)} 60 ${f(x - 30)} 34 ${f(x - 6)} 34Z`, k.a, INK, 2.2) + circle(x - 11, 46, 4, INK) +
      many(n, (j) => { const [px, py] = polar(x + 4, 66, 27, -48 + (112 / n) * j); return circle(px, py, 3, "#fff4e2", `stroke="${INK}" stroke-width="1"`); }) + path(`M${f(x + 2)} 82q-24 6 ${f(k.r(-40, -30))} ${f(k.r(6, 22))}`, "none", k.b, 5) + "</g>";
  },
  heart: (k) => {
    const s = k.r(0.95, 1.18), rot = k.r(-14, 14), up = k.r(16, 24);
    return heartShape(100, 70, s, rot,
      path(`M-4 -26V${-26 - up}M10 -30Q12 ${-46 - up / 2} 34 ${-34 - up / 3}`, "none", INK, 17) + path(`M-4 -26V${-26 - up - 4}`, "none", k.a, 12.6) + path(`M10 -30Q12 ${-46 - up / 2} 34 ${-34 - up / 3}`, "none", k.b, 12.6) +
      path("M0 -22C14 -42 46 -32 42 0C39 24 14 40 -4 50C-26 34 -44 18 -42 -6C-40 -34 -12 -40 0 -22Z", k.b, INK, 2.4) + path("M4 -20Q-6 8 -4 48", "none", "#fff4e2", 2.2) +
      many(k.i(3, 5), (j) => path(`M${f(1 - j * 2)} ${f(-8 + j * 11)}q${f(k.r(8, 18))} ${f(k.r(-6, 8))} ${f(k.r(20, 30) - j * 3)} ${f(k.r(-3, 9))}`, "none", "#fff4e2", 1.7)) + many(3, (j) => path(`M${-2 - j * 2} ${-4 + j * 14}q-12 ${f(k.r(-6, 8))} -22 ${f(k.r(-4, 6))}`, "none", "#fff4e2", 1.7)));
  },
  ecg: (k) => {
    const n = k.i(2, 4), w = 200 / n, h = k.r(34, 52), y = 74, t = k.r(7, 16), p = k.r(4, 9), q = k.r(4, 12), skip = k.i(0, 5);
    const grid = many(11, (j) => path(`M${j * 20} 0V130M0 ${j * 20}H200`, "none", k.b, 0.7, `opacity=".45"`));
    const d = "M-4 " + f(y) + many(n, (j) => { const x = j * w; return j === skip ? `L${f(x + w)} ${f(y)}` : `L${f(x + w * 0.12)} ${f(y)}q${f(w * 0.06)} ${f(-p * 2)} ${f(w * 0.12)} 0h${f(w * 0.08)}l${f(w * 0.03)} ${f(q / 2)}L${f(x + w * 0.41)} ${f(y - h)}L${f(x + w * 0.47)} ${f(y + q)}L${f(x + w * 0.51)} ${f(y)}h${f(w * 0.1)}q${f(w * 0.09)} ${f(-t * 2)} ${f(w * 0.18)} 0L${f(x + w)} ${f(y)}`; });
    return grid + path(d, "none", INK, 3.2, `stroke-linejoin="round"`);
  },
  lung: (k) => {
    const s = k.r(0.95, 1.1), n = k.i(3, 5);
    const side = (m: number) => `<g transform="scale(${m} 1)">` + path("M8 -20C12 -46 34 -44 42 -10C50 20 50 40 42 45C28 50 14 40 10 22Z", k.a, INK, 2.3) + path("M0 -30Q4 -14 18 -4", "none", INK, 5) + many(n, (j) => path(`M18 -4q${f(k.r(4, 14))} ${f(6 + j * 5)} ${f(k.r(4, 20))} ${f(8 + j * 10)}`, "none", "#fff4e2", 2.2)) + "</g>";
    return `<g transform="translate(${f(k.r(92, 108))} 65) scale(${f(s * 100) / 100})">` + path("M0 -66V-28", "none", INK, 13) + path("M0 -66V-28", "none", "#f7edd6", 9, `stroke-dasharray="4 2.4"`) + side(1) + side(-1) + "</g>";
  },
  kidney: (k) => {
    const flip = k.i(0, 1) ? 1 : -1, n = k.i(5, 7);
    return `<g transform="translate(${100 - flip * 10} 65) scale(${flip} 1) rotate(${f(k.r(-14, 14))})">` + path("M8 -48C-36 -60 -50 -20 -46 6C-42 44 -8 60 12 46C28 34 6 22 6 4C6 -16 30 -36 8 -48Z", k.a, INK, 2.4) + path("M6 -38C-24 -46 -36 -16 -34 4C-32 32 -8 44 8 36C16 28 -2 20 -2 4C-2 -14 18 -30 6 -38Z", "#f4d2c4", INK, 1.3) +
      many(n, (j) => { const [px, py] = polar(0, 1, 24, 118 + (124 / (n - 1)) * j); return path(`M0 1L${f(px - 4)} ${f(py - 5)}L${f(px - 4)} ${f(py + 5)}Z`, k.a, INK, 1.2); }) + path(`M4 2Q26 2 28 24T${f(k.r(26, 40))} 90`, "none", INK, 10) + path("M4 2Q26 2 28 24T32 90", "none", "#f6c65b", 6.4) + path("M4 -6H70", "none", INK, 10) + path("M4 -6H70", "none", k.b, 6.4) + "</g>";
  },
  clusters: (k) => {
    const x = k.r(78, 122), y = 64, n = k.i(13, 22);
    return many(n, (j) => { const [px, py] = polar(x, y, 11.5 * Math.sqrt(j) * 0.92, j * 137.5 + k.r(-8, 8)); return circle(px, py, k.r(10, 12.4), j % 4 === 3 ? k.b : k.a, ink) + circle(px - 3, py - 3.4, 2.7, "#fff", `opacity=".5"`); });
  },
  chains: (k) => many(k.i(2, 3), (row) => { const y = 32 + row * k.r(32, 40), a = k.r(6, 14), l = k.r(16, 26), s = k.r(0, 90), n = k.i(6, 10), x0 = k.r(4, 24); return many(n, (j) => { const x = x0 + j * 17.5; return circle(x, y + a * Math.sin((x + s) / l), 9.6, row % 2 ? k.b : k.a, ink) + circle(x - 3, y + a * Math.sin((x + s) / l) - 3, 2.4, "#fff", `opacity=".5"`); }); }),
  pairs: (k) => many(k.i(5, 7), (j) => { const x = 34 + (j % 3) * 62 + k.r(-9, 9), y = 34 + Math.floor(j / 3) * 56 + k.r(-9, 9), rot = k.r(0, 180); return oval(x, y, 25, 19, rot, "#fff4e2", `stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"`) + `<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">` + oval(x - 7.6, y, 7.4, 11, 0, k.a, ink) + oval(x + 7.6, y, 7.4, 11, 0, k.a, ink) + "</g>"; }),
  rods: (k) => {
    const len = k.r(28, 46), w = k.r(10, 16), tail = k.i(0, 2), spore = k.i(0, 2);
    return many(k.i(6, 9), (j) => { const x = 30 + (j % 3) * 68 + k.r(-13, 13), y = 24 + Math.floor(j / 3) * 42 + k.r(-9, 9), rot = k.r(-60, 60), [tx, ty] = polar(x, y, len / 2, rot); return (tail ? path(`M${f(tx)} ${f(ty)}q9 -9 14 0t14 0`, "none", INK, 1.4) : "") + rod(x, y, len, w, rot, j % 4 === 1 ? k.b : k.a) + (spore ? "" : circle(tx, ty, w * 0.44, "#fff4e2", ink)); });
  },
  spiral: (k) => many(k.i(3, 5), (j) => { const y = 24 + j * k.r(23, 30), amp = k.r(6, 11), l = k.r(5, 9), x0 = k.r(4, 50), x1 = x0 + k.r(80, 135), rot = k.r(-16, 16), d = wave(y, amp, l, 0, Math.round(x0), Math.round(x1)).replace(/L/g, " L"); return `<g transform="rotate(${f(rot)} 100 ${f(y)})">` + path(d, "none", INK, 10, `stroke-linejoin="round" stroke-linecap="round"`) + path(d, "none", j % 2 ? k.b : k.a, 6.4, `stroke-linejoin="round" stroke-linecap="round"`) + "</g>"; }),
  virus: (k) => {
    const x = k.r(80, 120), r = k.r(27, 35), n = k.i(11, 18), knob = k.r(3.4, 6.4);
    const spikes = (cx: number, cy: number, rr: number, kn: number) => many(n, (j) => { const [ax, ay] = polar(cx, cy, rr, (360 / n) * j), [bx, by] = polar(cx, cy, rr * 1.4, (360 / n) * j); return path(`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`, "none", INK, 2.4) + circle(bx, by, kn, k.b, ink); });
    return spikes(x, 65, r, knob) + circle(x, 65, r, k.a, ink) + path(Array.from({ length: 6 }, (_, j) => { const [px, py] = polar(x, 65, r * 0.68, 60 * j + 30); return `${j ? "L" : "M"}${f(px)} ${f(py)}`; }).join("") + "Z", "#fff4e2", INK, 1.8) + path(`M${f(x - 12)} 65q4 -11 8 0t8 0t8 0`, "none", k.b, 3) + (k.i(0, 1) ? spikes(k.r(18, 32), k.r(22, 104), 9, 2.2) + "" : "");
  },
  yeast: (k) => many(k.i(5, 8), (j) => { const x = 28 + (j % 4) * 48 + k.r(-8, 8), y = 38 + Math.floor(j / 4) * 52 + k.r(-9, 9), r = k.r(13, 19), [bx, by] = polar(x, y, r * 1.2, k.r(0, 360)); return circle(bx, by, r * 0.52, k.b, ink) + oval(x, y, r, r * 0.86, k.r(0, 180), k.a, ink) + circle(x, y, r * 0.36, "#fff4e2", ink); }),
  petri: (k) => {
    const x = k.r(90, 110), streak = k.i(0, 1);
    return circle(x, 65, 57, "#dfeceb", ink) + circle(x, 65, 51, k.a, `${ink} fill-opacity=".38"`) + (streak ? many(k.i(4, 6), (j) => path(`M${f(x - 38 + j * 4)} ${38 + j * 11}q18 ${f(k.r(-9, 9))} 34 0t${f(k.r(22, 34))} 0`, "none", k.b, 3.6, `stroke-dasharray="1 ${f(k.r(4, 7))}" stroke-linecap="round"`)) : "") +
      many(streak ? 7 : k.i(12, 22), () => { const [px, py] = polar(x, 65, k.r(4, 44), k.r(0, 360)); return circle(px, py, k.r(2, 6), k.b, `stroke="${INK}" stroke-width="1"`); }) + path(`M${f(x - 40)} 38A50 50 0 0 1 ${f(x - 14)} 20`, "none", "#fff", 4, `opacity=".7" stroke-linecap="round"`);
  },
  antibody: (k) => many(k.i(2, 4), (j) => {
    const x = 42 + j * k.r(38, 52), y = k.r(48, 84), rot = k.r(-45, 45), s = j === 1 ? 1.12 : k.r(0.65, 0.85), a = j % 2 ? k.b : k.a, d = "M-4 34V2L-22 -22M4 34V2L22 -22", e = "M-31 -14L-20 1M31 -14L20 1";
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s * 100) / 100})">${path(d, "none", INK, 9.4, `stroke-linecap="round"`)}${path(e, "none", INK, 8.6, `stroke-linecap="round"`)}${path(d, "none", a, 6, `stroke-linecap="round"`)}${path(e, "none", "#f6c65b", 5.2, `stroke-linecap="round"`)}</g>`;
  }) + many(k.i(3, 6), () => path(blob(k, k.r(10, 190), k.i(0, 1) ? k.r(9, 20) : k.r(108, 121), k.r(5, 9), 0.3, 6), k.b, INK, 1.3)),
  pill: (k) => {
    const kind = k.i(0, 2);
    const cap = (x: number, y: number, rot: number, s: number, c: string) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s * 100) / 100})"><path d="M0 -13H-24A13 13 0 0 0 -24 13H0Z" fill="${c}" ${ink}/><path d="M0 -13H24A13 13 0 0 1 24 13H0Z" fill="#fff4e2" ${ink}/><path d="M-26 -7H18" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/></g>`;
    const tab = (x: number, y: number, r: number, c: string, rot: number) => circle(x, y + 4, r, INK) + circle(x, y, r, c, ink) + path(`M${f(x - r * 0.7)} ${f(y)}H${f(x + r * 0.7)}`, "none", INK, 1.6, `transform="rotate(${f(rot)} ${f(x)} ${f(y)})"`);
    if (kind === 0) return cap(k.r(66, 90), k.r(44, 58), k.r(-50, 50), 1.3, k.a) + cap(k.r(118, 146), k.r(74, 90), k.r(-60, 60), 1.05, k.b) + tab(k.r(30, 50), k.r(92, 104), 12, "#fff4e2", k.r(0, 180));
    if (kind === 1) return many(k.i(4, 6), (j) => tab(36 + (j % 3) * 60 + k.r(-9, 9), 38 + Math.floor(j / 3) * 52 + k.r(-7, 7), k.r(15, 22), j % 2 ? k.b : k.a, k.r(0, 180)));
    const x = k.r(78, 122), fill = k.r(52, 74);
    return `<path d="M${f(x - 13)} 12h26v16q14 5 14 20v66h-54v-66q0 -15 14 -20z" fill="#eef6f5" ${ink}/><path d="M${f(x - 26)} ${f(fill)}h52v61h-52z" fill="${k.a}" opacity=".65"/><rect x="${f(x - 16)}" y="6" width="32" height="13" rx="2" fill="${k.b}" ${ink}/><rect x="${f(x - 20)}" y="70" width="40" height="26" fill="#fff4e2" stroke="${INK}"/>` + path(`M${f(x)} 76v14m-7 -7h14`, "none", k.b, 4) + tab(k.r(24, 40), 104, 11, k.b, 20) + tab(k.r(160, 176), 100, 12, "#fff4e2", 70);
  },
  brain: (k) => {
    const x = k.r(92, 106);
    return path(`M${f(x + 16)} 88q2 18 8 40h16q-4 -26 -2 -44z`, k.b, INK, 2) + oval(x + 38, 92, 18, 12, -12, k.b, ink) + path(`M${f(x + 26)} 92q12 5 25 -3M${f(x + 28)} 98q10 4 20 -3`, "none", INK, 1.3) +
      path(`M${f(x - 56)} 66C${f(x - 62)} 28 ${f(x - 22)} 12 ${f(x + 4)} 16C${f(x + 40)} 14 ${f(x + 66)} 42 ${f(x + 58)} 74C${f(x + 54)} 90 ${f(x + 20)} 92 ${f(x - 2)} 90C${f(x - 10)} 102 ${f(x - 38)} 98 ${f(x - 36)} 84C${f(x - 48)} 84 ${f(x - 56)} 78 ${f(x - 56)} 66Z`, k.a, INK, 2.4) +
      many(k.i(9, 13), () => { const px = x + k.r(-42, 34), py = k.r(30, 74); return path(`M${f(px)} ${f(py)}q${f(k.r(5, 11))} ${f(k.r(-11, 11))} ${f(k.r(10, 17))} ${f(k.r(-3, 5))}t${f(k.r(4, 11))} ${f(k.r(-5, 7))}`, "none", "#fff4e2", 2.4, `stroke-linecap="round"`); }) + path(`M${f(x - 32)} 82Q${f(x)} 74 ${f(x + 22)} 58`, "none", INK, 2);
  },
  synapse: (k) => {
    const x = k.r(86, 114), n = k.i(6, 10);
    return path(`M${f(x - 13)} -6C${f(x - 13)} 24 ${f(x - 50)} 26 ${f(x - 46)} 48C${f(x - 44)} 60 ${f(x + 44)} 60 ${f(x + 46)} 48C${f(x + 50)} 26 ${f(x + 13)} 24 ${f(x + 13)} -6Z`, k.a, INK, 2.4) + many(n, () => { const px = x + k.r(-32, 32), py = k.r(33, 49); return circle(px, py, 5, "#fff4e2", ink) + circle(px, py, 1.7, k.b); }) +
      many(k.i(9, 16), () => circle(x + k.r(-42, 42), k.r(63, 82), 2, k.b)) + path(`M-6 140V${f(k.r(104, 112))}Q${f(x - 60)} 90 ${f(x - 50)} 88H${f(x + 50)}Q${f(x + 62)} 90 206 ${f(k.r(104, 112))}V140Z`, k.b, INK, 2.4, `fill-opacity=".6"`) + many(5, (j) => path(`M${f(x - 40 + j * 20)} 80q-4 8 0 11m0 0q8 0 4 -11`, "none", INK, 2.3));
  },
  eye: (k) => {
    const r = k.r(25, 31), look = k.r(-9, 9), n = k.i(14, 24);
    return path("M12 65Q100 -12 188 65Q100 142 12 65Z", "#fffaf0", INK, 2.6) + many(5, () => path(`M${k.i(0, 1) ? f(k.r(20, 30)) : f(k.r(170, 180))} 65q${f(k.r(-3, 9))} ${f(k.r(-7, 7))} ${f(k.r(-6, 14))} ${f(k.r(-11, 11))}`, "none", "#cf4a45", 1)) + circle(100 + look, 65, r, k.a, ink) +
      many(n, (j) => { const [ax, ay] = polar(100 + look, 65, r * 0.5, (360 / n) * j), [bx, by] = polar(100 + look, 65, r * k.r(0.78, 0.96), (360 / n) * j); return path(`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`, "none", j % 2 ? k.b : "#fff4e2", 2); }) + circle(100 + look, 65, r * k.r(0.32, 0.52), INK) + circle(93 + look, 56, 4.6, "#fff");
  },
  ear: (k) => {
    const x = k.r(104, 128), turns = k.r(2.3, 3); let d = `M${f(x + 34)} 82`;
    for (let t = 0; t <= turns * 360; t += 12) { const [px, py] = polar(x, 66, 33 * (1 - t / (turns * 360 + 90)), t + 28); d += `L${f(px)} ${f(py)}`; }
    return path(d, "none", INK, 13, `stroke-linejoin="round"`) + path(d, "none", k.a, 9, `stroke-linejoin="round"`) + path(d, "none", "#fff4e2", 1.8, `stroke-dasharray="2 4"`) + many(k.i(3, 5), (j) => path(`M${54 - j * 11} ${40 - j * 5}q${14 + j * 2} ${25 + j * 5} 0 ${50 + j * 10}`, "none", k.b, 3.6, `stroke-linecap="round"`));
  },
  sleep: (k) => {
    const x = k.r(56, 144), r = k.r(24, 31), y = 48;
    return `<rect width="200" height="130" fill="${k.a}" opacity=".82"/>` + many(k.i(12, 22), () => circle(k.r(4, 196), k.r(4, 84), k.r(0.8, 2.1), "#fff4e2")) + path(`M${f(x)} ${y - r}A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y + r * 0.35)}A${f(r * 0.82)} ${f(r * 0.82)} 0 0 1 ${f(x)} ${y - r}Z`, "#f6c65b", INK, 2) +
      path(wave(106, k.r(5, 10), k.r(2.4, 9), 0, -5, 90) + wave(106, k.r(10, 17), k.r(6, 15), k.r(0, 30), 90, 205).replace("M", "L"), "none", "#fff4e2", 2.6);
  },
  mind: (k) => {
    const n = k.i(4, 6);
    return path("M62 132V108Q40 104 42 84L34 76L43 62C40 22 84 4 116 14C150 24 158 62 138 86Q130 98 134 132Z", k.a, INK, 2.6) + many(n, (j) => path(`M${f(94 + k.r(-4, 4))} ${f(52 + k.r(-4, 4))}m-${8 + j * 6} 0a${8 + j * 6} ${f(6 + j * 5)} ${f(k.r(-30, 30))} 1 1 ${16 + j * 12} 0`, "none", j % 2 ? "#f6c65b" : "#fff4e2", 2.6, `stroke-linecap="round"`)) + many(k.i(2, 4), () => circle(k.r(156, 192), k.r(10, 110), k.r(3, 9), k.b, ink));
  },
  // White cross on green is the general first aid sign; the red cross emblem is protected by law.
  firstaid: (k) => {
    const s = k.r(24, 32), rot = k.r(-10, 10);
    return `<g transform="rotate(${f(rot)} 100 68)">` + path("M78 30v-10q0 -7 7 -7h30q7 0 7 7v10", "none", INK, 6) + `<rect x="36" y="29" width="128" height="80" rx="9" fill="${k.a}" ${ink}/>` + path(`M36 ${f(k.r(48, 58))}H164`, "none", INK, 1.6) + circle(100, 71, s + 3, "#2e8b57", ink) + path(`M100 ${f(71 - s * 0.68)}V${f(71 + s * 0.68)}M${f(100 - s * 0.68)} 71H${f(100 + s * 0.68)}`, "none", "#fff4e2", s * 0.4) + "</g>" + many(k.i(2, 4), () => rod(k.i(0, 1) ? k.r(12, 26) : k.r(174, 188), k.r(20, 112), 24, 9, k.r(0, 180), "#f4d7b0"));
  },
  scan: (k) => {
    const n = k.i(5, 7), x = 100;
    return `<rect x="30" y="6" width="140" height="118" rx="6" fill="#142a33" ${ink}/>` + path(`M${x} 14V118`, "none", "#cfe6ea", 7, `stroke-dasharray="7 2.5"`) + many(n, (j) => { const y = 26 + j * 13, w = 30 + Math.sin((j / n) * 3) * k.r(14, 20); return path(`M${x - 5} ${y}Q${f(x - w)} ${y - 5} ${f(x - w)} ${y + 15}M${x + 5} ${y}Q${f(x + w)} ${y - 5} ${f(x + w)} ${y + 15}`, "none", "#cfe6ea", 3, `opacity=".8"`); }) + circle(x + k.r(-30, 30), k.r(40, 92), k.r(6, 13), k.b, `opacity=".85"`) + path("M36 14h14M36 20h9", "none", "#cfe6ea", 1.6);
  },
  book: (k) => {
    const n = k.i(4, 7), t = k.r(6, 14);
    return path(`M100 34Q62 ${f(20 - t / 3)} 22 32V108Q62 ${f(98 - t / 3)} 100 112Q138 ${f(98 - t / 3)} 178 108V32Q138 ${f(20 - t / 3)} 100 34Z`, "#fffaf0", INK, 2.6) + path("M100 34V112", "none", INK, 2) + many(n, (j) => path(`M32 ${44 + j * 9}q30 -8 ${f(k.r(40, 58))} 2`, "none", INK, 1.3, `opacity=".6"`)) + many(k.i(3, 6), (j) => { const h = k.r(10, 48); return `<rect x="${112 + j * 11}" y="${f(94 - h)}" width="7.5" height="${f(h)}" fill="${j % 2 ? k.b : k.a}" stroke="${INK}"/>`; }) + path("M110 95H176", "none", INK, 1.6);
  },
};
export const ART_NAMES = Object.keys(SCENES);

function seedOf(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}

/** Inner SVG markup for a 200 x 130 picture. The same card always gets the same drawing. */
export function drawCard(card: Pick<Card, "name" | "art" | "subject">): string {
  let s = seedOf(card.name);
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const swap = rand() < 0.22;
  const a = SUBJECT_COLOR[card.subject], b = SECOND[card.subject];
  const kit: Kit = { a: swap ? b : a, b: swap ? a : b, r: (lo, hi) => lo + rand() * (hi - lo), i: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)) };
  const paper = ["#f3e9d2", "#efe6dc", "#e9ebdf", "#f2e3d3", "#e6ebea"][Math.floor(rand() * 5)];
  const x = kit.r(40, 160);
  const back = `<rect width="200" height="130" fill="${paper}"/><circle cx="${f(x)}" cy="${f(kit.r(30, 100))}" r="${f(kit.r(48, 80))}" fill="${swap ? b : a}" opacity=".13"/>`;
  return back + SCENES[card.art](kit);
}
