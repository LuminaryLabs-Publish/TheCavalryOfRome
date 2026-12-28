"""Check first orders, non-mutating scouting, campaign isolation and an old victory.
Use BASE_URL for the served deployment. With no arguments this exercises local WebGL2.
"""
import functools,os,sys,threading,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

root=Path(__file__).resolve().parents[1]/'cavalry-of-rome'
service=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=service.serve_forever,daemon=True).start()
url=os.getenv('BASE_URL') or 'http://127.0.0.1:%d/'%service.server_port
fallback='fallback' in sys.argv
with sync_playwright() as p:
    flags=['--disable-gpu'] if fallback else ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-watchdog','--disable-dev-shm-usage']
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
    page=browser.new_page(viewport={'width':756,'height':612},ignore_https_errors=bool(os.getenv('BASE_URL')))
    page.set_default_timeout(120000)
    errors=[]
    page.on('console',lambda m:errors.append(m.text[:360]) if m.type=='error' or 'March view interrupted' in m.text else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.add_init_script("""Object.defineProperty(navigator,"gpu",{value:undefined});
        localStorage.setItem("rome.options", JSON.stringify({motion:true,detail:false,fast:false,music:false,sound:false}))""")
    if fallback:
        page.add_init_script("""const ctx=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:ctx.call(this,k,...a)}""")
    def state():return page.evaluate('GameHost.getState()')
    def click(id):
        page.locator('[data-ui="'+id+'"]:visible').last.click()
        page.wait_for_timeout(200)
        print(id, errors[:1],flush=True)
        assert not errors,errors
    def ready():
        page.wait_for_function('!!window.GameHost')
        assert page.evaluate('GameHost.stats().provider')==('Simplified board' if fallback else 'WebGL2')
    page.goto(url)
    ready()
    click('begin');click('start-normal')
    page.wait_for_selector('.place')
    original=state()
    click('intel')
    assert 'High ground on the left' in page.locator('.scouting').inner_text()
    assert page.locator('.scouting svg g').count()==61
    # Icon defaults used to squeeze the survey into 21 pixels. Verify its actual
    # rendered extent, inherited stroke and fit, including a phone-sized viewport.
    for width,height in [(390,844),(756,612)]:
        page.set_viewport_size({"width":width,"height":height})
        panel=page.locator(".scouting svg")
        panel.wait_for()
        box=panel.bounding_box()
        assert box['height']>=75 and box['width']>=85,box
        assert abs(box['width']/box['height']-164/148)<.02,box
        assert panel.evaluate("el=>getComputedStyle(el.querySelector('path')).stroke")== 'none'
        assert page.locator('.scouting').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if os.getenv('CAPTURE'):
            page.screenshot(path=str(Path(os.environ['CAPTURE'])/f"survey-{width}.jpg"),animations="disabled",quality=90)
    assert state()==original
    click('back')
    click('march')
    page.wait_for_selector('.squad')
    assert state()['day']==2
    land=state()['session']['battle']['battle']['land']
    assert len(land['cells'])==61
    assert not errors,errors
    print('Verified',url,page.evaluate('GameHost.stats().provider'),land['key'],land['routes'],flush=True)
    # Endings are served from the same game. Use only checkpoints earned by
    # the public campaign API in fixtures.mjs, leaving the real profile alone.
    if os.getenv('FIXTURES'):
        snap=json.loads(Path(os.environ['FIXTURES']).read_text())['conquered']['state']
        page.evaluate("s => localStorage.setItem('rome.1',JSON.stringify(s))",snap)
        page.reload()
        ready()
        click('continue')
        click('credits')
        page.wait_for_selector('.credits')
        click('close')
        click('border-menu')
        click('border-inherit')
        story=page.evaluate("localStorage.getItem('rome.1')")
        click('border-fork')
        click('border-ready')
        assert state()['frontier']['serial']==1
        assert page.evaluate("localStorage.getItem('rome.1')")==story
        print('Verified victory, credits, fork and isolated storage')
    browser.close()
service.shutdown()
