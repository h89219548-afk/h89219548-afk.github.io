import csv,json,gzip,base64,re,collections
R=list(csv.DictReader(open('/mnt/user-data/uploads/global-power-plants.csv',encoding='utf-8')))
K={'Oil':'oil','Petcoke':'oil','Gas':'gas','Coal':'coal','Hydro':'hydro','Solar':'solar','Wind':'wind','Nuclear':'nuke'}
P=[];F=[];cap=collections.defaultdict(collections.Counter)
for r in R:
    x,y,mw=float(r['longitude']),float(r['latitude']),float(r['capacity_mw'] or 0);c=r['country']
    cap[c][r['primary_fuel']]+=mw;P.append([round(x,3),round(y,3),round(mw),K.get(r['primary_fuel'],'elec'),r['name']])
    F.append({"type":"Feature","id":r['gppd_idnr'],"properties":{"countryId":c,"name":r['name'],"fuel":r['primary_fuel'],"capacity_mw":mw},"geometry":{"type":"Point","coordinates":[x,y]}})
P.sort(key=lambda p:-p[2])
json.dump({"type":"FeatureCollection","features":F},open('wd/data/power_plants.geojson','w'),ensure_ascii=False,separators=(',',':'))
db=json.load(open('wd/data/countries_db.json'))
for c,v in db.items():
    v['power']=(f"{round(sum(cap[c].values()))} MW ("+'، '.join(f"{k} {round(n)}" for k,n in cap[c].most_common(4))+")") if c in cap else None
json.dump(db,open('wd/data/countries_db.json','w'),ensure_ascii=False)
h=open('wd/world-dominion-map.html').read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
h,n=re.subn(r'const DB=\{.*?\},sim=\(\)=>',lambda m:'const DB='+json.dumps(db,ensure_ascii=False)+',sim=()=>',h,count=1,flags=re.S);assert n==1
b=base64.b64encode(gzip.compress(json.dumps(P,ensure_ascii=False,separators=(',',':')).encode(),9)).decode()
rep('const FL={',"const PW=JSON.parse(await new Response(new Blob([Uint8Array.from(atob('"+b+"'),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());\nconst FL={")
rep("function icon(c,k,X,Yy,s=20){","""Object.assign(IC,{power:['M13 2L4 14h6l-1 8 9-12h-6z','#9a8200',1],hydro:['M12 2S5 11 5 15a7 7 0 0 0 14 0c0-4-7-13-7-13z','#1560c0',1],
solar:['M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2','#d97706'],
wind:['M12 11v11M12 11V2M12 11l8 5M12 11l-8 5','#168a72'],nuke:['M12 12L7 3h10zM12 12h10l-5 9zM12 12L7 21 2 12z','#6b2fa0',1]});
function icon(c,k,X,Yy,s=20){""")
rep("function real(){","""function plants(){const{k,x,y}=v,z=k/fit(),min=z<3?1500:z<8?500:z<20?100:0,w=W(),h=H(),used=new Set;for(const[lo,la,mw,f,name]of PW){if(mw<min)break;const X=lo*k+x,Yy=Y(la)*k+y;if(X<0||X>w||Yy<0||Yy>h)continue;const q=Math.floor(X/22)+':'+Math.floor(Yy/22);if(used.has(q))continue;used.add(q);icon(g,f,X,Yy,16);if(z>25){g.font='10px system-ui';g.fillStyle='#fff';g.fillText(name+' '+mw+' MW',X,Yy-12)}}}
function real(){if(on.power)plants();""")
rep("['air','مطارات']]","['air','مطارات'],['power','طاقة']]")
rep("left:112px;top:6px;display:flex;","left:112px;top:6px;max-width:calc(100% - 120px);flex-wrap:wrap;display:flex;")
rep("'الموارد: '+v('resources'),","'الموارد: '+v('resources'),'القدرة الكهربائية (WRI، 2021): '+v('power',d.power),")
open('wd/world-dominion-map.html','w').write(h)
print(len(P),'countries',len(cap),'unmatched',sorted(set(cap)-set(db)))
