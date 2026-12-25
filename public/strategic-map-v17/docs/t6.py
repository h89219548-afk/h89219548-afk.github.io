from playwright.sync_api import sync_playwright
import pathlib
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True);err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    pg.goto(pathlib.Path('wd/world-dominion-map.html').resolve().as_uri());pg.wait_for_timeout(11000)
    pg.fill('#q','Cairo');pg.locator('#res button').first.click();pg.wait_for_timeout(1500);pg.fill('#q','')
    for t in ['طرق','سكك','موانئ','مطارات']:pg.get_by_role('button',name=t,exact=True).click()
    pg.click('#zo');pg.wait_for_timeout(5000);pg.screenshot(path='wd/docs/ne-layers.png')
    ms=pg.evaluate("new Promise(r=>{let n=0,t=performance.now();(function f(){document.getElementById('zi').click();if(++n<10)requestAnimationFrame(f);else requestAnimationFrame(()=>r((performance.now()-t)/10))})()})")
    r=f"- Natural Earth layers, emulated landscape: errors {err[:2]}, avg frame while zooming with all layers {ms:.0f} ms (headless)";print(r);open('wd/docs/TESTS.md','a').write(r+'\n');b.close()
