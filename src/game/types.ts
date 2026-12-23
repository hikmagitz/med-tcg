export type SubjectId = "anat" | "hist" | "bioc" | "gene" | "phys" | "micr" | "neur" | "clin";
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type Keyword = "guard" | "rapid" | "shield" | "toxic" | "drain" | "regen" | "resistant";
export type EffectName =
  | "damage" | "hit" | "sweep" | "heal" | "draw" | "energy" | "grow" | "buff" | "grant"
  | "rally" | "destroy" | "stun" | "stunAll" | "cleanse" | "weaken";

export interface Effect {
  on: "play" | "death";
  do: EffectName;
  n?: number;
  atk?: number;
  hp?: number;
  max?: number;
  kw?: Keyword;
}

export interface ConditionSpec { turns: number; dmg: number; tire: number; weak: number }

export interface Card {
  id: string;
  name: string;
  subject: SubjectId;
  group: string;
  art: string;
  cost: number;
  rarity: Rarity;
  type: "unit" | "action" | "condition";
  fact: string;
  source: string;
  atk?: number;
  hp?: number;
  kw?: Keyword[];
  fx?: Effect[];
  cond?: ConditionSpec;
}

export interface Unit {
  uid: number;
  card: string;
  atk: number;
  hp: number;
  max: number;
  kw: Keyword[];
  ready: boolean;
  stunned: boolean;
}

export interface ActiveCondition extends ConditionSpec { card: string }
export interface HandCard { uid: number; card: string }

export interface Player {
  hp: number;
  energy: number;
  maxEnergy: number;
  deck: string[];
  hand: HandCard[];
  board: Unit[];
  conditions: ActiveCondition[];
  emptyDraws: number;
}

export type Side = 0 | 1;
/** A unit's uid, or the string naming a player. */
export type Target = number | "hero0" | "hero1";

export type GameEvent =
  | { kind: "play"; side: Side; card: string }
  | { kind: "attack"; side: Side; uid: number; target: Target }
  | { kind: "damage"; target: Target; n: number }
  | { kind: "heal"; target: Target; n: number }
  | { kind: "death"; side: Side; card: string }
  | { kind: "tick"; side: Side; card: string }
  | { kind: "note"; side: Side; text: string };

export interface GameState {
  players: [Player, Player];
  turn: Side;
  round: number;
  winner: Side | null;
  seed: number;
  nextUid: number;
  events: GameEvent[];
}

export type Move =
  | { type: "play"; uid: number; target?: Target }
  | { type: "attack"; uid: number; target: Target }
  | { type: "end" };
