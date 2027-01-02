"""Exercise the shipped browser entry point with real controls and an isolated save.
Use BASE_URL for a running server or published Pages URL. No service mocks.
"""
import json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base=os.getenv("BASE_URL")
if not base:
    from functools import partial
    from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
    from threading import Thread
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=os.getenv("SOURCE",root/"cavalry-of-rome")))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/"
out=Path(os.getenv("CAPTURE","/tmp/valley"))
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1] if len(sys.argv)>1 else "play"
gpu="gpu" in sys.argv
moving="motion" in sys.argv
mobile="phone" in sys.argv
errors=[]
def log(*args):
    print(*args,flush=True)
with sync_playwright() as p:
    args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-watchdog","--disable-dev-shm-usage"]
    if gpu:args+=["--enable-unsafe-webgpu","--enable-features=Vulkan","--disable-vulkan-surface","--use-vulkan=swiftshader"]
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=args)
    page=browser.new_page(ignore_https_errors=bool(os.getenv("BASE_URL")),reduced_motion="no-preference" if moving else "reduce",
      viewport={"width":390,"height":844} if mobile else {"width":1280,"height":720},has_touch=mobile)
    page.set_default_timeout(150000)
    page.on("pageerror",lambda e:(log("error",str(e),e.stack[:1300]),errors.append(str(e))))
    page.on("console",lambda m: (log(m.type,m.text[:900]),errors.append(m.text[:500])) if m.type=="error" else (log("warning",m.text[:450]) if m.type=="warning" else None))
    page.on("response",lambda r: (log("http",r.status,r.url),errors.append(r.url)) if r.status>=400 else None)
    page.on("requestfailed",lambda r: log("request failed",r.url,r.failure))
    opts=dict(motion=moving,fast=not moving,sound=False,music=False,ambience=False,detail=gpu)
    if not gpu:page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
    page.add_init_script("localStorage.setItem('rome.options',JSON.stringify("+json.dumps(opts)+"))")
    selector=lambda name:'[data-ui="'+name+'"]'
    def state():return page.evaluate("GameHost.getState()")
    def stats():return page.evaluate("GameHost.stats()")
    def wait(expr):
        page.wait_for_function("()=>("+expr+")",polling=180)
    def click(q):
        log("click",q)
        e=page.locator(q).filter(visible=True).last
        if mobile:e.tap()
        else:e.click()
    def press(name):click(selector(name))
    def snap(name):
        page.wait_for_timeout(600)
        log(name,stats())
        shot=page.screenshot(path=str(out/(name+".jpg")),quality=92)
        assert len(shot)>23000
        if not moving and stats()["screen"]=="battle":
            covered=page.evaluate("""() => [...document.querySelectorAll(".markers [data-pick]:not([hidden])")].filter(b=>{
                const r=b.getBoundingClientRect();
                return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }).map(b=>b.dataset.pick)""")
            assert not covered, ("Covered battle controls",covered)
        assert not errors,errors[:3]
    def boot():
        page.goto(base,wait_until="domcontentloaded",timeout=150000)
        wait("!!window.GameHost")
        log("title",stats()["provider"])
        assert stats()["provider"]==("WebGPU" if gpu else "WebGL2")
    def loaded(mode):
        wait("GameHost.stats().world?.mode==='"+mode+"' && GameHost.stats().screen==='"+("map" if mode=="overlook" else mode)+"' && !document.querySelector('[aria-busy=true]')")
    boot()
    if mode=="resume":
        fixture=json.loads(subprocess.check_output(["node","tools/fixtures.mjs","--tibur"],cwd=root))["tibur-final"]
        page.evaluate("s=>localStorage.setItem('rome.1',JSON.stringify(s))",fixture["state"])
        page.reload(wait_until="domcontentloaded")
        wait("!!window.GameHost")
        press("continue")
        loaded("battle")
        snap("before-capture")
        for q in fixture["click"]:click(q)
        wait("GameHost.getState().phase==='report'")
        press("ack")
        loaded("overlook")
        snap("after-capture")
        saved=state()
        assert saved["held"]==[0,1]
        page.reload(wait_until="domcontentloaded")
        wait("!!window.GameHost")
        press("continue")
        loaded("overlook")
        snap("restored")
        assert state()==saved
    else:
        press("begin");press("start-normal")
        if mode=="before":
            wait("GameHost.stats().screen==='map'")
            snap("before")
        else:
            loaded("overlook")
            snap("overlook")
            info=stats()["world"]
            assert [info[k] for k in ("size","sourceVertices","fields","chapters","rivers","lakes","bridges","tradeRoads")]==[18000,271441,120,12,7,6,7,204]
            initial=state()
            if mode=="staff":
                press("road-2")
                wait("GameHost.getState().target===2")
                press("road-1")
                wait("GameHost.getState().target===1")
                press("quarters")
                press("manage-0")
                press("works-0-1")
                wait("GameHost.getState().staff?.works[0]===1")
            if mode in ("campaign","staff"):
                press("quarters")
                press("hire-heavy")
                wait("GameHost.getState().roster.length===5")
                press("stance-1")
                wait("GameHost.getState().stance===1")
            if mode=="staff":
                press("explore")
                wait("GameHost.stats().ride?.ready")
                click("[data-recon]")
                wait("GameHost.getState().staff?.sights===2")
                press("wing-1")
                wait("GameHost.getState().staff?.approach===1")
                press("writ")
                wait("GameHost.getState().staff?.pledge===1")
                wait("!!document.querySelector('dialog[open] [data-ui=commitwing]')")
                snap("scouted")
                press("commitwing")
                loaded("battle")
                assert state()["session"]["wing"]==1 and state()["session"]["writ"]
                assert stats()["soldiers"]>stats()["reserves"]>100
                snap("cohort")
                saved=state()
                page.reload(wait_until="domcontentloaded")
                wait("!!window.GameHost")
                press("continue")
                loaded("battle")
                assert state()==saved
            if mode=="march":
                press("march")
                if moving:
                    wait("GameHost.stats().world?.mode==='march'")
                    snap("march")
                loaded("battle")
                if moving:page.wait_for_timeout(1700)
                snap("deployment")
            elif mode in ("play","campaign"):
                press("left")
                wait("GameHost.stats().world.yaw!=="+str(info["yaw"]))
                press("fit")
                press("atlas")
                click('.survey-stops [data-ui="locate-1"]')
                wait("!document.querySelector('dialog[open]')")
                press("explore")
                wait("GameHost.stats().ride?.ready")
                snap("riding")
                assert stats()["ride"]["tiles"]==25
                click("[data-chart]")
                click("[data-hide]")
                if not mobile:
                    page.keyboard.down("Shift")
                    page.keyboard.down("w")
                    wait("GameHost.stats().ride.travel>0.16")
                    page.keyboard.up("w")
                    page.keyboard.up("Shift")
                    log("gallop",stats()["ride"])
                assert state()["day"]==initial["day"]
                click("[data-enter]")
                loaded("battle")
                snap("battle")
            if mode in ("campaign","staff"):
                for _ in range(150):
                    if state()["phase"]!="battle":break
                    press("delegate")
                    page.wait_for_timeout(110)
                wait("GameHost.getState().phase==='report'")
                assert state()["report"]["win"]
                press("ack")
                loaded("overlook")
                wait("GameHost.getState().phase==='map'")
                assert state()["held"]==[0,1]
                assert page.locator('.place.Roman[data-pick="1"]').is_visible()
                snap("captured")
                saved=state()
                page.reload(wait_until="domcontentloaded")
                wait("!!window.GameHost")
                press("continue")
                loaded("overlook")
                assert state()==saved
                assert page.locator('.place.Roman[data-pick="1"]').is_visible()
                snap("restored")
                if mode=="staff":
                    assert state()["staff"]["works"][0]==1
                    press("pause")
                    press("settings")
                    with page.expect_download() as backup:
                        press("storyexport")
                    path=backup.value.path()
                    assert json.loads(path.read_text())==saved
                    with page.expect_file_chooser() as chooser:
                        press("storyimport")
                    chooser.value.set_files(str(path))
                    click("#restore-story")
                    wait("!document.querySelector('dialog[open]')")
                    loaded("overlook")
                    assert state()==saved
            if mode in ("play","march"):
                assert stats()["world"]["site"]==info["site"]
                assert stats()["world"]["field"]=="0/1"
                assert state()["day"]==initial["day"]+1
                press("delegate")
                wait("GameHost.getState().session.battle.events.length>0")
                if mode=="play":
                    saved=state()
                    page.reload(wait_until="domcontentloaded")
                    wait("!!window.GameHost")
                    press("continue")
                    loaded("battle")
                    assert state()==saved
                    snap("resumed-battle")
    log("PASS",mode,base)
    assert not errors,errors[:3]
    browser.close()
