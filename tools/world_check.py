"""Run the player's frontier loop against the packaged title and local storage."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os, sys

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path(__file__).resolve().parents[1]/"cavalry-of-rome"
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        fallback="fallback" in sys.argv
        args=['--disable-gpu'] if fallback else ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-watchdog']
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
        page=browser.new_page(reduced_motion="reduce",viewport={"width":390 if fallback else int(os.getenv('WORLD_WIDTH','900')),"height":820 if fallback else 650})
        page.set_default_timeout(150000)
        page.on('crash',lambda _: print('Chromium crashed',flush=True))
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda m: errors.append(m.text[:400]) if m.type=="error" else None)
        page.on("response",lambda r: errors.append(r.url) if r.status>=400 else None)
        page.add_init_script("""Object.defineProperty(navigator,'gpu',{value:undefined});
            localStorage.setItem('rome.options',JSON.stringify({fast:true,motion:false,detail:false,music:false,sound:false}));""")
        if fallback:
            page.add_init_script("""const orig=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:orig.call(this,k,...a)}""")
        def state():return page.evaluate('GameHost.getState()')
        def ready():
            page.wait_for_function("!!window.GameHost")
            assert page.evaluate('GameHost.stats().provider')==('Simplified board' if fallback else 'WebGL2')
        def press(id):
            page.locator('[data-ui="'+id+'"]:visible').last.click()
            page.wait_for_timeout(125)
            print(id,page.evaluate("GameHost.getState().phase"),errors[:1],flush=True)
            assert not errors,errors
        def snap(id):
            if os.getenv('CAPTURE'):
                page.screenshot(path=str(Path(os.getenv('CAPTURE'))/('front-'+id+'.jpg')))
        try:
            page.goto('http://127.0.0.1:%d/'%server.server_port)
            ready()
            press('border-menu');press('border-create');press('border-new');press('border-ready')
            page.wait_for_function('GameHost.getState().frontier?.serial===1')
            print('Expedition seed',state()['frontier']['seed'],flush=True)
            snap('start')
            press('intel');press('back')
            press('objective');press('border-works');press('border-pact')
            page.wait_for_function('GameHost.getState().frontier.outcome==="treaty"')
            snap('treaty')
            press('border-east')
            press('border-ready')
            assert state()['frontier']['serial']==2
            press('march')
            page.wait_for_selector('.squad')
            original=state()
            assert len(original['session']['battle']['battle']['land']['cells'])==61
            snap('battle')
            page.wait_for_timeout(1200)
            print("Reloading", page.evaluate("GameHost.stats().provider"), flush=True)
            page.reload()
            ready()
            press('border-menu');press('border-resume')
            page.wait_for_selector('.squad')
            assert state()==original
            press('delegate')
            press('retreat');press('resign')
            press('ack')
            assert page.evaluate("localStorage.getItem('rome.1')")==None
            assert not errors, errors
            print('verified',page.evaluate("GameHost.stats().provider"),'separate save, diplomacy, crossing, battle resume, retreat')
        except Exception:
            print('Failed',errors,flush=True)
            raise
        finally:
            browser.close()
finally:
    server.shutdown()
