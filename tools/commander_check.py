"""Smoke-test the real game shell, choices, saves and inspection camera."""
import functools
import os
from pathlib import Path
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(mode):
    root = Path(__file__).resolve().parents[1] / 'cavalry-of-rome'
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as driver:
        args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader',
                '--disable-dev-shm-usage', '--disable-gpu-watchdog']
        if mode == 'webgpu':
            args += ['--enable-unsafe-webgpu', '--enable-features=Vulkan',
                     '--disable-vulkan-surface', '--use-vulkan=swiftshader']
        browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=args)
        width, height = (390, 844) if mode == 'fallback' else (886, 586)
        page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.on('console', lambda m: errors.append(m.text[:340]) if m.type == 'error' else None)
        page.set_default_timeout(150000)
        if mode != 'webgpu':
            page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
        if mode == 'fallback':
            page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
               HTMLCanvasElement.prototype.getContext=function(k,...args){
                 return k.startsWith('webgl')?null:get.call(this,k,...args);
               }""")
        if os.getenv('LITE'):
            page.add_init_script('localStorage.setItem("rome.options",JSON.stringify({detail:false}))')
        page.goto('http://127.0.0.1:%d/' % server.server_port)

        def command(name):
            container = '#sheet[open] ' if page.locator('#sheet[open]').count() else ''
            page.locator(container+'[data-ui="'+name+'"]:visible').first.click()

        def state():
            return page.evaluate('GameHost.getState()')

        def snap(name):
            stats = page.evaluate('GameHost.stats()')
            print(name,stats, flush=True)
            assert stats['provider'] == dict(fallback='Simplified board',webgpu='WebGPU',webgl='WebGL2')[mode]
            assert not errors, errors
            if os.getenv('CAPTURE'):
                page.screenshot(path=Path(os.environ['CAPTURE'])/(mode+'-'+name+'.jpg'), quality=92)

        page.wait_for_function('!!window.GameHost')
        command('begin')
        command('start-normal')
        page.wait_for_selector('.place')
        snap('orders')
        command('plans')
        snap('council')
        command('council-0')
        assert state()['councils'] == {'0': 0}
        command('journal')
        command('council-reset')
        assert state()['councils'] == {}
        command('plans')
        command('council-1')
        assert state()['councils'] == {'0': 1}
        page.reload()
        page.wait_for_function('!!window.GameHost')
        command('continue')
        assert state()['councils'] == {'0': 1}
        command('stance-1')
        command('march')
        page.wait_for_selector('.move')
        battle = state()
        assert battle['session']['battle']['players']['attacker']['command'] == 5
        page.locator('.move.charge').first.focus()
        assert 'Ride 2' in page.locator('#forecast').inner_text()
        if mode != 'fallback':
            page.wait_for_function('GameHost.stats().preview>0')
        snap('advance')
        if mode != 'fallback':
            command('center')
            page.wait_for_function('GameHost.stats().zoom>3 && GameHost.stats().preview===0')
            snap('inspection')
            page.keyboard.press('i')
            page.wait_for_function('GameHost.stats().zoom===1')
        assert state() == battle
        command('journal')
        assert not page.locator('dialog [data-ui^=council]').count()
        assert 'Race ahead' in page.locator('#sheet').inner_text()
        command('close')
        command('unitinfo')
        snap('forecasts')
        assert not errors, errors
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    check(sys.argv[1])
