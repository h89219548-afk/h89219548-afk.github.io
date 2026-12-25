import json,zipfile,re,base64
z=zipfile.ZipFile('WORLD-DOMINION-COMPLETE-FLAGS.zip');m=json.loads(z.read('manifest.json'));FL={}
for e in m:
    f=e['flagFilename']
    if not f:continue
    s=z.read(f).decode().replace('<svg ','<svg width="64" height="48" ',1)
    FL[e['countryId']]='data:image/svg+xml;base64,'+base64.b64encode(s.encode()).decode()
z.extractall('wd');z.close()
h=open('wd/world-dominion-map.html').read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("let EN=false;",f"const FL={json.dumps(FL)},IMG={{}};\nfunction flag(c){{if(!FL[c])return null;let i=IMG[c];if(!i){{i=IMG[c]=new Image;i.onload=()=>paint();i.src=FL[c]}}return i.complete&&i.naturalWidth?i:null}}\nlet EN=false;")
# info panel
rep("$('info').textContent=`${sel.ar}","{let e=$('fg');if(!e){e=document.createElement('img');e.id='fg';e.style.cssText='width:40px;height:30px;border:1px solid #333c50';$('info').before(e)}e.hidden=!FL[o];if(FL[o])e.src=FL[o];e.alt=CN[o]}\n$('info').textContent=`${sel.ar}")
# map labels
a="text(CN[c],l.x*k+x,l.y*k+y,Math.min(18,10+l.w*k/60),'#fff')"
rep(a,"{const s=Math.min(18,10+l.w*k/60),X=l.x*k+x,Yf=l.y*k+y,u=used.length;text(CN[c],X,Yf,s,'#fff');const im=used.length>u&&l.w*k>70&&flag(c);if(im){g.drawImage(im,X-12,Yf-s-21,24,18);used.push([X-12,Yf-s-21,X+12,Yf-s-3])}}")
# search results
rep("b.textContent=n;","b.textContent=n;const fc=Object.keys(FL).find(c=>CN[c]===n||n.endsWith('، '+CN[c]));if(fc){const im=new Image(24,18);im.src=FL[fc];im.style.margin='0 6px';b.prepend(im)}")
open('wd/world-dominion-map.html','w').write(h)
