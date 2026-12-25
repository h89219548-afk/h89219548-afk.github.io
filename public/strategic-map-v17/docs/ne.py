import zipfile,struct,json,gzip,base64,math,re,collections
def shp(n):
    z=zipfile.ZipFile(f'/mnt/user-data/uploads/{n}.zip');f={x.rsplit('.',1)[-1]:z.read(x) for x in z.namelist() if x.startswith(n+'.')}
    d=f['dbf'];cnt,hl,rl=struct.unpack('<IHH',d[4:12]);F=[];o=32
    while d[o]!=13:F.append((d[o:o+11].split(b'\0')[0].decode().lower(),d[o+16]));o+=32
    s=f['shp'];p=100
    for i in range(cnt):
        row=d[hl+i*rl+1:hl+(i+1)*rl];q=0;a={}
        for name,l in F:a[name]=row[q:q+l].decode('utf-8','replace').strip(' \0');q+=l
        ln=struct.unpack('>I',s[p+4:p+8])[0]*2;c=s[p+8:p+8+ln];p+=8+ln;t=struct.unpack('<i',c[:4])[0];parts=[]
        if t in(1,11,21):parts=[[list(struct.unpack('<2d',c[4:20]))]]
        elif t in(3,5,13,15):
            np_,n_=struct.unpack('<2i',c[36:44]);st=list(struct.unpack(f'<{np_}i',c[44:44+4*np_]))+[n_];b=44+4*np_
            v=struct.unpack(f'<{n_*2}d',c[b:b+16*n_]);parts=[[[round(v[2*j],5),round(v[2*j+1],5)] for j in range(st[k],st[k+1])] for k in range(np_)]
        yield a,t,parts
def dump(n,F):json.dump({"type":"FeatureCollection","features":F},open('wd/data/'+n,'w'),ensure_ascii=False,separators=(',',':'))
pack={}
for key,n in[('road','ne_10m_roads'),('rail','ne_10m_railroads'),('port','ne_10m_ports'),('air','ne_10m_airports')]:
    F=[];out=[]
    for i,(a,t,pt) in enumerate(shp(n)):
        if not pt:continue
        r=int(float(a.get('scalerank')or 9));point=key in('port','air')
        F.append({"type":"Feature","id":f"{key}-{i}","properties":{"name":a.get('name')or None,"scalerank":r},"geometry":{"type":"Point","coordinates":pt[0][0]} if point else {"type":"MultiLineString","coordinates":pt}})
        if point:out.append([round(pt[0][0][0],3),round(pt[0][0][1],3),r,a.get('name','')])
        else:
            for l in pt:
                e=[r];px=py=0
                for j,(x,y) in enumerate(l):
                    X,Y_=round(x*100),round(y*100)
                    if j and j<len(l)-1 and abs(X-px)+abs(Y_-py)<3:continue
                    e+=[X-px,Y_-py];px,py=X,Y_
                out.append(e)
    dump({'road':'roads','rail':'railroads','port':'ports','air':'airports'}[key]+'.geojson',F);pack[key]=out;print(key,len(F))
# countries with real borders
V8=json.load(open('wd/data/countries.geojson'))['features'];ne={}
for a,t,pt in shp('ne_10m_admin_0_countries'):
    for k in('adm0_a3','iso_a3_eh','iso_a3'):
        ne.setdefault(a.get(k),(a,pt))
def sa(r):return sum(math.radians(d-a)*(2+math.sin(math.radians(b))+math.sin(math.radians(e))) for (a,b),(d,e) in zip(r,r[1:]))*6371**2/2
F=[];areas={};miss=[]
for f in V8:
    c=f['id'];m=ne.get(c)
    if not m:miss.append(c);F.append(f);f['properties']['source']='V8 province polygons';continue
    polys=[]
    for r in m[1]:
        if sa(r)>0 or not polys:polys.append([r])   # shapefile outer rings are clockwise
        else:polys[-1].append(r)
    areas[c]=round(abs(sum(sa(r) for r in m[1])))
    F.append({"type":"Feature","id":c,"properties":{**f['properties'],"source":"Natural Earth admin 0"},"geometry":{"type":"MultiPolygon","coordinates":polys}})
