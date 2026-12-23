import { card } from "./cards";
import type { Card, Effect, GameState, Move, Player, Side, Target, Unit } from "./types";

export const START_HP = 30;
export const MAX_ENERGY = 10;
export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const DECK_SIZE = 30;
export const CONDITION_LIMIT = 4;

export const other = (s: Side): Side => (s === 0 ? 1 : 0);
export const hero = (s: Side): Target => (s === 0 ? "hero0" : "hero1");

function random(state: GameState): number {
  state.seed = (state.seed + 0x6d2b79f5) | 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(state: GameState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const emptyPlayer = (): Player => ({
  hp: START_HP, energy: 0, maxEnergy: 0, deck: [], hand: [], board: [], conditions: [], emptyDraws: 0,
});

export function newGame(deckA: string[], deckB: string[], seed: number, first: Side = 0): GameState {
  const state: GameState = {
    players: [emptyPlayer(), emptyPlayer()], turn: first, round: 1, winner: null, seed, nextUid: 1, events: [],
  };
  state.players[0].deck = shuffle(state, [...deckA]);
  state.players[1].deck = shuffle(state, [...deckB]);
  draw(state, first, 3);
  draw(state, other(first), 4);
  startTurn(state);
  return state;
}

/** Swaps the opening hand for a new one. Only offered before the first move. */
export function redraw(prev: GameState, side: Side): GameState {
  const state = structuredClone(prev);
  state.events = [];
  const p = state.players[side];
  const n = p.hand.length;
  p.deck.push(...p.hand.map((h) => h.card));
  p.hand = [];
  shuffle(state, p.deck);
  draw(state, side, n);
  return state;
}

function draw(state: GameState, side: Side, n: number) {
  const p = state.players[side];
  for (let i = 0; i < n; i++) {
    const next = p.deck.pop();
    if (next === undefined) {
      p.emptyDraws += 1;
      state.events.push({ kind: "note", side, text: `Deck empty: ${p.emptyDraws} damage` });
      hurtHero(state, side, p.emptyDraws);
    } else if (p.hand.length >= HAND_LIMIT) {
      state.events.push({ kind: "note", side, text: `Hand full: ${card(next).name} is discarded` });
    } else {
      p.hand.push({ uid: state.nextUid++, card: next });
    }
  }
}

function hurtHero(state: GameState, side: Side, n: number) {
  if (n <= 0) return;
  state.players[side].hp -= n;
  state.events.push({ kind: "damage", target: hero(side), n });
  if (state.players[side].hp <= 0 && state.winner === null) state.winner = other(side);
}

function healHero(state: GameState, side: Side, n: number) {
  const p = state.players[side];
  const healed = Math.min(n, START_HP - p.hp);
  if (healed <= 0) return;
  p.hp += healed;
  state.events.push({ kind: "heal", target: hero(side), n: healed });
}

export function findUnit(state: GameState, uid: Target): { unit: Unit; side: Side } | null {
  for (const side of [0, 1] as Side[]) {
    const unit = state.players[side].board.find((u) => u.uid === uid);
    if (unit) return { unit, side };
  }
  return null;
}

/** Attack after conditions such as weakness are counted. */
export function attackOf(state: GameState, unit: Unit, side: Side): number {
  const weak = state.players[side].conditions.reduce((sum, c) => sum + c.weak, 0);
  return Math.max(0, unit.atk - weak);
}

function hurtUnit(state: GameState, unit: Unit, n: number): number {
  if (n <= 0) return 0;
  if (unit.kw.includes("shield")) {
    unit.kw = unit.kw.filter((k) => k !== "shield");
    state.events.push({ kind: "damage", target: unit.uid, n: 0 });
    return 0;
  }
  unit.hp -= n;
  state.events.push({ kind: "damage", target: unit.uid, n });
  return n;
}

function clearDead(state: GameState) {
  for (let pass = 0; pass < 10; pass++) {
    const fallen: { side: Side; unit: Unit }[] = [];
    for (const side of [state.turn, other(state.turn)]) {
      const p = state.players[side];
      for (const unit of p.board) if (unit.hp <= 0) fallen.push({ side, unit });
      p.board = p.board.filter((u) => u.hp > 0);
    }
    if (!fallen.length) return;
    for (const { side, unit } of fallen) {
      state.events.push({ kind: "death", side, card: unit.card });
      for (const e of card(unit.card).fx ?? []) if (e.on === "death") apply(state, side, e);
    }
  }
}

function startTurn(state: GameState) {
  const side = state.turn;
  const p = state.players[side];
  p.maxEnergy = Math.min(MAX_ENERGY, p.maxEnergy + 1);
  // Units come first so that weakness still counts for the whole turn it is paid for.
  for (const u of p.board) {
    u.ready = !u.stunned;
    u.stunned = false;
    if (u.kw.includes("regen")) u.hp = u.max;
  }
  let tired = 0;
  for (const c of p.conditions) {
    state.events.push({ kind: "tick", side, card: c.card });
    tired += c.tire;
    hurtHero(state, side, c.dmg);
  }
  p.energy = Math.max(1, p.maxEnergy - tired);
  if (state.winner === null) draw(state, side, 1);
}

function endTurn(state: GameState) {
  const p = state.players[state.turn];
  for (const c of p.conditions) c.turns -= 1;
  p.conditions = p.conditions.filter((c) => c.turns > 0);
  state.turn = other(state.turn);
  state.round += 1;
  startTurn(state);
}

const TARGETED = new Set(["damage", "buff", "destroy", "stun", "weaken"]);
export const targetEffect = (c: Card): Effect | undefined => c.fx?.find((e) => e.on === "play" && TARGETED.has(e.do));

/** Every legal target for a card in hand. Null means that the card needs no target. */
export function targetsFor(state: GameState, side: Side, c: Card): Target[] | null {
  const e = targetEffect(c);
  if (!e) return null;
  if (e.do === "buff") return state.players[side].board.map((u) => u.uid);
  const foes = state.players[other(side)].board.filter((u) => !u.kw.includes("resistant"));
  if (e.do === "damage") return [...foes.map((u) => u.uid), hero(other(side))];
  if (e.do === "destroy") return foes.filter((u) => attackOf(state, u, other(side)) <= e.max!).map((u) => u.uid);
  return foes.map((u) => u.uid);
}

export function canPlay(state: GameState, side: Side, uid: number): boolean {
  const p = state.players[side];
  const held = p.hand.find((h) => h.uid === uid);
  if (!held || state.turn !== side || state.winner !== null) return false;
  const c = card(held.card);
  if (c.cost > p.energy) return false;
  if (c.type === "unit") return p.board.length < BOARD_LIMIT;
  if (c.type === "condition") {
    const foe = state.players[other(side)];
    return foe.conditions.some((x) => x.card === c.id) || foe.conditions.length < CONDITION_LIMIT;
  }
  const targets = targetsFor(state, side, c);
  return targets === null || targets.length > 0;
}

export function attackTargets(state: GameState, side: Side, uid: number): Target[] {
  const unit = state.players[side].board.find((u) => u.uid === uid);
  if (!unit || !unit.ready || state.turn !== side || state.winner !== null) return [];
  if (attackOf(state, unit, side) <= 0) return [];
  const foes = state.players[other(side)].board;
  const guards = foes.filter((u) => u.kw.includes("guard"));
  if (guards.length) return guards.map((u) => u.uid);
  return [...foes.map((u) => u.uid), hero(other(side))];
}

function apply(state: GameState, side: Side, e: Effect, target?: Target) {
  const me = state.players[side];
  const foe = state.players[other(side)];
  const hit = target === undefined ? null : findUnit(state, target);
  switch (e.do) {
    case "damage":
      if (target === hero(other(side))) hurtHero(state, other(side), e.n!);
      else if (hit) hurtUnit(state, hit.unit, e.n!);
      break;
    case "hit": hurtHero(state, other(side), e.n!); break;
    case "sweep": for (const u of foe.board) hurtUnit(state, u, e.n!); break;
    case "heal": healHero(state, side, e.n!); break;
    case "draw": draw(state, side, e.n!); break;
    case "energy": me.energy = Math.min(MAX_ENERGY, me.energy + e.n!); break;
    case "grow": me.maxEnergy = Math.min(MAX_ENERGY, me.maxEnergy + e.n!); break;
    case "buff":
      if (hit) { hit.unit.atk += e.atk!; hit.unit.hp += e.hp!; hit.unit.max += e.hp!; }
      break;
    case "grant":
      if (hit && !hit.unit.kw.includes(e.kw!)) {
        hit.unit.kw.push(e.kw!);
        if (e.kw === "rapid") hit.unit.ready = !hit.unit.stunned;
      }
      break;
    case "rally": for (const u of me.board) { u.atk += e.atk!; u.hp += e.hp!; u.max += e.hp!; } break;
    case "destroy": if (hit) hit.unit.hp = 0; break;
    case "stun": if (hit) hit.unit.stunned = true; break;
    case "stunAll": for (const u of foe.board) u.stunned = true; break;
    case "cleanse": me.conditions = []; break;
    case "weaken":
      if (hit) { hit.unit.atk = Math.max(0, hit.unit.atk - e.atk!); hit.unit.hp -= e.hp!; hit.unit.max -= e.hp!; }
      break;
  }
}

function playCard(state: GameState, uid: number, target?: Target) {
  const side = state.turn;
  const p = state.players[side];
  if (!canPlay(state, side, uid)) throw new Error("That card cannot be played now");
  const c = card(p.hand.find((h) => h.uid === uid)!.card);
  const targets = targetsFor(state, side, c);
  if (targets?.length && (target === undefined || !targets.includes(target))) throw new Error("Pick a legal target");

  p.energy -= c.cost;
  p.hand = p.hand.filter((h) => h.uid !== uid);
  state.events.push({ kind: "play", side, card: c.id });

  if (c.type === "unit") {
    p.board.push({
      uid: state.nextUid++, card: c.id, atk: c.atk!, hp: c.hp!, max: c.hp!, kw: [...c.kw!],
      ready: c.kw!.includes("rapid"), stunned: false,
    });
  }
  if (c.cond) {
    const foe = state.players[other(side)];
    foe.conditions = foe.conditions.filter((x) => x.card !== c.id);
    foe.conditions.push({ ...c.cond, card: c.id });
  }
  for (const e of c.fx ?? []) if (e.on === "play") apply(state, side, e, targets?.length ? target : undefined);
  clearDead(state);
}

function attack(state: GameState, uid: number, target: Target) {
  const side = state.turn;
  if (!attackTargets(state, side, uid).includes(target)) throw new Error("That attack is not allowed");
  const unit = state.players[side].board.find((u) => u.uid === uid)!;
  const power = attackOf(state, unit, side);
  unit.ready = false;
  state.events.push({ kind: "attack", side, uid, target });
  if (typeof target === "string") {
    hurtHero(state, other(side), power);
    if (unit.kw.includes("drain")) healHero(state, side, power);
  } else {
    const foe = findUnit(state, target)!;
    const back = attackOf(state, foe.unit, foe.side);
    const dealt = hurtUnit(state, foe.unit, power);
    const taken = hurtUnit(state, unit, back);
    if (dealt && unit.kw.includes("toxic")) foe.unit.hp = 0;
    if (taken && foe.unit.kw.includes("toxic")) unit.hp = 0;
    if (dealt && unit.kw.includes("drain")) healHero(state, side, dealt);
    if (taken && foe.unit.kw.includes("drain")) healHero(state, foe.side, taken);
  }
  clearDead(state);
}

export function step(prev: GameState, move: Move): GameState {
  if (prev.winner !== null) return prev;
  const state = structuredClone(prev);
  state.events = [];
  if (move.type === "play") playCard(state, move.uid, move.target);
  else if (move.type === "attack") attack(state, move.uid, move.target);
  else endTurn(state);
  return state;
}

/** Reward for a correct knowledge check: one ATP this turn. */
export function grantEnergy(prev: GameState, side: Side, n: number): GameState {
  const state = structuredClone(prev);
  state.events = [];
  state.players[side].energy = Math.min(MAX_ENERGY, state.players[side].energy + n);
  return state;
}
