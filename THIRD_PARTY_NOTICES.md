# Third-party notices

Exile's Augury is a fan-made tool. It is not affiliated with or endorsed by
Grinding Gear Games. Path of Exile and Path of Exile 2 are trademarks of
Grinding Gear Games. Game data is (c) Grinding Gear Games.

## Data

### Path of Building Community (PoE2)
https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2
Used for: passive tree ascendancy/notable node ids (tree 1_0) and item base
names/types, extracted into packages/data/generated/{tree,bases}.json by
scripts/extract_pob.py, and gem names (src/Data/Gems.lua), extracted into
packages/data/generated/gems.json by scripts/extract_gems.py, and the passive tree
layout (node positions, kinds, names, links) for the Tree tab map, extracted into
packages/data/generated/tree-map.json by scripts/extract_tree_map.py. Skill weapon types, damage per level and shield damage are
extracted into packages/data/generated/skill-{weapons,levels}.json by
scripts/extract_skill_weapons.py, and second-weapon damage is measured into
skill-hands.json by tools/pob-check/hands.lua. No PoB code is included.

Path of Building Community:

*******************************************************************************

Copyright (c) 2016 David Gowor

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE

### NeverSink's loot filter for PoE2
https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2
Used for: the base loot filter. The 1-REGULAR, 2-SEMI-STRICT, 3-STRICT and
4-VERY-STRICT filters (commit 8d52bb0) ship unchanged in
apps/desktop/src/main/neversink-*.filter.txt. Exile's Augury writes its own blocks
into ExilesAugury.filter, followed by these filters, each limited to a range of area
levels (an AreaLevel line added per block, comments and blocks outside the range
left out). Full licence in licenses/MIT-NeverSink.txt.

MIT License

Copyright (c) 2026 NeverSink

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Exiled Exchange 2
https://github.com/Kvan7/Exiled-Exchange-2
Used for: the mapping of mod text to pathofexile.com trade stat ids,
extracted into packages/data/generated/trade-stats.json by
scripts/trade_stats.py, and the item picture links (base types and uniques)
extracted into packages/data/generated/icons.json by scripts/item_icons.py.
The pictures themselves belong to Grinding Gear Games and are loaded from
their public image server (web.poecdn.com); none are bundled. Its Client.txt and item text documentation were used
as a format reference; the parsers here are written from scratch.

MIT License

Copyright (c) 2020 Alexander Drozdov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### uiohook-napi and libuiohook (key listener)
https://github.com/SnosMe/uiohook-napi (MIT) and https://github.com/kwhat/libuiohook (LGPL-3.0-or-later)
Used for: noticing when you press Ctrl+C, so the clipboard is read once per
key press. It only listens; it sends no input. The compiled library ships
unmodified as a separate file, `resources/app.asar.unpacked/dist/prebuilds/win32-x64/uiohook-napi.node`,
which you may replace with your own build of the same version (LGPL section 4).
Sources: https://github.com/SnosMe/uiohook-napi/tree/v1.5.5
The LGPL-3.0 and GPL-3.0 texts are in `licenses/` next to this file.

MIT License

Copyright (c) 2020 Alexander Drozdov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Path of Levelling 2
https://github.com/Kami-Guru/path-of-levelling-2 (MIT)
Used as a reference for Client.txt line formats and default log paths. No code copied.

### poe.ninja
https://poe.ninja — item and currency prices are fetched at runtime from the
public PoE2 economy API, cached, and at most once per endpoint per 10 minutes.

### Campaign bonus list
Compiled in our own words from public community guides: poe-vault.com (PoE2 0.4/0.5), updated to 1.0 (six acts) from outputlag.com's 1.0 checklist. Only the facts (which reward is where) are used.

## Runtime libraries (bundled)

- React, react-dom — MIT, (c) Meta Platforms, Inc. and affiliates
- fast-xml-parser — MIT, (c) Amit Kumar Gupta
- fflate — MIT, (c) Arjun Barrett
- electron-updater and its dependencies (builder-util-runtime, js-yaml, semver, lazy-val, fs-extra and others) — MIT (js-yaml MIT, semver ISC), (c) electron-builder contributors and their authors
- Electron — MIT, (c) Electron contributors; Chromium licences are in LICENSES.chromium.html next to the executable
- Marcellus and Marcellus SC (Astigmatic) and Alegreya Sans (The Alegreya Sans Project Authors) fonts — SIL Open Font License 1.1, bundled via @fontsource; licence texts in `licenses/OFL-1.1-*.txt`