dump('countries.geojson',F);print('matched',len(areas),'missing',miss,{c:areas.get(c) for c in['EGY','AFG','SAU']})
db=json.load(open('wd/data/countries_db.json'))
for c,v in db.items():v['area_km2_computed']=areas.get(c)
json.dump(db,open('wd/data/countries_db.json','w'),ensure_ascii=False)
h=open('wd/world-dominion-map.html').read()
h,n=re.subn(r'const DB=\{.*?\},sim=\(\)=>',lambda m:'const DB='+json.dumps(db,ensure_ascii=False)+',sim=()=>',h,count=1,flags=re.S);assert n==1
b64=base64.b64encode(gzip.compress(json.dumps(pack,ensure_ascii=False,separators=(',',':')).encode(),9)).decode()
js="""const NE=JSON.parse(await new Response(new Blob([Uint8Array.from(atob('"""+b64+"""'),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text()),on={},LY={};
for(const k of['road','rail']){const C=LY[k]=new Map;for(const e of NE[k]){let x=e[1],y=e[2];const r=e[0]<=4?4:e[0]<=6?6:12,key=r+':'+Math.floor(x/2000)+':'+Math.floor(y/2000);let c=C.get(key);if(!c)C.set(key,c={r,p:new Path2D,b:[1e9,1e9,-1e9,-1e9]});for(let i=1;i<e.length;i+=2){if(i>1){x+=e[i];y+=e[i+1]}const X=x/100,Yy=Y(y/100),b=c.b;i>1?c.p.lineTo(X,Yy):c.p.moveTo(X,Yy);b[0]=Math.min(b[0],X);b[1]=Math.min(b[1],Yy);b[2]=Math.max(b[2],X);b[3]=Math.max(b[3],Yy)}}}
function real(){const{k,x,y}=v,d=Math.min(devicePixelRatio,2),z=k/fit(),max=z<4?4:z<10?6:12,w=W(),h=H();
for(const n of['road','rail'])if(on[n]){g.save();g.setTransform(d*k,0,0,d*k,d*x,d*y);g.strokeStyle=n==='road'?'#f2b84a':'#fff';g.lineWidth=(n==='road'?1.3:1)/k;if(n==='rail')g.setLineDash([5/k,3/k]);for(const c of LY[n].values()){const b=c.b;if(c.r<=max&&b[2]*k+x>0&&b[0]*k+x<w&&b[3]*k+y>0&&b[1]*k+y<h)g.stroke(c.p)}g.restore()}
for(const n of['port','air'])if(on[n])for(const[lo,la,r,name]of NE[n]){if(z<8&&r>(z<3?3:6))continue;const X=lo*k+x,Yy=Y(la)*k+y;if(X<0||X>w||Yy<0||Yy>h)continue;g.fillStyle=n==='port'?'#5fd0ff':'#ff9ad0';g.beginPath();g.arc(X,Yy,4,0,7);g.fill();if(z>12){g.font='10px system-ui';g.fillText(name,X,Yy-7)}}}
const lb=document.createElement('div');lb.style.cssText='position:absolute;right:6px;top:6px;display:flex;flex-direction:column;gap:3px;direction:rtl';document.querySelector('main').append(lb);
for(const[k,t]of[['road','طرق'],['rail','سكك'],['port','موانئ'],['air','مطارات']]){const b=document.createElement('button');b.textContent=t;b.style.minHeight='32px';b.onclick=()=>{on[k]=!on[k];b.style.background=on[k]?'#6b5a2e':'';paint()};lb.append(b)}
"""
a="index();if(EN)";assert h.count(a)==1;h=h.replace(a,js+a)
a="function overlay(){cities_();";assert h.count(a)==1;h=h.replace(a,"function overlay(){cities_();real();")
open('wd/world-dominion-map.html','w').write(h)
