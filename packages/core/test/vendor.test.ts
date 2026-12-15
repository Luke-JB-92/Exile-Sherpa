import { describe, expect, it } from "vitest";
import { searchFragment, vendorSearch, type DollSlot } from "../src/index.js";

const slot = (wants: DollSlot["wants"]): DollSlot => ({ slot: "Boots", state: "mods", short: "", item: "", bars: [], checks: [], wants });

describe("vendor search", () => {
  it("shortens mod templates", () => {
    expect(searchFragment("#% increased Movement Speed")).toBe("move.*sp");
    expect(searchFragment("+# to Level of all Projectile Skills")).toBe("proj.*sk");
    expect(searchFragment("Adds # to # Cold Damage")).toBe("cold d");
    expect(searchFragment("+#% to Cold Resistance")).toBe("cold res");
    expect(searchFragment("#% total Resistance")).toBe("resist");
    expect(searchFragment("#% increased Attack Speed")).toBe("atta.*spe");
    expect(searchFragment("+# to Accuracy Rating")).toBe("accu.*rat");
  });
  it("key: survival first, then required mods; levelling adds optional and merges resistances", () => {
    const doll = [
      slot([{ stat: "coldRes", required: true }, { template: "#% increased Movement Speed", required: true }]),
      slot([{ template: "+# to Level of all Projectile Skills", required: true }, { template: "#% increased Attack Speed", required: false }]),
    ];
    const s = vendorSearch(doll);
    expect(s.key).toBe('"cold res|move.*sp|proj.*sk"');
    expect(s.levelling).toBe('"resist|move.*sp|max.*life|proj.*sk|atta.*spe"');
  });
  it("keeps within the length limit by whole fragments; nothing missing gives no search", () => {
    const doll = [slot([{ stat: "coldRes", required: true }, { stat: "fireRes", required: true }])];
    expect(vendorSearch(doll, 16).key).toBe('"cold res"');
    expect(vendorSearch([slot([])]).key).toBe("");
  });
});
