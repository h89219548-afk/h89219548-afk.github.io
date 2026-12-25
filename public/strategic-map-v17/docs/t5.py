from playwright.sync_api import sync_playwright
import pathlib,json
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True);pg=c.new_page();err=[];ans=['X']
    pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:d.accept(ans[0]) if d.type=='prompt' else d.accept())
    pg.goto(pathlib.Path('wd/world-dominion-map.html').resolve().as_uri());pg.wait_for_timeout(9000)
    sim=lambda:json.loads(pg.evaluate("Object.values(localStorage).find(x=>x.includes('\"sim\"'))||'{}'")).get('sim',{})
    B=lambda t:pg.get_by_role('button',name=t,exact=True).click()
    def tap(x,y):pg.touchscreen.tap(x,y);pg.wait_for_timeout(600)
    B('+ مدينة');tap(420,200);a=len(sim().get('cities',[]))
    ans[0]='Y';B('تعديل مدينة مضافة');tap(420,200);e=[c['n'] for c in sim().get('cities',[])]
    ans[0]='';B('تعديل مدينة مضافة');tap(420,200);d=len(sim().get('cities',[]))
    B('+ ميناء');tap(300,200);B('حذف علامة');tap(300,200);m=len(sim().get('marks',[]))
    ans[0]='6';pg.fill('#q','Giza');pg.locator('#res button').first.click();pg.wait_for_timeout(1500)
    pg.select_option('#own','EGY');B('دبلوماسية');pg.select_option('#layer','dip');pg.wait_for_timeout(4000)
    r=f"- landscape 844x390: city add {a==1}, rename {e==['Y']}, delete {d==0}, mark delete {m==0}, relation saved {bool(sim().get('rel'))}, errors {err[:2]}"
    pg.screenshot(path='wd/docs/landscape.png');print(r);open('wd/docs/TESTS.md','a').write(r+'\n');b.close()
