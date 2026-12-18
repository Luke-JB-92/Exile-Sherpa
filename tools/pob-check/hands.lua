-- How much more each attack skill deals with two of the same weapon than with one: writes generated/skill-hands.json.
-- Usage (absolute script path): python tools/pob-check/run.py "$PWD/tools/pob-check/hands.lua" OUT_FILE=packages/data/generated/skill-hands.json
local function build(skill, weapon, two)
  MAIN_OBJECT.main:SetMode("BUILD", false, "hands", string.format([[<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2><Build level="60" targetVersion="0_1" className="Warrior" ascendClassName="None" mainSocketGroup="1" characterLevelAutoMode="false"></Build>
<Tree activeSpec="1"><Spec title="t" treeVersion="1_0" classId="6" ascendClassId="0" nodes=""></Spec></Tree>
<Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" slot="" label="m" mainActiveSkill="1"><Gem nameSpec="%s" level="12" quality="0" enabled="true" count="1" enableGlobal1="true" enableGlobal2="true"/></Skill></SkillSet></Skills>
<Items activeItemSet="1"><Item id="1">
Rarity: RARE
Test
%s
Implicits: 0
200%% increased Physical Damage
Adds 10 to 10 Physical Damage
</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/>%s</ItemSet></Items></PathOfBuilding2>]], skill, weapon, two and '<Slot name="Weapon 2" itemId="1"/>' or ""))
  for _ = 1, 3 do MAIN_OBJECT:OnFrame() end
  local b = MAIN_OBJECT.main.modes["BUILD"]
  local o = b.calcsTab.mainOutput
  return (o.TotalDPS or 0) > 0 and o.TotalDPS or o.AverageDamage or 0, b.data
end
local _, data = build("Boneshatter", "Wooden Club")
-- Spears only go in the main hand, so their skills never use two weapons.
local types, base = { "One Hand Mace", "One Hand Sword", "One Hand Axe", "Dagger", "Claw", "Flail" }, {}
for _, b in pairs(data.itemBases) do
  if b.weapon and b.name and not b.hidden and (not base[b.type] or b.name < base[b.type]) then base[b.type] = b.name end
end
local names, list = {}, {}
for _, g in pairs(data.gems) do
  local e = g.grantedEffect
  if e and not e.support and e.weaponTypes and e.skillTypes[SkillType.Attack] and not names[g.name] then
    for _, t in ipairs(types) do
      if e.weaponTypes[t] and base[t] then names[g.name] = base[t] list[#list + 1] = g.name break end
    end
  end
end
table.sort(list)
local rows = {}
for _, n in ipairs(list) do
  local two, one = build(n, names[n], true), build(n, names[n], false)
  local r = one > 0 and two / one or 1
  if math.abs(r - 1) > 0.02 then rows[#rows + 1] = string.format("%q:%.2f", n, r) end
end
assert(#rows > 15, "too few skills differ: did the test weapons load?")
local out = assert(io.open(OUT_FILE, "wb"))
out:write('{"source":"Measured with Path of Building Community (PoE2), MIT licence","dualWield":{', table.concat(rows, ","), "}}\n")
out:close()
