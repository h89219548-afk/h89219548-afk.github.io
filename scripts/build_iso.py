#!/usr/bin/env python3
"""ISO 3166-1/-2 from Debian iso-codes (LGPL-2.1+) -> public/data. No values are invented."""
import json,gettext,datetime,subprocess,collections,pathlib
src=pathlib.Path('/usr/share/iso-codes/json'); out=pathlib.Path('public/data')
ar={d:gettext.translation(d,'/usr/share/locale',['ar'],fallback=True).gettext for d in ('iso_3166-1','iso_3166-2')}
ver=subprocess.run(['dpkg-query','-W','-f=${Version}','iso-codes'],capture_output=True,text=True).stdout
prov={'source':'Debian iso-codes','sourceVersion':ver,'license':'LGPL-2.1-or-later','importedAt':datetime.date.today().isoformat()}
def names(n,d):
    a=ar[d](n); r={'en':n,'und':n}
    if a!=n: r['ar']=a
    return r
countries=[];ids={}
for c in json.load(open(src/'iso_3166-1.json'))['3166-1']:
    n=names(c.get('common_name',c['name']),'iso_3166-1'); n['official']=c.get('official_name',c['name'])
    i='country:'+c['alpha_3']; ids[c['alpha_2']]=i
    countries.append({'id':i,'type':'country','names':n,'iso2':c['alpha_2'],'iso3':c['alpha_3'],'metadata':{'isoNumeric':c['numeric']},'provenance':prov})
subs={s['code']:s for s in json.load(open(src/'iso_3166-2.json'))['3166-2']}
def parent(s):
    p=s.get('parent')
    if not p: return None
    return p if p.startswith(s['code'][:3]) else s['code'][:3]+p
def level(code,seen=()):
    if code in seen: raise ValueError('cycle '+code)
    p=parent(subs[code]); return 1 if p not in subs else 1+level(p,seen+(code,))
by=collections.defaultdict(list);rejected=[];unresolved=[]
for code,s in subs.items():
    cc=code[:2]
    if cc not in ids: rejected.append(code); continue
    d={'id':'division:'+code,'type':'division','names':names(s['name'],'iso_3166-2'),'countryId':ids[cc],'level':level(code),'iso3166_2':code,'metadata':{'divisionType':s['type']},'provenance':prov}
    p=parent(s)
    if p:
        if p in subs: d['parentId']='division:'+p
        else: unresolved.append(code)
    by[cc].append(d)
dump=lambda p,v:p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')))
for cc,l in by.items(): dump(out/'divisions'/f'{cc}.json',sorted(l,key=lambda d:d['level']))
dump(out/'countries.json',countries)
rep={'countriesAndTerritories':len(countries),'divisions':sum(map(len,by.values())),'countriesWithDivisions':len(by),
 'byLevel':collections.Counter(d['level'] for l in by.values() for d in l),'arabicCountryNames':sum('ar' in c['names'] for c in countries),
 'rejected':rejected,'unresolvedParents':unresolved,'geometries':0,'cities':0,'source':prov}
dump(out/'report.json',rep); print(json.dumps(rep,ensure_ascii=False))
