"""Build a Blender scene from the Nexus catalog and export its triangulated models."""
import sys, json
from pathlib import Path
from collections import defaultdict
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from forms import form, figures
from pack import Archive
from groves import grove
from masonry import architecture

trees={'oak','pine','cypress'}
supplies={'field','rock','rome','enemy','bridge','ship'}
materials={}

def material(p):
    key=p['c']+' '+p['finish']
    if key not in materials:
        m=bpy.data.materials.new(key)
        m.diffuse_color=tuple((c/255)**2.2 for c in bytes.fromhex(p['c'][1:]))+(1,)
        m.metallic=.31 if p['finish']=='metal' else 0
        m.roughness=.37 if m.metallic else .72
        materials[key]=m
    return materials[key]

def craft(model,tier,location):
    family,variant,parts=model['family'],model['variant'],model['parts']
    hero=tier=='hero'
    soldier=family.startswith(('attacker','defender'))
    pieces=defaultdict(list)
    def emit(i,v,f,shades=None,smooth=True):
        assert 0<=i<len(parts) and len(v)>0 and (shades is None or len(v)==len(shades))
        pieces[parts[i].get('rig','fixed')].append((i,v,f,shades,smooth))
    if family in trees:
        grove(family,variant,tier,parts,emit)
    else:
        for i,p in enumerate(parts):
            if soldier and family.endswith('heavy') and i<3: continue
            if not hero and p['detail']>1: continue
            form(i,p,emit,hero,soldier)
        if soldier: figures(family,parts,hero,emit)
        elif family in supplies:
            from props import props
            props(family,variant,tier,parts,emit)
        else: architecture(family,variant,tier,parts,emit)
    collection=bpy.data.collections.new(model['id']+' • '+model['title'])
    bpy.context.scene.collection.children.link(collection)
    base=bpy.data.objects.new(model['id'],None)
    base.empty_display_size=.11
    base.location=location
    collection.objects.link(base)
    objects=[]
    for joint,batch in pieces.items():
        vertices,faces,ids,gain,smoothing,slots=[],[],[],[],[],[]
        for i,vs,fs,shades,smooth in batch:
            start=len(vertices)
            vertices.extend((x,-z,y) for x,y,z in vs)
            faces.extend(tuple(start+k for k in f) for f in fs)
            ids.extend([i]*len(vs))
            gain.extend(shades if shades is not None else [1]*len(vs))
            smoothing.extend([smooth]*len(fs))
            slots.extend([material(parts[i])]*len(fs))
        mesh=bpy.data.meshes.new(model['id']+' • '+joint)
        mesh.from_pydata(vertices,[],faces)
        mesh.update()
        if mesh.validate(): raise ValueError('Invalid surface '+mesh.name)
        for attr,kind,data in [('part','INT',ids),('shade','FLOAT',gain)]:
            mesh.attributes.new(attr,kind,'POINT').data.foreach_set('value',data)
        slot_index={v:k for k,v in enumerate(dict.fromkeys(slots))}
        for m in slot_index: mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',[slot_index[m] for m in slots])
        mesh.polygons.foreach_set('use_smooth',smoothing)
        mesh.update()
        o=bpy.data.objects.new(mesh.name,mesh)
        collection.objects.link(o)
        o.parent=base
        o['joint']=joint
        objects.append(o)
    return objects

def stage():
    for name,energy,angle,color in [('Warm key',3.1,(.72,-.34,-.52),(1,.87,.71)),('Sky fill',1.6,(-.8,.82,1),(.72,.82,1))]:
        lamp=bpy.data.lights.new(name,'SUN')
        lamp.energy=energy
        lamp.color=color
        lamp.angle=.28
        obj=bpy.data.objects.new(name,lamp)
        obj.rotation_euler=angle
        bpy.context.scene.collection.objects.link(obj)
    world=bpy.data.worlds.new('Parchment')
    world.color=(.68,.606,.49)
    bpy.context.scene.world=world
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D': area.spaces.active.shading.color_type='MATERIAL'

def main(source,output,*args):
    out=Path(output).resolve()
    out.mkdir(exist_ok=True,parents=True)
    models=json.loads(Path(source).read_text())
    proof='proof' in args
    if proof: models=[next(m for m in models if m['id']=='attackerheavy-1')]
    for tier in (['hero'] if proof else ['hero','play','far']):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        materials.clear()
        pack=Archive()
        for j,m in enumerate(models):
            if tier=='far' and m['family'] not in trees: continue
            loc=(0,0,0) if proof else ((j%10-4.5)*2.98,(4-j//10)*3.45,0)
            objects=craft(m,tier,loc)
            pack.append(m['id'],objects)
        if tier=='hero':
            stage()
            bpy.ops.wm.save_as_mainfile(filepath=str(out/'input.blend'),compress=False)
            if not proof:
                bpy.ops.wm.save_as_mainfile(filepath=str(out/'Miniatures.blend'),compress=True,copy=True)
        if not proof: pack.save(out,tier)
if __name__=='__main__': main(*sys.argv[sys.argv.index('--')+1:])
