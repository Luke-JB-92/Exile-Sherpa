"""Passive tree layout for the app's mini map: node positions, kinds, names and links.
From Path of Building Community (PoE2), MIT licence: TreeData/1_0/tree.lua.
Usage: python scripts/extract_tree_map.py <PoB checkout or install folder> packages/data/generated
"""
import json, math, os, re, sys

pob, out = sys.argv[1], sys.argv[2]
src = os.path.join(pob, 'src') if os.path.isdir(os.path.join(pob, 'src')) else pob
lines = open(os.path.join(src, 'TreeData/1_0/tree.lua'), encoding='utf-8').read().split('\n')

def section(name, depth=1):
    """Lines of a top-level (depth 1) or constants (depth 2) table, without its braces."""
    head = '\t' * depth + name + '={'
    i = lines.index(head)
    end = next(j for j in range(i + 1, len(lines)) if re.match('^' + '\t' * depth + r'\},?$', lines[j]))
    return lines[i + 1:end]

# orbit radii and the angle of each orbit slot
radii = [float(m.group(1)) for l in section('orbitRadii', 2) if (m := re.match(r'^\t\t\t\[\d+\]=([\d.]+),?$', l))]
angles, cur = [], None
for l in section('orbitAnglesByOrbit', 2):
    if re.match(r'^\t\t\t\[\d+\]=\{$', l): cur = []; angles.append(cur)
    elif (m := re.match(r'^\t\t\t\t\[\d+\]=([-\d.e]+),?$', l)): cur.append(float(m.group(1)))

groups, g = {}, None
for l in section('groups'):
    if (m := re.match(r'^\t\t\[(\d+)\]=\{$', l)): g = groups.setdefault(int(m.group(1)), {})
    elif (m := re.match(r'^\t\t\t([xy])=([-\d.]+),?$', l)): g[m.group(1)] = float(m.group(2))

nodes, n = {}, None
for l in section('nodes'):
    if (m := re.match(r'^\t\t\[(\d+)\]=\{$', l)): n = nodes.setdefault(int(m.group(1)), {'links': []}); continue
    if n is None: continue
    if (m := re.match(r'^\t\t\t(\w+)=(.*?),?$', l)):
        k, v = m.groups()
        if k in ('group', 'orbit', 'orbitIndex'): n[k] = int(v)
        elif k in ('name', 'ascendancyName'): n[k] = json.loads(v)
        elif k in ('isNotable', 'isKeystone', 'isJewelSocket'): n[k] = v == 'true'
        elif k == 'classesStart': n['start'] = True
    elif (m := re.match(r'^\t\t\t\t\tid=(\d+),?$', l)): n['links'].append(int(m.group(1)))

out_nodes, edges = {}, set()
for i, n in nodes.items():
    if 'ascendancyName' in n or 'group' not in n or n['group'] not in groups: continue  # ascendancy trees sit apart
    gr = groups[n['group']]
    o, k = n.get('orbit', 0), n.get('orbitIndex', 0)
    a = angles[o][k] if o < len(angles) and k < len(angles[o]) else 0
    x, y = gr['x'] + math.sin(a) * radii[o], gr['y'] - math.cos(a) * radii[o]
    kind = 4 if n.get('start') else 2 if n.get('isKeystone') else 1 if n.get('isNotable') else 3 if n.get('isJewelSocket') else 0
    out_nodes[i] = [round(x), round(y), kind, n.get('name', '')]
for i, n in nodes.items():
    for j in n['links']:
        if i in out_nodes and j in out_nodes: edges.add((min(i, j), max(i, j)))

json.dump({'source': 'Path of Building Community (PoE2), MIT licence; tree 1_0',
           'kinds': 'x, y, kind (0 small, 1 notable, 2 keystone, 3 jewel socket, 4 class start), name',
           'nodes': out_nodes, 'edges': sorted(edges)},
          open(os.path.join(out, 'tree-map.json'), 'w'), separators=(',', ':'))
print(len(out_nodes), 'nodes', len(edges), 'edges')
