import re,json,gzip,base64,hashlib,collections,shutil
src='/mnt/user-data/uploads/world-dominion-map-v8.html';h=open(src).read()
D=json.loads(gzip.decompress(base64.b64decode(re.search(r"atob\('(H4sI[^']+)'",h).group(1))))
A=[]
for e in D['a']:
    x,y=e[0],e[1];o=[[x/100,y/100]]
    for i in range(2,len(e),2): x+=e[i];y+=e[i+1];o.append([x/100,y/100])
    A.append(o)
def ring(r):
    o=[]
    for s in r:
        a=A[~s][::-1] if s<0 else A[s];o+=a[1:] if o else a
    if o and o[0]!=o[-1]:o.append(o[0])
    return o
def dump(n,o):json.dump(o,open('wd/data/'+n,'w'),ensure_ascii=False,separators=(',',':'))
prov=[];by=collections.defaultdict(list);empty=[];short=0
for i,c,ar,en,R in D['p']:
    rs=[ring(r) for r in R];ok=[r for r in rs if len(r)>=4];short+=len(rs)-len(ok)
    if not ok:empty.append(i)
    g={"type":"MultiPolygon","coordinates":[[r] for r in ok]} if ok else None
    by[c]+=[[r] for r in ok]
    prov.append({"type":"Feature","id":i,"properties":{"countryId":c,"name_ar":ar,"name_en":en},"geometry":g})
FC=lambda f:{"type":"FeatureCollection","features":f}
dump('provinces.geojson',FC(prov))
# countries: grouped province rings, not dissolved
dump('countries.geojson',FC([{"type":"Feature","id":c,"properties":{"iso2":v[0],"name_en":v[1]},"geometry":{"type":"MultiPolygon","coordinates":by[c]} if by[c] else None} for c,v in D['c'].items()]))
cities=[];caps=[]
for n,(lo,la,ar,en,rank,cap,c) in enumerate(D['t']):
    cid=f"CITY-{n:05d}";cities.append({"type":"Feature","id":cid,"properties":{"countryId":c,"name_ar":ar,"name_en":en,"rank":rank,"capital":bool(cap)},"geometry":{"type":"Point","coordinates":[lo,la]}})
    if cap:caps.append({"cityId":cid,"countryId":c,"name_en":en})
dump('cities.geojson',FC(cities));dump('capitals.json',caps)
badc=sum(t[6] not in D['c'] for t in D['t']);badxy=sum(not(-180<=t[0]<=180 and -90<=t[1]<=90) for t in D['t'])
nocap=[c for c in D['c'] if c not in {x['countryId'] for x in caps}]
dump('source_manifest.json',{"derivedFrom":"world-dominion-map-v8.html","sha256":hashlib.sha256(h.encode()).hexdigest(),"originalSources":"not recorded in the V8 file; licences unverified"})
# app patches
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("history.push({...S.owners})","snap()")
h,k=re.subn(r"\$\('un'\)\.onclick=.*",lambda m:"$('un').onclick=()=>step(history,future);",h);assert k==1
rep("$('col').onchange=e=>{if(!sel)return;","$('col').onchange=e=>{if(!sel)return;snap();")
rep("S=n;save();","snap();S=n;names();save();")
rep("index();if(EN)",r"""const future=[],CN0={...CN},state=()=>JSON.stringify(S),snap=()=>{history.push(state());future.length=0};
function names(){for(const c in CN)if(!(c in CN0))delete CN[c];Object.assign(CN,CN0,S.names||{});const v=$('own').value;$('own').replaceChildren(...Object.keys(CN).sort((a,b)=>CN[a].localeCompare(CN[b])).map(c=>new Option(CN[c],c)));if(CN[v])$('own').value=v}
function step(a,b){if(!a.length)return;b.push(state());S=JSON.parse(a.pop());names();save();borders();show();paint()}
const btn=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;$('un').after(b)};
btn(tr('إعادة','Redo'),()=>step(future,history));
btn(tr('تسمية الدولة','Rename country'),()=>{if(!sel)return;const c=own(sel),n=prompt(tr('الاسم الجديد','New name'),CN[c])?.trim();if(!n)return;snap();(S.names||={})[c]=n;names();save();show();paint()});
btn(tr('دولة جديدة (انفصال)','New country (split)'),()=>{if(!sel)return;const n=prompt(tr('اسم الدولة الجديدة','New country name'))?.trim();if(!n)return;snap();const c='X'+Date.now().toString(36);(S.names||={})[c]=n;S.colors[c]='#d4a24c';S.owners[sel.id]=c;names();save();borders();show();paint()});
names();
index();if(EN)""")
open('wd/world-dominion-map.html','w').write(h)
R=f"""# Audit (measured)
- countries {len(D['c'])}, provinces {len(prov)}, cities {len(cities)}, capital entries {len(caps)}, arcs {len(A)}
- duplicate province IDs {len(prov)-len({p['id'] for p in prov})}; provinces without usable geometry {len(empty)}; degenerate rings skipped in export {short}
- cities with unknown country {badc}; bad coordinates {badxy}; countries without capital {len(nocap)}: {', '.join(nocap)}
- self-intersection validity: not checked
- city IDs are generated from row order; countries.geojson groups province polygons (not dissolved); ADM level per feature is not recorded
"""
open('wd/docs/AUDIT.md','w').write(R+"\nEmpty-geometry province IDs: "+', '.join(empty)+"\n")
shutil.rmtree('wd/flags');print(R)
