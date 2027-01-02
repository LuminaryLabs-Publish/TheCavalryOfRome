"""Exercise Blender levels of detail and the interrupted-download fallback."""
from pathlib import Path
import os
import sys
import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check():
    root = Path(__file__).resolve().parents[1] / 'cavalry-of-rome'
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url = 'http://127.0.0.1:%d/' % server.server_port
    with sync_playwright() as tools:
        def launch():
            args = [
                '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage',
                '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--disable-vulkan-surface',
                '--use-vulkan=swiftshader'
            ]
            return tools.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=args)

        errors = []
        def page_for(missing):
            page = chromium.new_page(viewport={'width':920,'height':596},reduced_motion='reduce')
            page.set_default_timeout(120000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            if missing:
                page.route('**/meshes/play.nmb', lambda route: route.fulfill(body=b'incomplete',status=200))
            page.goto(url)
            page.wait_for_function("window.GameHost && GameHost.stats().screen==='title'")
            return page
        def inspect(page, name, screen, tier):
            page.wait_for_function("([s,t])=>GameHost.stats().screen===s && GameHost.stats().detailTier===t",arg=[screen,tier])
            stats=page.evaluate("GameHost.stats()")
            assert stats["provider"]=="WebGPU" and stats["resolution"][0]>=1150
            assert stats["playModels"]==83 and stats["distantTrees"]==9 and stats["sculpted"]==83
            assert not errors, errors
            print(name,stats,flush=True)
            if os.getenv("CAPTURE"):
                page.screenshot(path=Path(os.environ["CAPTURE"])/(name+".jpg"),quality=94,timeout=120000)
            return stats["triangles"]
        if "--download-only" not in sys.argv:
            chromium=launch()
            page = page_for(False)
            assert page.evaluate("GameHost.stats().calls===0 && !!document.querySelector('#entry [data-ui=begin]')")
            def action(key):
                page.locator('[data-ui="'+key+'"]:visible').first.click()
            action('begin')
            action('start-normal')
            page.wait_for_selector('.place')
            normal = inspect(page,'sabine','map',1)
            for _ in range(3):
                action("in")
            assert inspect(page,'sabine-close','map',2)>normal
            action("fit")
            page.wait_for_function("GameHost.stats().detailTier===1")
            action("march")
            page.wait_for_selector('.squad')
            normal=inspect(page,'tibur','battle',1)
            for _ in range(3):
                action("in")
            assert inspect(page,'tibur-close','battle',2)>normal
            action("fit")
            page.wait_for_function("GameHost.stats().detailTier===1")
            page.close()
            chromium.close()
            print("High detail and return to overview passed.",flush=True)
        chromium=launch()
        page=page_for(True)
        page.locator('[data-ui=begin]').click()
        page.locator('[data-ui=start-normal]').click()
        page.wait_for_function("GameHost.stats().screen==='map'")
        stats=page.evaluate("GameHost.stats()")
        assert stats["provider"]=="WebGPU" and stats["playModels"]==0 and stats["triangles"]>1000
        assert not errors, errors
        print("Interrupted download passed.",flush=True)
        chromium.close()
    server.shutdown()

if __name__=="__main__":
    check()
