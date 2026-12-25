import json,zipfile,re,base64,collections
exec(open('ne.py').read().split('def dump')[0])
pse=next(pt for a,t,pt in shp('ne_10m_admin_0_countries') if a.get('adm0_a3')=='PSX' or a.get('iso_a2')=='PS' or a.get('name')=='Palestine')
def inside(x,y):
    t=False
    for r in pse:
        for (a,b),(c,d) in zip(r,r[1:]):
            if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a:t=not t
    return t
ids=[];was=collections.Counter()
for f in json.load(open('wd/data/provinces.geojson'))['features']:
    g=f['geometry']
    if not g:continue
    p=[q for poly in g['coordinates'] for q in poly[0][:-1]]
    if max(q[0] for q in p)-min(q[0] for q in p)>2:continue
    if sum(inside(*q) for q in p)/len(p)>0.6 or inside(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)):
        ids.append(f['id']);was[f['properties']['countryId']]+=1;print(f['properties']['name_en'],end='; ')
print('\n',len(ids),was)
h=open('wd/world-dominion-map.html').read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("let g=main;","{const I=new Set("+json.dumps(ids)+");D.c.PSE=['PS','Palestine'];for(const p of D.p)if(I.has(p[0]))p[1]='PSE';const R="+json.dumps(pse)+";for(const t of D.t){let n=false;for(const r of R)for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[c,d]=r[j];if((b>t[1])!==(d>t[1])&&t[0]<(c-a)*(t[1]-b)/(d-b)+a)n=!n}if(n)t[6]='PSE'}}\nlet g=main;")
rep("CN[c]=n}","CN[c]=c==='PSE'?(EN?'Palestine':'فلسطين'):n}")
z=zipfile.ZipFile('WORLD-DOMINION-COMPLETE-FLAGS.zip');s=zipfile.ZipFile('a.zip');svg=s.read(next(n for n in s.namelist() if n.endswith('flags/4x3/ps.svg')))
open('wd/flags/ps.svg','wb').write(svg)
rep('const FL={','const FL={"PSE":"data:image/svg+xml;base64,'+base64.b64encode(svg.replace(b'<svg ',b'<svg width="64" height="48" ',1)).decode()+'",')
P=json.load(open('wd/data/power_plants.geojson'))['features'];cap=collections.defaultdict(collections.Counter)
for f in P:
    q=f['properties'];c={'KOS':'XKX'}.get(q['countryId'],q['countryId']);cap[c][q['fuel']]+=q['capacity_mw']
db=json.load(open('wd/data/countries_db.json'))
db['PSE']={"iso2":"PS","name":"Palestine","capital":None,"continent":"Asia","currency":None,"languages":"ar","area_km2_computed":None,"government":None,"military":None}
for c in('PSE','XKX'):
    if c in cap:db[c]['power']=f"{round(sum(cap[c].values()))} MW ("+'، '.join(f"{k} {round(n)}" for k,n in cap[c].most_common(4))+")"
json.dump(db,open('wd/data/countries_db.json','w'),ensure_ascii=False)
h,n=re.subn(r'const DB=\{.*?\},sim=\(\)=>',lambda m:'const DB='+json.dumps(db,ensure_ascii=False)+',sim=()=>',h,count=1,flags=re.S);assert n==1
open('wd/world-dominion-map.html','w').write(h)
