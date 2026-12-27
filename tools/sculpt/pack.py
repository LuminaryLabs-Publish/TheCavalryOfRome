"""Compile the actual Blender surfaces, preserving split normals and material IDs."""
from collections import defaultdict
import struct,gzip,json
from pathlib import Path

def encode(objects):
    # Triangle corners share a position except at intentional hard edges.
    indices=bytearray()
    stream=bytearray()
    lut={}
    for obj in objects:
        mesh=obj.data
        mesh.calc_loop_triangles()
        ids=mesh.attributes['part'].data
        shades=mesh.attributes['shade'].data
        records=[]
        for i,v in enumerate(mesh.vertices):
            x,y,z=v.co
            records.append((round(x*8192),round(z*8192),round(-y*8192),ids[i].value,round(shades[i].value*150)))
        corners=mesh.corner_normals
        loops=mesh.loops
        for tri in mesh.loop_triangles:
            for loop in tri.loops:
                x,y,z,part,gain=records[loops[loop].vertex_index]
                a,b,c=corners[loop].vector
                key=(x,y,z,round(127*a),round(127*c),round(-127*b),part,gain)
                if key not in lut:
                    lut[key]=len(lut)
                    stream+=struct.pack('<hhhbbbBB',*key)
                indices+=struct.pack('<H',lut[key])
    return len(lut),len(indices)//6,stream+indices

class Archive:
    def __init__(self):
        self.table={}
        self.data=bytearray()
    def append(self,key,objects):
        v,t,data=encode(objects)
        assert v>0 and t>0 and v<65536
        self.table[key]=[len(self.data),v,t]
        self.data+=data
    def save(self,out,tier):
        table=json.dumps(self.table,separators=(',',':')).encode('ascii')
        payload=struct.pack('<4sI',b'CR01',len(table))+table+self.data
        (out/(tier+'.nmb')).write_bytes(gzip.compress(payload,compresslevel=7,mtime=0))
        print(tier,len(self.table),'meshes',sum(t for off,v,t in self.table.values()),'triangles')
