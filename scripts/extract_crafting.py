# Crafting data from Path of Building PoE2 (MIT; item data (c) Grinding Gear Games):
# explicit mods (gear and jewels) with prefix/suffix, mod level (tier ladder) and the base tags they roll on, the 82 essences,
# and the tags of every base. Usage: python scripts/extract_crafting.py <PoB folder> packages/data/generated/crafting.json
import re,sys,json,os
pob=sys.argv[1]; out=sys.argv[2]
src=os.path.join(pob,'src') if os.path.isdir(os.path.join(pob,'src')) else pob
data=os.path.join(src,'Data')
LINE=re.compile(r'^\t\["([^"]+)"\] = \{ (.*) \},?$')
def strings(body):
    # stat lines: the quoted strings before statOrder, after affix = "..."
    head=body.split('statOrder')[0]
    head=re.sub(r'(type|affix) = "[^"]*",','',head)
    return re.findall(r'"((?:[^"\\]|\\.)*)"',head)
def parse(f):
    mods={}
    for l in open(os.path.join(data,f),encoding='utf-8'):
        m=LINE.match(l.rstrip('\n'))
        if not m: continue
        mid,body=m.groups()
        t=re.search(r'type = "(\w+)"',body); a=re.search(r'affix = "([^"]*)"',body)
        lv=re.search(r'level = (\d+)',body); g=re.search(r'group = "([^"]*)"',body)
        keys=re.findall(r'"([^"]+)"',(re.search(r'weightKey = \{([^}]*)\}',body) or ['',''])[1])
        vals=[int(v) for v in re.findall(r'\d+',(re.search(r'weightVal = \{([^}]*)\}',body) or ['',''])[1])]
        mods[mid]={'t':t.group(1) if t else None,'a':a.group(1) if a else '','l':int(lv.group(1)) if lv else 1,
                   'g':g.group(1) if g else mid,'x':strings(body),'k':[k if v>0 else '!'+k for k,v in zip(keys,vals) if k!='default']}
    return mods
items=parse('ModItem.lua'); excl=parse('ModItemExclusive.lua')
# jewel mods roll on base tags strjewel / dexjewel / intjewel (Ruby, Emerald, Sapphire) and *_radius_jewel (Time-Lost)
jewels=parse('ModJewel.lua')
mods=[[('P' if m['t']=='Prefix' else 'S'),m['a'],m['l'],m['g'],m['x'],m['k']] for m in [*items.values(),*jewels.values()] if m['t'] in('Prefix','Suffix') and any(k[0]!='!' for k in m['k'])]
ess=[]
for l in open(os.path.join(data,'Essence.lua'),encoding='utf-8'):
    m=re.search(r'name = "([^"]+)", type = "([^"]+)", tierLevel = (\d+), mods = \{(.*)\}, \},',l)
    if not m: continue
    per={}
    for cls,mid in re.findall(r'\["([^"]+)"\] = "([^"]+)"',m.group(4)):
        mm=items.get(mid) or excl.get(mid)
        if mm: per[cls]=mm['x']
    ess.append([m.group(1),int(m.group(3)),per])
tags={}
bd=os.path.join(data,'Bases')
for f in sorted(os.listdir(bd)):
    s=open(os.path.join(bd,f),encoding='utf-8').read()
    for m in re.finditer(r'itemBases\["([^"]+)"\] = \{(.*?)\n\}',s,re.S):
        tg=re.search(r'\n\ttags = \{([^}]*)\}',m.group(2)); nm=re.search(r'\n\tname = "([^"]+)"',m.group(2))
        if tg and nm and 'hidden = true' not in m.group(2): tags[nm.group(1)]=[t for t in re.findall(r'(\w+) = true',tg.group(1)) if t!='default' and not t.endswith('_basetype')]
json.dump({'source':'Path of Building Community (PoE2), MIT licence; item data (c) Grinding Gear Games','mods':mods,'essences':ess,'baseTags':tags},open(out,'w',encoding='utf-8'),separators=(',',':'))
print(len(mods),'mods',len(ess),'essences',len(tags),'bases')
