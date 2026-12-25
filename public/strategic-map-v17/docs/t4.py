from playwright.sync_api import sync_playwright
import pathlib
r=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,w,h in [('desktop',1366,768),('android',390,844)]:
        pg=b.new_page(viewport={'width':w,'height':h});err=[];msg=[]
        pg.on('pageerror',lambda e:err.append(str(e)))
        def dl(d):
            msg.append(d.message);d.accept('1') if d.type=='prompt' else d.accept()
        pg.on('dialog',dl);pg.goto(pathlib.Path('wd/world-dominion-map.html').resolve().as_uri());pg.wait_for_timeout(9000)
        pg.fill('#q','Giza');pg.locator('#res button').first.click();pg.wait_for_timeout(1500)
        B=lambda t:pg.get_by_role('button',name=t,exact=True).click()
        B('معلومات الدولة');B('تعديل السكان');B('حالة المقاطعة');B('+ ميناء');pg.mouse.click(w/2,h*.4);pg.wait_for_timeout(500)
        B('+ سكة');pg.mouse.click(w*.4,h*.4);pg.mouse.click(w*.6,h*.45)
        pg.select_option('#layer','dip');pg.wait_for_timeout(2500)
        s=pg.evaluate("Object.values(localStorage).find(x=>x.includes('\"sim\"'))")
        import json;s=json.loads(s or '{}').get('sim',{})
        r.append((name,'info',any('ISO' in m for m in msg),'data',bool(s.get('data')),'status',bool(s.get('status')),'marks',len(s.get('marks',[])),'errors',err[:2]))
        pg.screenshot(path=f'wd/docs/{name}-tools.png')
    b.close()
print(r);open('wd/docs/TESTS.md','a').write('- new tools: '+str(r)+'\n')
