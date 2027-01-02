"""Exercise the scenery service through 24 scene swaps or 12 rides on one renderer.

Set CHROMIUM and optional CAPTURE. The harness lives outside the deployed tree.
Use a validated fixtures.mjs file via FIXTURES, or generate checkpoints here.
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


BOOT = """async () => {
 const {openGame}=await import('./imperium/campaign.mjs');
 const {placementOp}=await import('./imperium/valley-space.mjs');
 const {artOps}=await import('./imperium/atelier.mjs');
 const {createVista}=await import('./imperium/vista.mjs');
 const docs={};
 for(const id of ['theater','field','scenery','atelier','effects','landscape','routes','aftermath','settlement','maneuver','siege','frontier','roam','range','valley','eagles'])
   docs[id]=await (await fetch('./imperium/'+id+'.nexus')).json();
 const engine=await openGame({...docs,operations:[...artOps,placementOp]});
 const view=await createVista(engine,docs,document.querySelector('#view'),
    ()=>{}, {motion:false,detail:false,fast:true},{play(){}});
 window.prepare=async state=>{
    const game=engine.n.campaign;
    await game.command({type:"frontier-story",state});
    const map=game.getMap();
    const target=map.sites[state.target].name;
    await view.show(game.getState(),map);
    window.engage=async()=>{
       const b=await game.command({type:"march"});
       await view.show(b,map);
       const board=b.session.battle.battle;
       return [board.features.filter(c=>c.type==='bridge').length,
         ...['attacker','defender'].map(side=>board.units.filter(u=>u.side===side).length)];
    };
    return target;
 };
 window.mount=async state=>{
    if (view.stats().ride) view.dismount();
    const game=engine.n.campaign;
    await game.command({type:"frontier-story",state});
    await view.show(game.getState(),game.getMap());
    document.body.classList.add("riding");
    await view.ride({state,storage:null,exit:()=>view.dismount()});
    return game.getMap().region;
 };
 window.stats=view.stats;
}"""


def main():
    root = Path(__file__).resolve().parents[1]
    data = os.getenv("FIXTURES")
    checkpoints = json.loads(Path(data).read_text() if data else subprocess.check_output(
        ["node", root / "tools/fixtures.mjs"]))
    gpu = "webgpu" in sys.argv
    args = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader",
            "--disable-dev-shm-usage", "--disable-gpu-watchdog"]
    if gpu:
        args += ["--enable-unsafe-webgpu", "--enable-features=Vulkan",
                 "--disable-vulkan-surface", "--use-vulkan=swiftshader"]
    errors = []
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        base = Path(tmp)
        for path in ["src", "imperium", "vendor", "multiplayer", "tactical"]:
            (base / path).symlink_to(root / "cavalry-of-rome" / path, target_is_directory=True)
        (base / "index.html").write_text(
            '<script type="importmap">{"imports":{"three":"./vendor/graphics.mjs"}}</script>'
            '<link rel="stylesheet" href="imperium/style.css">'
            '<link rel="stylesheet" href="imperium/ride.css">'
            '<div id="view" style="position:fixed;inset:0"><div class="markers"></div></div>')
        server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
        page = browser.new_page(viewport={"width": 680, "height": 398}, reduced_motion="reduce")
        page.set_default_timeout(150000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        if not gpu:
            page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
        page.goto("http://127.0.0.1:%s/" % server.server_port)
        page.evaluate(BOOT)
        counts = []
        selected = os.getenv("THEATERS")
        chapters = list(map(int, selected.split(","))) if selected else list(range(1, 13))
        for i in chapters:
            key = "map-%02d" % i
            if "ride" in sys.argv:
                state = checkpoints[key]["state"]
                region = page.evaluate("s=>mount(s)", state)
                page.wait_for_function("stats().ride?.ready")
                details = page.evaluate("stats()")
                ride = details["ride"]
                assert details["provider"] == ("WebGPU" if gpu else "WebGL2")
                assert ride["region"] == "story/%d" % (i - 1)
                assert ride["site"] == state["target"], ride
                assert ride["tiles"] == 25 and ride["pending"] == 0
                assert details["triangles"] > 10000, details
                assert page.locator(".markers").is_hidden()
                assert page.locator("[data-chart]").is_visible()
                assert region in page.locator("[data-bearing] small").inner_text()
                if os.getenv("CAPTURE"):
                    file = Path(os.environ["CAPTURE"]) / ("ride-%02d.jpg" % i)
                    page.screenshot(path=file, quality=90)
                counts.append(details["textures"])
                print(i, region, ride["tile"], details["textures"], details["calls"], flush=True)
                assert not errors, errors
                continue
            target = page.evaluate("s=>prepare(s)", checkpoints[key]["state"])
            for screen in ["map", "battle"]:
                bridges, *bases = page.evaluate("engage()") if screen == "battle" else [0,0,0]
                page.wait_for_function("s=>stats().screen===s", arg=screen)
                details = page.evaluate("stats()")
                assert details["provider"] == ("WebGPU" if gpu else "WebGL2")
                assert details["province"] == (target if screen == "battle" else None)
                assert details["crossings"] == bridges and details["sculpted"] == 83
                assert details["armyBases"] == bases, (details, bases)
                assert details["triangles"] > 10000 and details["resolution"][0] == 680
                counts.append(details["textures"])
                if os.getenv("CAPTURE"):
                    file = Path(os.environ["CAPTURE"]) / ("atlas-%02d-%s.jpg" % (i, screen))
                    page.screenshot(path=file, quality=90, timeout=180000)
                print(i, screen, target, bridges, details["textures"], details["calls"], flush=True)
                assert not errors, errors
        assert max(counts) - min(counts) <= 4, counts
        browser.close()
        server.shutdown()
        print(len(counts), "views passed")


if __name__ == "__main__":
    main()
