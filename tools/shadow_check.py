"""Exercise the adaptive frame path using controlled frame times in Chromium."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
import threading

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


BOOT = """async () => {
  const {openGame} = await import('./imperium/campaign.mjs');
  const {artOps} = await import('./imperium/atelier.mjs');
  const {createVista} = await import('./imperium/vista.mjs');
  const docs = {};
  for (const id of ['theater','field','scenery','atelier','effects','landscape','routes','aftermath','settlement','maneuver','siege','frontier'])
    docs[id] = await (await fetch('./imperium/'+id+'.nexus')).json();
  const engine = await openGame({...docs, operations:artOps});
  const game = engine.n.campaign;
  const settings = {detail:true, motion:true, fast:true};
  const root = document.createElement('div');
  root.id = 'view';
  root.style.cssText = 'position:fixed;inset:0';
  root.innerHTML = '<div class="markers"></div>';
  document.body.appendChild(root);
  // Drive only the game animation clock. All render calls use the shipped backend.
  const schedule = window.requestAnimationFrame.bind(window);
  let callback, now = performance.now();
  window.requestAnimationFrame = cb => {
    if (cb.name !== 'animate') return schedule(cb);
    callback = cb;
    return 1;
  };
  const {WebGPURenderer} = await import('./vendor/graphics.mjs');
  const render = WebGPURenderer.prototype.render;
  let sceneRoot, backend;
  WebGPURenderer.prototype.render = function(scene, camera) {
    if (scene.isScene && scene.fog) { sceneRoot = scene; backend = this; }
    return render.call(this, scene, camera);
  };
  const view = await createVista(engine,docs,root,()=>{},settings,{play(){}});
  const map = game.getMap();
  await view.show(game.getState(),map);
  view.focus(0,0,1);
  now = performance.now();
  window.frame = async (step) => {
    if (step.detail !== undefined) { settings.detail = step.detail; view.resize(); }
    if (step.battle) await view.show(await game.command({type:'march'}),map);
    callback(now += step.dt);
    const sun = sceneRoot.children.find(c=>c.isDirectionalLight && c.castShadow);
    const stats = view.stats();
    let far = 0, casting = 0;
    sceneRoot.traverseVisible(m => {
      if (m.isInstancedMesh && m.name.startsWith('far/')) {
        far += m.count;
        if (m.castShadow) casting += m.count;
      }
    });
    return {provider:stats.provider, limited:stats.limited, screen:stats.screen,
      shadows:backend.shadowMap.enabled, width:sun.shadow.map?.width, far, casting};
  };
}"""


def check():
    root = Path(__file__).resolve().parents[1] / 'cavalry-of-rome'
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    gpu = 'webgpu' in sys.argv
    args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage',
            '--disable-gpu-watchdog', '--disable-accelerated-2d-canvas']
    if gpu:
        args += ['--enable-unsafe-webgpu', '--enable-features=Vulkan',
                 '--disable-vulkan-surface', '--use-vulkan=swiftshader']
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=args)
        page = browser.new_page(viewport={'width': 520, 'height': 320})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda msg: errors.append(msg.text[:250]) if msg.type == 'error' else None)
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        if not gpu:
            page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
        page.route('**/shadow-check', lambda route: route.fulfill(content_type='text/html', body='<link rel="stylesheet" href="./imperium/style.css"><body></body>'))
        page.goto('http://127.0.0.1:%d/shadow-check' % server.server_port)
        page.evaluate(BOOT)
        results = []
        def tick(name, dt, **changes):
            state = page.evaluate('step=>frame(step)', dict(dt=dt, **changes))
            print(name, state, flush=True)
            assert state['provider'] == ('WebGPU' if gpu else 'WebGL2')
            assert not errors, errors
            if os.getenv('CAPTURE') and name not in ('slow1', 'slow2', 'slow3'):
                page.screenshot(path=Path(os.environ['CAPTURE'])/(name+'.png'), timeout=180000)
            results.append(state)
            return state

        assert not tick('normal', 16)['limited']
        for i in range(4):
            tick('slow'+str(i+1), 450)
        assert results[-1]['limited']
        assert all(s['shadows'] and s['width'] == 2048 for s in results)
        assert results[-1]['far'] > 0
        assert all(s['far'] == s['casting'] for s in results)
        assert not tick('disabled', 36, detail=False)['shadows']
        assert tick('restored', 36, detail=True)['shadows']
        battle = tick('encounter', 450, battle=True)
        assert battle['screen'] == 'battle' and battle['limited'] and battle['shadows']
        assert battle['far'] == battle['casting']
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    check()
