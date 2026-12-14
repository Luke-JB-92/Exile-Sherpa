# Gem metadata id -> display name, from Path of Building PoE2 (MIT), src/Data/Gems.lua.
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
json.dump({'source': 'Path of Building Community (PoE2), MIT licence; gem data (c) Grinding Gear Games', 'gems': gems},
          open(os.path.join(out, 'gems.json'), 'w', encoding='utf-8'), separators=(',', ':'), sort_keys=True, ensure_ascii=False)
print(len(gems))
