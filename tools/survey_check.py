"""Compare the original WebGL landscape with the campaign's input survey.
Needs a Three.js 0.185.0 installation and a local copy of commit 7db5c16f.
"""
import json, os, subprocess, tempfile, shutil
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
three=Path(os.getenv("THREE_BUILD",root/"node_modules/three/build"))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    work=Path(tmp)
    for name in ("three.module.js","three.core.js"):
        shutil.copy(three/name,work)
    for module in ("renderer","prop-safe-renderer","water-safe-renderer","army-renderer","visual-upgrade-renderer","encounter-terrain"):
        path=f"cavalry-of-rome/src/{module}.js"
        (work/Path(path).name).write_bytes(subprocess.check_output(["git","show","7db5c16f:"+path],cwd=root))
    for directory in ("vendor","imperium","src","tactical","multiplayer"):
        (work/directory).symlink_to(root/"cavalry-of-rome"/directory)
    for ver,entry in [("original","./three.module.js"),("campaign","./vendor/graphics.mjs")]:
        (work/(ver+".html")).write_text('<style>body{margin:0}</style><canvas></canvas><script type=importmap>'+json.dumps({"imports":{"three":entry}})+'</script>')
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-watchdog"])
    results=[]
    for ver in ("original","inline","campaign"):
        page=browser.new_page(viewport={"width":1280,"height":720})
        page.on("pageerror",lambda e:print(e.stack))
        page.on("response",lambda r: print(r.status,r.url,flush=True) if r.status>=400 else None)
        page.on("console",lambda m: print(m.text[:180],flush=True) if m.type=="error" else None)
        entry="original" if ver=="original" else "campaign"
        page.goto(f"http://127.0.0.1:{server.server_port}/{entry}.html")
        info=page.evaluate("""async version=>{
          let geo;
          if(version==="original"){
            const {createRenderer}=await import('./visual-upgrade-renderer.js');
            const {scene,renderer,camera}=await createRenderer(document.querySelector('canvas'));
            camera.lookAt(620+Math.sin(-.08)*Math.cos(.72),2100-Math.sin(.72),4700-Math.cos(-.08)*Math.cos(.72));
            scene.traverse(o=>{if(o.geometry?.attributes.position?.count===271441)geo=o.geometry});
            renderer.render(scene,camera);
          }else{
            const {originalSurvey}=await import('./imperium/valley-ground.mjs');
            const {takeSurvey}=await import('./imperium/survey-loader.mjs');
            if(version==="inline")window.Worker=undefined;
            const samples=await takeSurvey();
            if(version==="campaign" && samples.heights?.length!==271441)throw Error("Missing worker grid");
            if(version==="inline" && samples.heights)throw Error("Expected inline sampling");
            geo=originalSurvey({},samples).atlas.terrain.geometry;
          }
          const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),b=>b.toString(16).padStart(2,"0")).join("");
          const result={index:await hash(geo.index.array)};
          for(const k of ["position","normal","color"])result[k]=await hash(geo.attributes[k].array);
          return result;
        }""",ver)
        print(ver,info,flush=True)
        if ver=="original" and os.getenv("CAPTURE"):
            page.screenshot(path=str(Path(os.environ["CAPTURE"])/"original.jpg"),quality=92)
        if ver=="campaign":
            metrics=page.evaluate("""async()=>{
              const {openGame}=await import("./imperium/campaign.mjs");
              const {placementOp,toWorld}=await import("./imperium/valley-space.mjs");
              const {storyGround}=await import("./imperium/valley-ground.mjs");
              const docs={};
              for(const id of ["theater","field","landscape","routes","aftermath","settlement","maneuver","siege","frontier","roam","range","valley"])
                docs[id]=await (await fetch("./imperium/"+id+".nexus")).json();
              const engine=await openGame({...docs,operations:[placementOp]});
              const land=await storyGround(engine,docs,{});
              let centers=0,bridges=0,overlaps=[],maxGap=0;
              for(const site of land.sites){
                for(const other of land.sites)if(site!==other&&Math.hypot(site.x-other.x,site.z-other.z)<site.r+other.r)overlaps.push(site.name);
                if(!site.land)continue;
                for(const cell of site.land.cells){
                  const [x,z]=toWorld(site,cell.x,cell.z);
                  const y=land.height(x,z);
                  if(!Number.isFinite(y))throw Error(site.name);
                  if(cell.type==="bridge"){
                    if(land.blocked(x,z))throw Error("Closed bridge in "+site.name);
                    bridges++;
                  }
                  maxGap=Math.max(maxGap,Math.abs(y-site.base-(cell.h-.26)*site.scale));
                  centers++;
                }
              }
              let seam;
              for(let z=-96;z<=96&&!seam;z+=16)for(let x=-100;x<=100;x+=.5){
                const here=d=>land.stream.here(x,z+d).frame.id;
                if(here(-.6)!=="0/0"||here(.65)==="0/0"||here(.65)!==here(2.5))continue;
                if([-1,0,1,2].some(d=>land.blocked(x,z+d)))continue;
                if(land.sites.some(s=>Math.hypot(s.x-x,s.z-z)<s.r+1))continue;
                seam={x,z:z-.6,to:here(.65)};break;
              }
              return {centers,bridges,maxGap,overlaps,seam};
            }""")
            print("Runtime survey",metrics,flush=True)
            assert not metrics["overlaps"] and metrics["centers"]==7320 and metrics["bridges"]==129
            assert metrics["maxGap"] < .01
        results.append(info)
        page.close()
    assert results[0]==results[1]==results[2]
    browser.close()
    server.shutdown()
