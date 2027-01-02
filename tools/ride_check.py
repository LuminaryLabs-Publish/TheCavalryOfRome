"""Exercise the riding controls in the shipped player. Pass seam, frontier or phone
to check a story boundary, a treaty crossing or the 390-pixel viewport.
"""
import functools,os,sys,threading,json,subprocess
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
    page=browser.new_page(viewport=({"width":390,"height":790} if "phone" in sys.argv else {"width":720,"height":612}),ignore_https_errors=bool(os.getenv('BASE_URL')))
    page.set_default_timeout(120000)
    errors=[]
    page.on('console',lambda m:errors.append(m.text[:360]) if m.type=='error' or 'March view interrupted' in m.text else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.add_init_script("""Object.defineProperty(navigator,"gpu",{value:undefined});
        localStorage.setItem("rome.options", JSON.stringify({motion:false,detail:false,fast:true,music:false,sound:false}))""")
    if fallback:
        page.add_init_script("""const ctx=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:ctx.call(this,k,...a)}""")
    page.on("pageerror",lambda e:print("ERROR",e.stack,flush=True))
    page.on("console",lambda m:print(m.text[:235],flush=True) if m.type=="error" else None)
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
    frontier = 'frontier' in sys.argv
    seam = 'seam' in sys.argv
    if frontier or seam:
        # Restore an actual treaty and a route position on the last approach.
        # All input after resume runs through the public controls.
        data = subprocess.check_output(["node","--input-type=module","-e", """
            import {readdirSync,readFileSync} from 'node:fs';
            import {openGame} from './campaign.mjs';
            import {crossings} from './riding.mjs';
            const docs=Object.fromEntries(readdirSync('.').filter(n=>n.endsWith('.nexus'))
                .map(n=>[n.split('.')[0],JSON.parse(readFileSync(n))]));
            const g=(await openGame(docs)).n.campaign;
            const frontier=process.argv[1]==='frontier';
            if(frontier){
                await g.command({type:'frontier-new',seed:276});
                await g.command({type:'frontier-works'});
                await g.command({type:'frontier-pact'});
            }
            const w=await g.ridingGround();
            const gate=crossings(w,g.getMap()).find(g=>g.side==='east');
            // A dry boundary on the valley survey crosses tile z=48.
            const p=frontier?{x:gate.x-.4,z:gate.z,yaw:Math.PI/2}:{x:51.5,z:47.4,yaw:Math.PI};
            console.log(JSON.stringify({state:g.getState(),ride:{...p,key:w.key,
                revision:frontier?w.profile.revision:3,pitch:.54,distance:6.9,travel:0}}));
        """, "frontier" if frontier else "story"],cwd=root/"imperium")
        saved=json.loads(data)
        if frontier:
            page.evaluate("""({state,ride})=>{
               localStorage.setItem('rome.frontier.1',JSON.stringify(state));
               localStorage.setItem('rome.ride.frontier.1',JSON.stringify(ride));
            }""",saved)
            click("border-menu")
            click("border-resume")
            page.wait_for_selector('dialog [data-ui="explore"]')
        else:
            click("begin");click("start-normal")
            page.wait_for_selector('.place')
            page.evaluate("r=>localStorage.setItem('rome.ride.1',JSON.stringify(r))",saved["ride"])
    else:
        click('begin');click('start-normal')
        page.wait_for_selector('.place')
    if "phone" in sys.argv:
        assert page.evaluate("innerWidth===390")
    original=state()
    def snap(label):
        data=page.evaluate('GameHost.stats().ride')
        print(label,data,flush=True)
        if os.getenv("CAPTURE"):
            page.wait_for_timeout(430)
            shot=page.screenshot(path=str(Path(os.environ["CAPTURE"])/(label+".jpg")),animations='disabled',quality=90)
            assert len(shot)>34000, "Terrain absent from "+label
        assert not errors,errors
        return data
    def mount():
        click("explore")
        page.wait_for_function("GameHost.stats().ride?.ready")
        assert page.evaluate("GameHost.stats().screen")=="ride"
    def press(key):
        page.keyboard.down(key)
        page.wait_for_timeout(1200)
        page.keyboard.up(key)
        page.wait_for_timeout(300)
    if frontier or seam:
        mount()
        start=snap("west" if frontier else "north")
        assert start["district"]=="0/0"
        target="1/0"
        page.keyboard.down("w")
        page.wait_for_function("d=>GameHost.stats().ride.district===d",arg=target)
        page.keyboard.up("w")
        page.wait_for_function("GameHost.stats().ride.tiles===25 && GameHost.stats().ride.pending===0")
        after=snap("beyond")
        assert state()==original
        page.locator("[data-chart]").click()
        page.wait_for_selector("#ride-chart")
        if os.getenv("CAPTURE"):
            page.screenshot(path=str(Path(os.environ["CAPTURE"])/"compass.jpg"),quality=90)
        assert page.locator("#ride-chart .stops button").count()==11
        assert page.evaluate("document.querySelector('#ride-chart').scrollWidth<=document.querySelector('#ride-chart').clientWidth")
        if frontier:
            assert page.locator("#ride-chart .regions button").count()==5
            page.locator("[data-hide]").click()
            page.locator("[data-enter]").click()
            page.wait_for_function("GameHost.stats().ride?.ready && GameHost.stats().ride.region==='front/276/1/0'")
            moved=snap("east")
            for k in ["x","z","y","pitch","yaw","distance","travel"]:
                assert abs(moved[k]-after[k]+(306 if k=="x" else 0))<.0001, k
            assert state()["frontier"]["serial"]==2
            assert page.evaluate("localStorage.getItem('rome.1')===null")
        else:
            assert page.locator("#ride-chart .regions button").count()==12
            page.locator("#ride-chart .regions button",has_text="Italia").click()
            assert page.locator("[data-bearing] b").inner_text()=="Italia"
            assert state()==original
            assert after["created"]>=30
            assert after["region"]=="story/0"
        print("Mounted crossing passed",target,flush=True)
    else:
        mount()
        start=snap("pass")
        press("w")
        after=snap("stride")
        assert after["travel"]>0 and after["y"]!=start["y"]
        page.keyboard.press("Escape")
        page.wait_for_function("!GameHost.stats().ride")
        assert state()==original
        mount()
        same=snap("resume")
        assert abs(same["x"]-after["x"])<.01
        page.locator("[data-enter]").click()
        page.wait_for_selector(".squad")
        assert state()["day"]==2
        assert state()["session"]["battle"]["battle"]["land"]["key"]=="0/1"
        print("Tibur ride passed",errors,flush=True)
        click("retreat")
        click("resign")
        click("ack")
        page.wait_for_function("GameHost.stats().ride?.ready")
        back=snap("return")
        assert abs(back["x"]-after["x"])<.01
        print("Report to saddle passed",flush=True)
    assert not errors
    browser.close()
service.shutdown()
