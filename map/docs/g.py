import json,zipfile,math,collections,re,base64,gzip
exec(open('build.py').read().split('def ring')[0])
from babel.core import get_global as G
cj={c['code'].upper():c for c in json.loads(zipfile.ZipFile('a.zip').read([n for n in zipfile.ZipFile('a.zip').namelist() if n.endswith('country.json')][0]))}
of=collections.defaultdict(collections.Counter);bad=[]
def cross(r):
    S=sorted((min(a[0],b[0]),max(a[0],b[0]),i,a,b) for i,(a,b) in enumerate(zip(r,r[1:])));n=len(S)
    o=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for k,(x0,x1,i,a,b) in enumerate(S):
        for y0,y1,j,c,d in S[k+1:]:
            if y0>x1:break
            if abs(i-j) in(0,1,n-1):continue
            if o(a,b,c)*o(a,b,d)<0 and o(c,d,a)*o(c,d,b)<0:return True
    return False
for pid,c,ar,en,R in D['p']:
    for r in R:
        o=[]
        for s in r:
            j=~s if s<0 else s;of[c][j]+=1;a=A[j][::-1] if s<0 else A[j];o+=a[1:] if o else a
        if len(o)>3 and cross(o):bad.append(pid);break
feats=[];db={};openc=0
for c,(iso,name) in D['c'].items():
    E_=[j for j,n in of[c].items() if n==1];ends=collections.defaultdict(list)
    for j in E_:
        for p in (A[j][0],A[j][-1]):ends[tuple(p)].append(j)
    used=set();rings=[]
    for j in E_:
        if j in used:continue
        used.add(j);r=list(A[j])
        while r[0]!=r[-1]:
            k=next((k for k in ends[tuple(r[-1])] if k not in used),None)
            if k is None:openc+=1;break
            used.add(k);a=A[k] if A[k][0]==r[-1] else A[k][::-1];r+=a[1:]
        if r[0]==r[-1] and len(r)>3:rings.append(r)
    area=0
    # spherical area, holes subtracted by containment parity
    def inside(p,q):
        x,y=p;t=False
        for (a,b),(d,e) in zip(q,q[1:]):
            if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a:t=not t
        return t
    bx=[(min(x for x,y in q),max(x for x,y in q),min(y for x,y in q),max(y for x,y in q)) for q in rings]
    polys=collections.defaultdict(list);depth=[]
    for i,r in enumerate(rings):
        par=[k for k,q in enumerate(rings) if k!=i and bx[k][0]<=bx[i][0] and bx[k][1]>=bx[i][1] and bx[k][2]<=bx[i][2] and bx[k][3]>=bx[i][3] and inside(r[1],q)]
        depth.append(par)
    for i,r in enumerate(rings):
        a=abs(sum(math.radians(d-a)*(2+math.sin(math.radians(b))+math.sin(math.radians(e))) for (a,b),(d,e) in zip(r,r[1:])))*6371**2/2
        if len(depth[i])%2==0:polys[i].insert(0,r);area+=a
        else:polys[max(depth[i],key=lambda k:len(depth[k]))].append(r);area-=a
    feats.append({"type":"Feature","id":c,"properties":{"iso2":iso,"name_en":name},"geometry":{"type":"MultiPolygon","coordinates":list(polys.values())} if polys else None})
    cur=[x[0] for x in G('territory_currencies').get(iso,[]) if x[2] is None and x[3]]
    db[c]={"iso2":iso or None,"name":name,"capital":cj.get(iso,{}).get('capital') or None,"continent":cj.get(iso,{}).get('continent'),"currency":', '.join(cur) or None,"languages":', '.join(k for k,v in G('territory_languages').get(iso,{}).items() if v.get('official_status')) or None,"area_km2_computed":round(area) if area>0 else None,"government":None,"military":None}
