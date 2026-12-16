# Gem metadata id -> display name, and skill name -> gem tags (attack, projectile, cold, ...),
# from Path of Building PoE2 (MIT), src/Data/Gems.lua.
# Usage: python scripts/extract_gems.py <PathOfBuilding-PoE2>/src/Data/Gems.lua packages/data/generated
# Keys are the last path segment of both the table key and gameId, because Maxroll
# .build files use the game ids ("Metadata/Items/Gem/SupportGemRageThree").
import re, sys, json, os
src, out = sys.argv[1], sys.argv[2]
lua = open(src, encoding='utf-8').read()
gems = {}
for m in re.finditer(r'\["(Metadata/Items/Gems?/[^"]+)"\] = \{\n\t\tname = "([^"]+)",[^\[]*?gameId = "([^"]+)"', lua, re.S):
    for k in (m.group(1), m.group(3)):
        gems.setdefault(k.split('/')[-1], m.group(2))
SKIP = {'grants_active_skill', 'repeatable', 'strength', 'dexterity', 'intelligence', 'support', 'low_max_level'}
tags = {}
for m in re.finditer(r'\n\t\["Metadata/Items/Gems?/SkillGem[^"]+"\] = \{\n\t\tname = "([^"]+)",.*?\n\t\ttags = \{([^}]*)\}', lua, re.S):
    tags.setdefault(m.group(1), sorted(t for t in re.findall(r'(\w+) = true', m.group(2)) if t not in SKIP))
json.dump({'source': 'Path of Building Community (PoE2), MIT licence; gem data (c) Grinding Gear Games', 'gems': gems, 'tags': tags},
          open(os.path.join(out, 'gems.json'), 'w', encoding='utf-8'), separators=(',', ':'), sort_keys=True, ensure_ascii=False)
print(len(gems), 'gems', len(tags), 'skills with tags')
