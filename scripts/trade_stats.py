import json,sys,re
src,dst=sys.argv[1],sys.argv[2]
out={}; pseudo={}
for line in open(src):
  top=json.loads(line)
  for d in (top['stats'] if 'stats' in top else [top]):
    ids=(d.get('trade') or {}).get('ids') or {}
    for m in d.get('matchers',[]):
        if m.get('negate'): continue
        s=m['string'].lstrip('+').strip()
        s=re.sub(r'^\+','',s)
        e={}
        for k in ('explicit','implicit','pseudo'):
            if k in ids: e[k]=ids[k][0]
        if e and s not in out: out[s]=e
        # Same wording, second id: one is for mods local to the item (armour's own evasion), the other for the rest.
        elif e.get('explicit') and out[s].get('explicit') not in (None,e['explicit']): out[s].setdefault('alt',e['explicit'])
json.dump(out,open(dst,'w'),separators=(',',':'),sort_keys=True)
print(len(out))
for k in ['# to maximum Energy Shield','#% increased Movement Speed','# to Spirit','# to all Attributes','#% increased maximum Life']:
    print(k,out.get(k))
print([k for k in out if 'pseudo' in out[k]][:30])
