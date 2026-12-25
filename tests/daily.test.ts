import { describe, expect, it } from "vitest";
import { dayOf, packOffer } from "../src/game/packs";
import { payForPack, readSave } from "../src/lib/store";

const save = (over: object) => readSave({ version: 1, credits: 250, freePacks: 1, ...over })!;

describe("daily free pack", () => {
  it("names days by the player's own clock", () => {
    expect(dayOf(new Date(2026, 0, 5, 0, 0))).toBe("2026-01-05");
    expect(dayOf(new Date(2026, 11, 25, 23, 59))).toBe("2026-12-25");
  });
  it("gives one pack a day, before other free packs and credits are used", () => {
    let s = save({});
    expect(packOffer(s, "2026-12-25")).toBe("daily");
    s = payForPack(s, "2026-12-25");
    expect(s).toMatchObject({ dailyPack: "2026-12-25", freePacks: 1, credits: 250 });
    expect(packOffer(s, "2026-12-25")).toBe("free");
    s = payForPack(s, "2026-12-25");
    expect(s).toMatchObject({ freePacks: 0, credits: 250 });
    expect(packOffer(s, "2026-12-25")).toBe("credits");
    s = payForPack(s, "2026-12-25");
    expect(s.credits).toBe(150);
    expect(packOffer(s, "2026-12-26")).toBe("daily");
  });
  it("does not save up missed days or give a pack for turning the clock back", () => {
    const s = payForPack(save({ freePacks: 0, credits: 0, dailyPack: "2026-12-20" }), "2026-12-25");
    expect(packOffer(s, "2026-12-25")).toBeNull();
    expect(packOffer(s, "2026-12-24")).toBeNull();
    expect(packOffer(s, "2027-01-01")).toBe("daily");
  });
  it("gives players with an older save their first daily pack, and keeps the day after that", () => {
    expect(save({}).dailyPack).toBe("");
    expect(save({ dailyPack: "2026-12-25" }).dailyPack).toBe("2026-12-25");
  });
});
