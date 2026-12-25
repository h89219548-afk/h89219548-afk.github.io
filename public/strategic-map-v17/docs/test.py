from playwright.sync_api import sync_playwright
import pathlib
res=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp,m in [('desktop',(1366,768),False),('android',(390,844),True)]:
        pg=b.new_page(viewport={'width':vp[0],'height':vp[1]},has_touch=m,is_mobile=m);err=[]
        pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:d.accept('Testland'))
        pg.goto(pathlib.Path('wd/world-dominion-map.html').resolve().as_uri());pg.wait_for_timeout(9000)
        def ok(n,c):res.append(f"- {name} {n}: {'PASS' if c else 'FAIL'}")
        S=lambda:pg.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>localStorage[k][0]=='{'))||'{}')")
        pg.fill('#q','Cairo' );pg.wait_for_timeout(500);ok('search',pg.locator('#res button').count()>0)
        pg.fill('#q','Giza');pg.locator('#res button').first.click();pg.wait_for_timeout(1500)
        if pg.locator('#go').is_visible():
            pg.get_by_role('button',name='دولة جديدة (انفصال)').click();ok('split',len(S().get('names',{}))==1)
            pg.click('#un');ok('undo',not S().get('names'))
            pg.get_by_role('button',name='إعادة').click();ok('redo',len(S().get('names',{}))==1)
            pg.reload();pg.wait_for_timeout(9000);ok('persist after reload',len(S().get('names',{}))==1)
        else:res.append(f"- {name} split/undo/redo: NOT RUN (no province selected)")
        pg.screenshot(path=f'wd/docs/{name}.png');ok('no JS errors',not err);print(err[:3])
    b.close()
open('wd/docs/TESTS.md','w').write("# Tests run (Chromium; Android is emulated)\n"+"\n".join(res)+"\n");print(res)
