"""Repack the editable hero gallery. Pass catalog.json and a destination folder."""
import sys,json
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from pack import Archive

def rebake(catalog,output):
    pack=Archive()
    for model in json.loads(Path(catalog).read_text()):
        base=bpy.data.objects[model['id']]
        group=base.users_collection[0]
        objects=[o for o in group.objects if o.parent == base and o.type=='MESH']
        if not objects:
            raise ValueError('No editable geometry for '+base.name)
        for obj in objects:
            if obj.modifiers or not obj.matrix_basis.is_identity:
                raise ValueError('Apply modifiers and local transforms to '+obj.name)
            mesh=obj.data
            if mesh.validate():
                raise ValueError('Invalid mesh '+mesh.name)
            for i in mesh.attributes['part'].data:
                if not 0<=i.value<len(model['parts']):
                    raise ValueError('Unknown part on '+mesh.name)
        pack.append(model['id'],objects)
    out=Path(output)
    out.mkdir(exist_ok=True,parents=True)
    pack.save(out,'hero')

if __name__=='__main__':
    rebake(*sys.argv[sys.argv.index('--')+1:])
