// Turns the readable card lists in content/*.txt into src/data/cards.json.
// Line format: Name|code|fact ~search alias
// The code is a kind (u unit, a action, c condition), a flavour letter, a cost and an optional * for legendary.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "content");
const sources = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8"));

export function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

const KEYWORDS = { g: "guard", r: "rapid", s: "shield", t: "toxic", d: "drain", e: "regen", x: "resistant" };
const EXTRA = ["guard", "shield", "drain", "regen", "resistant", "rapid"];
const KEYWORD_PRICE = { guard: 0, rapid: 1, shield: 1, toxic: 2, drain: 1, regen: 1, resistant: 1 };

function unit(letter, cost, rarity, h) {
  const kw = KEYWORDS[letter] ? [KEYWORDS[letter]] : [];
  const fx = [];
  let budget = cost * 2 + 1;
  const price = (n) => (budget -= n);
  if (kw[0]) price(KEYWORD_PRICE[kw[0]]);
  if (letter === "h") { fx.push({ on: "play", do: "heal", n: 2 + cost }); price(1); }
  if (letter === "c") { fx.push({ on: "play", do: "draw", n: cost >= 5 ? 2 : 1 }); price(cost >= 5 ? 3 : cost === 1 ? 1 : 2); }
  if (letter === "a") { fx.push({ on: "play", do: "energy", n: cost >= 4 ? 2 : 1 }); price(1); }
  if (letter === "b") { const n = cost >= 4 ? 2 : 1; fx.push({ on: "play", do: "buff", atk: n, hp: n }); price(n); }
  if (letter === "k") { const n = cost >= 5 ? 3 : cost >= 3 ? 2 : 1; fx.push({ on: "play", do: "damage", n }); price(n); }
  if (letter === "w") { fx.push({ on: "play", do: "stun" }); price(1); }
  if (letter === "f") {
    fx.push([{ on: "death", do: "draw", n: 1 }, { on: "death", do: "hit", n: 1 + Math.ceil(cost / 2) }, { on: "death", do: "heal", n: 2 + cost }][h % 3]);
    price(1);
  }
  if (rarity === "rare") budget += 1;
  if (rarity === "epic" || rarity === "legendary") {
    const pool = EXTRA.filter((k) => !kw.includes(k));
    kw.push(pool[(h >>> 4) % pool.length]);
    if (rarity === "legendary") budget += 2;
  }
  budget = Math.max(budget, 2);
  let share = 0.38 + ((h >>> 8) % 5) * 0.05;
  if (kw.includes("guard")) share -= 0.14;
  if (kw.includes("toxic")) share -= 0.1;
  if (kw.includes("rapid")) share += 0.06;
  let atk = Math.max(kw.includes("guard") ? 0 : 1, Math.round(budget * share));
  let hp = budget - atk;
  if (hp < 1) { hp = 1; atk = Math.max(1, budget - 1); }
  return { atk, hp, kw, fx };
}

function action(letter, cost, h) {
  const fx = [];
  const add = (e) => fx.push({ on: "play", ...e });
  const v = h % 3;
  switch (letter) {
    case "d": add({ do: "damage", n: [2, 3, 5, 6, 8, 10][cost - 1] }); break;
    case "a": add({ do: "sweep", n: Math.max(1, cost - 1) }); if (v === 0) add({ do: "heal", n: 2 }); break;
    case "h": add({ do: "heal", n: 2 + cost * 3 }); if (v === 0 && cost > 1) add({ do: "draw", n: 1 }); break;
    case "c":
      add({ do: "draw", n: [1, 1, 2, 3, 4, 4][cost - 1] });
      if (cost <= 2) add([{ do: "heal", n: 1 + cost }, { do: "hit", n: cost }, { do: "energy", n: 1 }][cost === 2 ? v : h % 2]);
      break;
    case "b": {
      const [atk, hp] = [[1, 2], [2, 3], [3, 4], [4, 6], [6, 6]][Math.min(cost, 5) - 1];
      add({ do: "buff", atk, hp });
      if (v < 2 && cost >= 2) add({ do: "grant", kw: ["guard", "drain", "shield", "rapid"][(h >>> 5) % 4] });
      break;
    }
    case "B": { const [atk, hp] = { 2: [1, 0], 3: [1, 1], 4: [2, 1], 5: [2, 2] }[cost]; add({ do: "rally", atk, hp }); break; }
    case "k": add({ do: "destroy", max: cost >= 5 ? 99 : cost }); if (cost === 6) add({ do: "draw", n: 1 }); if (cost >= 7) add({ do: "hit", n: 4 }); break;
    case "s": if (cost >= 3) add({ do: "stunAll" }); else { add({ do: "stun" }); add(v === 0 ? { do: "heal", n: cost + 1 } : { do: "hit", n: cost }); } break;
    case "e": if (cost === 1) add({ do: "energy", n: 2 }); else { add({ do: "grow", n: cost >= 4 ? 2 : 1 }); if (cost === 3) add({ do: "draw", n: 1 }); if (cost === 2 && v === 0) add({ do: "heal", n: 2 }); } break;
    case "x": add({ do: "cleanse" }); add({ do: "heal", n: cost * 2 + 1 }); if (cost >= 3) add({ do: "draw", n: 1 }); break;
    case "r": add({ do: "weaken", atk: cost + 1, hp: cost === 1 ? 0 : cost }); break;
    default: throw new Error("Unknown action code " + letter);
  }
  return fx;
}

