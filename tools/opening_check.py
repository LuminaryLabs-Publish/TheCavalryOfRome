"""Exercise the actual opening UI while the model downloads are held back.

Run with CHROMIUM set to a browser executable. There is no wall-clock threshold
because browser graphics providers vary. The dependency ordering must hold.
"""
import functools
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Server(ThreadingHTTPServer):
    request_queue_size = 128


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


GATES = """
Object.defineProperty(navigator, "gpu", {value: undefined});
const get = window.fetch.bind(window);
const play = new Promise(resolve => window.releasePlay = resolve);
const hero = new Promise(resolve => window.releaseHero = resolve);
window.requests = [];
window.fetch = async (url, ...options) => {
  const file = String(url).split("/").pop();
  requests.push(file);
  if (file === "play.nmb") await play;
  if (file === "hero.nmb") await hero;
  return get(url, ...options);
};
"""


def exercise(browser, url, corrupt=False):
    page = browser.new_page(viewport={"width": 960, "height": 600})
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.add_init_script(GATES)
    if corrupt:
        page.add_init_script("localStorage.setItem('rome.1', 'bad save')")

    def click(key):
        page.locator(f'[data-ui="{key}"]:visible').last.click()

    page.goto(url, wait_until="commit")
    page.wait_for_selector("#entry [data-ui=begin]")
    page.wait_for_function("requests.includes('play.nmb')")
    assert page.evaluate("!window.GameHost && !requests.includes('hero.nmb')")
    assert page.evaluate("document.querySelector('#boot').hidden")
    if corrupt:
        click("continue")
        page.evaluate("releasePlay()")
        page.wait_for_selector("#sheet[open]")
        assert page.locator("#sheet-title").inner_text() == "Save unavailable"
        assert page.evaluate("localStorage.getItem('rome.1')") == "bad save"
        assert page.evaluate("GameHost.stats().screen === 'title' && GameHost.stats().calls === 0")
        assert page.locator("#entry [data-ui=continue]").count() == 0
    else:
        # A cancelled start must not race the next choice or overwrite a save.
        click("begin")
        click("start-veteran")
        page.wait_for_selector('#title[aria-busy="true"]')
        page.keyboard.press("Escape")
        page.wait_for_selector("#boot", state="hidden")
        click("begin")
        click("start-normal")
        assert page.evaluate("!window.GameHost && !localStorage.getItem('rome.1')")
        assert page.evaluate("!requests.includes('hero.nmb')")
        page.evaluate("releasePlay()")
        page.wait_for_function("""window.GameHost && GameHost.stats().screen==='map'
          && GameHost.stats().world?.mode==='overlook'""")
        stats = page.evaluate("GameHost.stats()")
        assert stats["provider"] == "WebGL2" and stats["triangles"] > 1000
        assert stats["playModels"] == 83 and stats["sculpted"] == 0
        assert stats["world"]["size"] == 18000 and stats["world"]["fields"] == 120
        assert page.evaluate("GameHost.getState().difficulty === 'normal'")
        assert page.evaluate("!localStorage.getItem('rome.backup')")
        click("road-2")
        page.wait_for_function("GameHost.getState().target === 2")
        assert page.evaluate("requests.filter(x=>x==='hero.nmb').length") == 1
        page.evaluate("releaseHero()")
        page.wait_for_function("GameHost.stats().sculpted === 83")
        assert page.evaluate("GameHost.getState().target === 2")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "cavalry-of-rome"
    handler = functools.partial(Quiet, directory=root)
    with Server(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        chromium = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--disable-gpu-watchdog", "--disable-dev-shm-usage",
        ])
        try:
            exercise(chromium, base, corrupt=True)
            print("Invalid early Continue preserved the save.", flush=True)
            exercise(chromium, base)
            print("Early menu, cancelled start, first order and late models passed.")
        finally:
            chromium.close()
            server.shutdown()
