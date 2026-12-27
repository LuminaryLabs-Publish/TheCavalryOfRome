"""Stage the nine master tree forms without editing the campaign source."""
import sys
from pathlib import Path
import bpy

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True, parents=True)
names = [family + suffix for family in ('oak', 'pine', 'cypress')
         for suffix in ('', '-1', '-2')]
for collection in bpy.context.scene.collection.children:
    key = collection.name.split(' • ')[0]
    collection.hide_render = key not in names
    if not collection.hide_render:
        obj = bpy.data.objects[key]
        i = names.index(key)
        obj.location = ((i-4)*1.84,0,0)
        obj.rotation_euler.z = .2 if i%2 else -.19
bpy.ops.mesh.primitive_plane_add(size=100, location=(0,0,-.002))
mat = bpy.data.materials.new('Warm studio clay')
mat.diffuse_color = (.70,.60,.43,1)
bpy.context.object.data.materials.append(mat)
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 3
bpy.ops.wm.save_as_mainfile(filepath=str(out/'input.blend'),compress=False,copy=True)
