# Active skill name -> weapon types it needs, from Path of Building PoE2 (MIT), src/Data/Skills/act_*.lua.
# Usage: python scripts/extract_skill_weapons.py "<PoB PoE2 Data folder>" packages/data/generated/skill-weapons.json
# Weapon type names match PoB base "type" values (Bow, Crossbow, One Hand Mace, Staff, ...).
import re, sys, json, os, glob
src, out = sys.argv[1], sys.argv[2]
skills = {}
for path in sorted(glob.glob(os.path.join(src, "Skills", "act_*.lua"))):
    text = open(path, encoding="utf-8").read()
    for block in re.split(r'\nskills\["', text)[1:]:
        name = re.search(r'\n\tname = "([^"]+)"', block)
        wt = re.search(r'\n\tweaponTypes = \{(.*?)\n\t\}', block, re.S)
        if name and wt:
            types = sorted(set(re.findall(r'\["([^"]+)"\] = true', wt.group(1))))
            prev = skills.get(name.group(1), [])
            skills[name.group(1)] = sorted(set(prev) | set(types))
assert skills.get("Lightning Arrow") == ["Bow"], skills.get("Lightning Arrow")
json.dump({"source": "Path of Building Community (PoE2), MIT licence", "skills": skills}, open(out, "w", encoding="utf-8"), indent=0, sort_keys=True)
print(len(skills), "skills with weapon types")