def dump(p,o):json.dump(o,open(p,'w'),ensure_ascii=False,separators=(',',':'))
dump('wd/data/countries.geojson',{"type":"FeatureCollection","features":feats});dump('wd/data/countries_db.json',db)
open('wd/docs/GEOMETRY.md','w').write(f"Rings with proper self-crossing: {len(bad)} provinces (not repaired). Unclosed boundary chains after dissolve: {openc}. Dissolve removes shared arcs only; overlapping duplicate polygons are not merged.\n"+', '.join(bad))
print('selfx',len(bad),'open',openc,'nocap',sum(not v['capital'] for v in db.values()))
js=r"""const DB=__DB__,sim=()=>(S.sim||={data:{},rel:{},status:{},marks:[],cities:[]});let arm=null,half=null;
const bar=document.createElement('div');bar.style.cssText='position:absolute;bottom:6px;left:6px;right:6px;display:flex;gap:4px;overflow:auto;direction:rtl';document.querySelector('main').append(bar);
const add=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.style.whiteSpace='nowrap';b.onclick=f;bar.append(b)};
const edit=(f)=>{snap();f(sim());save();stale();paint()},ask=(m,d='')=>prompt(m,d)?.trim(),need=()=>sel?own(sel):(alert('اختر مقاطعة أولاً'),null);
add('معلومات الدولة',()=>{const c=need();if(!c)return;const d=DB[c]||{},u=sim().data[c]||{},st=ST['country:'+c]||{},v=(k,x)=>u[k]??x??'غير متوفر';alert([CN[c],'ISO: '+v('iso',d.iso2),'العاصمة: '+v('capital',d.capital),'القارة: '+v('continent',d.continent),'العملة: '+v('currency',d.currency),'اللغات الرسمية: '+v('languages',d.languages),'المساحة كم² (محسوبة): '+v('area',d.area_km2_computed),'السكان: '+v('population',st.population),'الناتج المحلي: '+v('gdp',st.gdp),'الموارد: '+v('resources'),'الحكومة: '+v('government'),'الجيش: '+v('military')].join('\n'))});
for(const[k,t]of[['population','السكان'],['gdp','الاقتصاد'],['resources','الموارد']])add('تعديل '+t,()=>{const c=need();if(!c)return;const n=ask(t+' (محاكاة)',sim().data[c]?.[k]||'');if(n!=null)edit(s=>(s.data[c]||={})[k]=n)});
add('حالة المقاطعة',()=>{if(!need())return;const n=ask('1 متنازع عليها، 2 ذاتية الحكم، 0 عادية');if(['0','1','2'].includes(n))edit(s=>+n?s.status[sel.id]=+n:delete s.status[sel.id])});
add('دبلوماسية',()=>{const a=need(),b=$('own').value;if(!a||a===b)return alert('اختر مقاطعة ثم دولة أخرى من القائمة');const n=ask('1 تحالف، 2 صداقة، 3 حياد، 4 تنافس، 5 عقوبات، 6 حرب');if(/^[1-6]$/.test(n))edit(s=>s.rel[[a,b].sort().join()]=+n)});
const K={port:['ميناء','⚓'],air:['مطار','✈'],road:['طريق',''],rail:['سكة',''],oil:['نفط','ن'],gas:['غاز','غ'],coal:['فحم','ف'],elec:['كهرباء','ك'],city:['مدينة','●']};
for(const k in K)add('+ '+K[k][0],()=>{arm=k;half=null;$('info').textContent='اضغط على الخريطة: '+K[k][0]+(k==='road'||k==='rail'?' (نقطتان)':'')});
function near(x,y){let m=null,d=15/v.k;for(const c of sim().cities){const e=Math.hypot(c.x-x,c.y-y);if(e<d){d=e;m=c}}return m}
add('تعديل مدينة مضافة',()=>{arm='cedit'});add('حذف علامة',()=>{arm='del'});
function place(x,y){const k=arm;arm=null;if(k==='cedit'){const c=near(x,y),n=c&&ask('الاسم (فارغ = حذف)',c.n);if(c&&n!=null)edit(s=>{const i=s.cities.findIndex(q=>q.x===c.x&&q.y===c.y);n?s.cities[i].n=n:s.cities.splice(i,1)})}
else if(k==='del'){const i=sim().marks.findIndex(m=>Math.hypot(m.x-x,m.y-y)*v.k<15);if(i>=0)edit(s=>s.marks.splice(i,1))}
else if(k==='city'){const n=ask('اسم المدينة');if(n)edit(s=>s.cities.push({x,y,n}))}
else if(k==='road'||k==='rail'){if(!half){half=[x,y];arm=k;return}const[a,b]=half;half=null;edit(s=>s.marks.push({k,x:a,y:b,x2:x,y2:y}))}
else edit(s=>s.marks.push({k,x,y}))}
function overlay(){const s=S.sim;if(!s)return;const{k,x,y}=v;for(const m of s.marks){const X=m.x*k+x,Yy=m.y*k+y;if(m.x2!=null){g.strokeStyle=m.k==='rail'?'#fff':'#f2b84a';g.lineWidth=2.5;g.setLineDash(m.k==='rail'?[6,4]:[]);g.beginPath();g.moveTo(X,Yy);g.lineTo(m.x2*k+x,m.y2*k+y);g.stroke();g.setLineDash([])}else{g.fillStyle='#171c28';g.fillRect(X-9,Yy-9,18,18);g.fillStyle='#f2d48a';g.font='13px system-ui';g.fillText(K[m.k][1],X,Yy+4)}}
for(const c of s.cities){g.fillStyle='#8ff';g.fillText('● '+c.n,c.x*k+x,c.y*k+y)}}
const REL=['','#3f7fd0','#5fae6a','#9aa0ab','#d88a3a','#8a5ab0','#c0392b'];
function tint(p){const o=own(p);if(S.layer==='dip'){const me=sel?own(sel):null;return o===me?'#e8c15a':REL[S.sim?.rel[[me,o].sort().join()]]||'#4a5266'}return null}
{const op=[...$('layer').options].find(o=>o.disabled);op.disabled=false;op.value='dip';op.text='الدبلوماسية (محاكاة)'}
"""
h=open('wd/world-dominion-map.html').read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("index();if(EN)",js.replace('__DB__',json.dumps(db,ensure_ascii=False))+"index();if(EN)")
rep("const col=S.layer==='mil'","const col=S.layer==='dip'?tint(p):S.layer==='mil'")
rep("q.globalAlpha=1;if(++n%150===0)yield","q.globalAlpha=1;const st_=S.sim?.status[p.id];if(st_){q.strokeStyle=st_===1?'#ff5050':'#50e0ff';q.lineWidth=2.5*d/s;q.setLineDash([6*d/s,4*d/s]);q.stroke(p.path);q.setLineDash([])}if(++n%150===0)yield")
rep("for(let m=1;m<a.length;m++)l.lineTo(a[m][0],a[m][1]);","const sk=t.z===0?4:t.z===1?2:1;for(let m=sk;m<a.length-1;m+=sk)l.lineTo(a[m][0],a[m][1]);l.lineTo(a[a.length-1][0],a[a.length-1][1]);")
rep("if(missing.length)paint()}","overlay();if(missing.length)paint()}")
rep("sel=P.find(p=>inside(p,x,y));","if(arm){place(x,y);return}sel=P.find(p=>inside(p,x,y));if(S.layer==='dip')stale();")
open('wd/world-dominion-map.html','w').write(h)
