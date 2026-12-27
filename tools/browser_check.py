"""Check the real Pages subdirectory with Python Playwright and Chromium."""
from pathlib import Path
import os, sys, threading, tempfile, functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run(name):
    root=Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as tools:
        (Path(folder)/'TheCavalryOfRome').symlink_to(root/'cavalry-of-rome',target_is_directory=True)
        server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=folder))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']
        if name=='webgpu':
            args+=['--enable-unsafe-webgpu','--enable-features=Vulkan','--disable-vulkan-surface','--use-vulkan=swiftshader']
        if name=='fallback':
            args=['--disable-gpu']
        browser=tools.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=args,headless=True)
        page=browser.new_page(viewport={'width':1152,'height':740},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
        page.set_default_timeout(60000)
        if name!='webgpu':
            page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
        if name=='fallback':
            page.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw Error('No storage')}})
            const original=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(k,...rest){return k.startsWith('webgl')?null:original.call(this,k,...rest)}""")
        page.goto('http://127.0.0.1:%d/TheCavalryOfRome/' % server.server_port)
        def ready():
            page.wait_for_function('!!window.GameHost')
        def command(action):
            container='#sheet[open] ' if page.locator('#sheet[open]').count() else ''
            page.locator(container+'[data-ui="'+action+'"]:visible').first.click()
        def state():
            return page.evaluate('GameHost.getState()')
        def snap(label):
            if os.getenv('CAPTURE'):
                page.screenshot(path=os.path.join(os.environ['CAPTURE'],name+'-'+label+'.jpg'))
            print(name,label,page.evaluate('GameHost.stats()'),flush=True)
        ready()
        assert page.evaluate('GameHost.stats().provider')==dict(webgpu='WebGPU',webgl='WebGL2',fallback='Simplified board')[name]
        page.wait_for_timeout(800)
        snap('title')
        command('credits')
        assert page.locator('.credits a').count()==3
        command('close')
        command('settings')
        page.locator('[data-option=fast]').check()
        page.locator('[data-option=night]').check()
        page.locator('[data-option=musicVolume]').press('ArrowLeft')
        command('close')
        command('begin')
        command('start-normal')
        page.wait_for_selector('.place')
        assert page.locator('.place').count()==11
        snap('map')
        if name!='fallback':
            assert page.evaluate('GameHost.stats().models')==83
            assert page.evaluate('GameHost.stats().sculpted === 83 && GameHost.stats().playModels === 83')
        page.locator('.place[data-pick="0"]').focus()
        page.keyboard.press('ArrowRight')
        page.keyboard.press('Enter')
        assert state()['target'] in (1,2)
        assert page.evaluate('document.activeElement.dataset.pick')==str(state()['target'])
        page.locator('.place[data-pick="1"]').click()
        command('quarters')
        command('hire-heavy')
        command('stance-1')
        command('march')
        page.wait_for_selector('.move')
        command('card-0')
        assert page.locator('#sheet').inner_text().lower().count('supply')>0
        command('close')
        page.locator('.move').first.click()
        saved=state()
        assert saved['session']['battle']['players']['attacker']['command']==3
        if name!='fallback':
            page.reload()
            ready()
            assert state()==saved
            command('continue')
            page.wait_for_selector('.squad')
        else:
            assert page.locator('#storage').is_visible()
        page.keyboard.press('e')
        page.wait_for_function('GameHost.getState().session.battle.battle.turn===2')
        page.wait_for_timeout(400)
        snap('encounter')
        if name=='webgpu':
            for i in range(120):
                if state()['phase']!='battle':
                    break
                command('delegate')
            assert state()['report']['win']
        else:
            command('retreat')
            command('resign')
            assert not state()['report']['win']
        command('ack')
        assert state()['held']==([0,1] if name=='webgpu' else [0])
        command('journal')
        page.keyboard.press('Escape')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(400)
        snap('phone')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if name=='webgl':
            page.evaluate("localStorage.setItem('rome.1','{')")
            page.reload()
            ready()
            assert state()['phase']=='report'
            command('continue')
            command('ack')
        command('pause')
        command('settings')
        command('confirm')
        command('start-veteran')
        page.wait_for_function("GameHost.getState().difficulty==='veteran' && !document.querySelector('dialog[open]')")
        assert state()['difficulty']=='veteran'
        command('pause')
        command('title')
        assert page.locator('#title [data-ui=continue]').is_visible()
        assert not errors,errors
        print(name,'passed',flush=True)
        browser.close()
        server.shutdown()
if __name__=='__main__':
    for name in sys.argv[1:] or ['webgpu','webgl','fallback']:
        run(name)