function condition(letter, cost) {
  const i = cost - 1;
  if (letter === "b") return { turns: [2, 2, 3, 3, 3][i], dmg: [1, 2, 2, 3, 4][i], tire: 0, weak: 0 };
  if (letter === "f") return { turns: [1, 2, 2, 3, 3][i], dmg: [0, 0, 1, 1, 2][i], tire: 1, weak: 0 };
  if (letter === "w") return { turns: [2, 3, 3, 3, 3][i], dmg: [0, 0, 1, 1, 2][i], tire: 0, weak: [1, 1, 1, 2, 2][i] };
  throw new Error("Unknown condition code " + letter);
}

/** Picks a closer drawing than the topic's usual one when the name calls for it. */
const DRAWINGS = {
  bone: [[/Atlas|Axis|Vertebra|Sacrum|Coccyx/, "vertebra"], [/Mandible|Sphenoid/, "skull"], [/Scaphoid|Lunate|Pisiform|Hamate|Talus|Calcaneus|Patella/, "pebbles"], [/Scapula/, "flatbone"], [/Sternum|First rib/, "scan"], [/Chondro|cartilage|Perichond|Osteo[bc]|Osteon|Volkmann|Hydroxy/, "matrix"], [/Compartment/, "muscle"], [/pneumothorax/, "lung"], [/tamponade/, "heart"], [/dural|Concussion/, "brain"], [/shock|embolism/, "vessel"]],
  organ: [[/Oesoph|Stomach|Duoden|oesoph|Peptic/, "stomach"], [/Jejunum|Ileum|colon|Rectum|appendi|Crohn|colitis|Coeliac|Colorectal|hernia|Haemorr/, "gut"], [/Liver|Gall|Cirrhosis|varices/, "liver"], [/Uterus|Ovary/, "uterus"], [/Kidney|Suprarenal|Ureter|bladder/, "kidney"], [/Trachea|Larynx|lung/, "lung"], [/Pancrea|pancrea|Thyroid|Prostate|Testis/, "gland"]],
  cocci: [[/pneumoniae|Neisseria|Moraxella/, "pairs"], [/Strep|strep|Entero/, "chains"], [/./, "clusters"]],
};
const drawing = (art, name) => DRAWINGS[art]?.find(([test]) => test.test(name))?.[1] ?? art;

const cards = [];
const subjects = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".txt")).sort()) {
  let subject, group, art, index = 0;
  for (const [i, raw] of readFileSync(join(dir, file), "utf8").split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === "@") { const [id, name] = line.slice(1).split("|"); subject = id; subjects.push({ id, name }); continue; }
    if (line[0] === "#") { [group, art] = line.slice(1).split("|"); continue; }
    const [name, code, rest] = line.split("|");
    const m = /^(u|a|c)([a-zA-Z]?)(\d)(\*?)$/.exec(code);
    if (!m) throw new Error(`${file}:${i + 1} has a bad code: ${line}`);
    const [, kind, letter, digit, star] = m;
    const cost = Number(digit);
    const h = hash(name);
    const roll = (h >>> 3) % 100;
    const rarity = star ? "legendary" : roll < 10 ? "epic" : roll < 34 ? "rare" : roll < 65 ? "uncommon" : "common";
    index += 1;
    const card = {
      id: `${subject}-${String(index).padStart(3, "0")}`, name, subject, group, art: drawing(art, name), cost, rarity,
      type: { u: "unit", a: "action", c: "condition" }[kind],
      fact: rest.split("~")[0].trim(), source: sources[name],
    };
    if (kind === "u") Object.assign(card, unit(letter, cost, rarity, h));
    if (kind === "a") card.fx = action(letter, cost, h);
    if (kind === "c") card.cond = condition(letter, cost);
    cards.push(card);
  }
}
mkdirSync(join(root, "src/data"), { recursive: true });
writeFileSync(join(root, "src/data/cards.json"), JSON.stringify({ subjects, cards }));
console.log(`${cards.length} cards in ${subjects.length} subjects`);
