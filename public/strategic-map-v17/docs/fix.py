import json
def first(r):
    n=len(r)-1;S=sorted((min(r[i][0],r[i+1][0]),max(r[i][0],r[i+1][0]),i) for i in range(n))
    o=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for k,(x0,x1,i) in enumerate(S):
        a,b=r[i],r[i+1]
        for y0,y1,j in S[k+1:]:
            if y0>x1:break
            if abs(i-j) in(0,1,n-1):continue
            c,d=r[j],r[j+1];u,v=o(c,d,a),o(c,d,b)
            if o(a,b,c)*o(a,b,d)<0 and u*v<0:
                t=u/(u-v);return min(i,j),max(i,j),[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
def split(r):
    st=[r];out=[];it=0
    while st:
        q=st.pop();it+=1;f=first(q) if it<400 else None
        if not f:out.append(q);continue
        i,j,X=f;st+= [[X]+q[i+1:j+1]+[X],q[:i+1]+[X]+q[j+1:]]
    return out
d=json.load(open('wd/data/provinces.geojson'));fixed=left=0
for f in d['features']:
    g=f['geometry']
    if not g:continue
    new=[];ch=False
    for poly in g['coordinates']:
        parts=split(poly[0])
        if len(parts)>1:ch=True;new+=[[q] for q in parts if len(q)>3]
        else:new.append(poly)
    if ch:
        g['coordinates']=new;fixed+=1;left+=any(first(p[0]) for p in new)
json.dump(d,open('wd/data/provinces_fixed.geojson','w'),ensure_ascii=False,separators=(',',':'))
s=f"- provinces_fixed.geojson: split self-crossing rings in {fixed} provinces; still crossing: {left}. Original provinces.geojson unchanged."
print(s);open('wd/docs/GEOMETRY.md','a').write('\n'+s+'\n')
