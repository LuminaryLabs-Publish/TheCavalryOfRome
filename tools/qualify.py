"""Replay legal Nexus campaign checkpoints through Chromium at a Pages prefix.

Set CHROMIUM to a browser executable, CAPTURE to a scratch directory.
python tools/qualify.py webgl journeys regions
"""
import functools
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def qualify(driver, mode, suites):
    root = Path(__file__).resolve().parents[1]
    source = os.getenv("FIXTURES")
    fixtures = json.loads(Path(source).read_text() if source else subprocess.check_output(["node", root / "tools/fixtures.mjs"]))
    gpu = mode == "webgpu"
    args = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"]
    if gpu:
        args += ["--enable-unsafe-webgpu", "--enable-features=Vulkan",
                 "--disable-vulkan-surface", "--use-vulkan=swiftshader"]
    errors = []
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "TheCavalryOfRome").symlink_to(root / "cavalry-of-rome", target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = "http://127.0.0.1:%d/TheCavalryOfRome/" % server.server_port
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
        def open_fixture(name, motion=False, width=800, height=564):
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion="no-preference" if motion else "reduce")
            page.set_default_timeout(90000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
            if not gpu:
                page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
            seed = json.dumps(json.dumps(fixtures[name]["state"]))
            page.add_init_script("""if (!localStorage.getItem("rome.1")) {
              localStorage.setItem("rome.1", %s)
              localStorage.setItem("rome.options", JSON.stringify({detail:false}))
            }""" % seed)
            page.goto(url)
            page.wait_for_function("window.GameHost && GameHost.stats().screen==='title'")
            assert page.evaluate("GameHost.stats().provider") == ("WebGPU" if gpu else "WebGL2")
            assert page.evaluate("GameHost.getState()") == fixtures[name]["state"]
            page.locator('[data-ui=continue]').click()
            return page

        def check(page, name, screen):
            page.wait_for_function("GameHost.stats().screen==='%s'" % screen)
            stats = page.evaluate("GameHost.stats()")
            assert stats["models"] == 83 and stats["triangles"] > 1000
            assert (stats["sculpted"], stats["playModels"], stats["distantTrees"]) == (83, 83, 9)
            assert not errors, errors
            if os.getenv("CAPTURE"):
                page.screenshot(path=Path(os.environ["CAPTURE"]) / (mode+"-"+name+".jpg"))
            print(name, stats, flush=True)

        if {"journeys","charge","ending"} & set(suites):
            for key in (["tibur-ready"] if "charge" in suites else ["rome-final"] if "ending" in suites else ["tibur-ready", "tibur-final", "rome-final"]):
                page = open_fixture(key, key == "tibur-ready", 826, 589)
                check(page, key, "battle")
                if key == "tibur-ready":
                    decoded = page.evaluate("""async () => {
                      const {files}=await import('./imperium/sound.mjs');
                      const ctx=new OfflineAudioContext(2,200,44100);
                      const results={};
                      for (const id of files){
                        const res=await fetch('./imperium/sound/'+id+'.mp3');
                        const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
                        results[id]=+buffer.duration.toFixed(2)
                      }
                      return results
                    }""")
                    assert len(decoded) == 20 and min(decoded.values()) > 0
                    print("decoded", decoded, flush=True)
                    page.evaluate("""window.samples=[]; requestAnimationFrame(function log(){
                      samples.push(GameHost.stats());if(samples.length<512) requestAnimationFrame(log)
                    })""")
                for i, selector in enumerate(fixtures[key]["click"]):
                    if key == "tibur-ready" and i == 1:
                        assert "charge" in page.locator(selector).get_attribute("class")
                    print("click", key, selector, flush=True)
                    page.locator(selector).click()
                if key == "tibur-ready":
                    page.wait_for_function("GameHost.getState().session.battle.events.some(e=>e.type==='unit-attacked'&&e.charge)")
                    page.wait_for_timeout(830)
                    check(page,"charged","battle")
                    peak = page.evaluate("GameHost.stats().peakParticles")
                    print("peak live particles", peak, flush=True)
                    assert peak > 0
                else:
                    page.wait_for_function("GameHost.getState().report?.win")
                    page.locator('[data-ui=ack]').click()
                    if key == "tibur-final":
                        check(page, "raised", "map")
                        assert 1 in page.evaluate("GameHost.getState().held")
                        page.reload()
                        page.wait_for_function("window.GameHost && GameHost.getState().held.includes(1)")
                        page.locator('[data-ui=continue]').click()
                        page.wait_for_selector('.place.Roman[data-pick="1"]')
                    else:
                        check(page,"triumph","film")
                        assert page.evaluate("GameHost.getState().phase") == "victory"
                        assert page.locator(".arch .pennant").count() == 12
                        assert page.locator(".arch").evaluate("el=>el.scrollWidth <= el.clientWidth+1")
                        page.locator('dialog [data-ui=credits]').click()
                        page.locator('.credits').wait_for()
                        page.locator('dialog [data-ui=close]').click()
                        page.locator('dialog [data-ui=title]').click()
                        page.locator('#title [data-ui=continue]').wait_for()
                page.close()
        if "regions" in suites:
            selected = os.environ.get("THEATERS")
            regions = list(map(int, selected.split(","))) if selected else list(range(1,13))
            if not regions or any(i < 1 or i > 12 for i in regions):
                raise ValueError("THEATERS must contain chapter numbers between 1 and 12")
            for i in regions:
                key = "map-%02d" % i
                width,height = [(390,844),(884,512),(760,580),(1050,460)][(i-1)%4]
                page = open_fixture(key,False,width,height)
                page.wait_for_selector('.place')
                check(page,key,"map")
                assert page.locator(".place").count() == 11
                layout = page.evaluate("""() => {
                  const bounds=document.querySelector('#view').getBoundingClientRect();
                  const buttons=[...document.querySelectorAll('.place')].map(x=>x.getBoundingClientRect());
                  return [buttons.filter(b=>b.left<bounds.left-1||b.right>bounds.right+1||b.top<bounds.top-1||b.bottom>bounds.bottom+1).length,
                  buttons.filter((b,i)=> buttons.slice(i+1).some(a=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)).length]
                }""")
                print("label clipping and collisions", layout, flush=True)
                assert layout == [0,0], (key, layout)
                page.locator('[data-ui=march]').click()
                page.wait_for_selector('.squad')
                check(page,"field-%02d"%i,"battle")
                assert page.evaluate("GameHost.getState().chapter") == i-1
                page.close()
        assert not errors, errors
        print(mode, suites, "passed", flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    with sync_playwright() as driver:
        qualify(driver, sys.argv[1], sys.argv[2:] or ["journeys","regions"])
