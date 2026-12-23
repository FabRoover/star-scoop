from pathlib import Path
import hashlib
import numpy as np
import trimesh
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
import struct, json, random

source = Path('mountain.glb')
assert hashlib.sha256(source.read_bytes()).hexdigest() == '361b97fe21ab224a817302f4cf981dc81860337b7ab2dfe6b0f64bae20095cda'
model = trimesh.load(source, force='mesh', process=False)
model.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=4)
data = np.array(model.vertices)
data = data[data[:,1]>-.526]
def unit(v):
    return v / np.linalg.norm(v,axis=-1,keepdims=True)
random.seed(200)
rng=np.random.default_rng(200)
# Discard the square base and wrap two copies of the rocky slopes around the core.
data=(data+[.02,.505,.06])*[1,.76,1]
data=unit(data)*(1+.38*(np.linalg.norm(data,axis=-1,keepdims=True)-.8))
data=np.concatenate([data,Rotation.from_euler('y',113,degrees=True).apply(data*[1,-1,1])])
data=Rotation.from_euler('zx',[36,-13],degrees=True).apply(data)
data-=(data.min(0)+data.max(0))*.5
data/=data.max(0)
hull=ConvexHull(data)
faces=hull.simplices.copy()
p=data[faces]
negative=(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])*hull.equations[:,:3]).sum(-1)<0
faces[negative]=faces[negative,::-1]
print('Hull faces',len(faces))
cells=trimesh.creation.icosphere(subdivisions=0).vertices
cells=Rotation.from_euler('xyz',[22,67,3],degrees=True).apply(cells)
cells=unit(cells+rng.normal(0,.14,cells.shape))
def clip(poly,normal,offset):
    new=[]
    ds=poly@normal-offset
    for i in range(len(ds)):
        j=i-1
        if (ds[i]>0)!=(ds[j]>0):
            new.append(poly[j]+(poly[i]-poly[j])*ds[j]/(ds[j]-ds[i]))
        if ds[i]>0:new.append(poly[i])
    return np.array(new)
def tint(color,coef):
    return np.clip((np.array(color)/255)**2.2*coef,0,1).tolist()
def surfaces():
    palette=[[186,49,65],[169,40,65],[211,60,59],[214,60,55],[169,44,68],[161,44,74],[214,59,62],[214,58,51],[208,64,62],[166,44,68],[188,52,68],[181,46,73]]
    for i,cell in enumerate(cells):
        ns=unit(cell[None,:]-np.delete(cells,i,axis=0))
        off=rng.uniform(.037,.062,len(ns))
        for face in faces:
            poly=data[face]
            if ((poly@ns.T-off).max(0)<=0).any():continue
            for n,o in zip(ns,off):
                poly=clip(poly,n,o)
                if len(poly)<3:break
            if len(poly)<3:continue
            main=tint(palette[i],rng.uniform(.79,1.14))
            for j in range(2,len(poly)):
                yield poly[[0,j-1,j]],main
            for j,b in enumerate(poly):
                a=poly[j-1]
                if not (abs(ns@((a+b)*.5)-off)<1e-5).any():continue
                # Molten edges and illuminated bevel.
                v=ns[np.argmin(((a+b)*.5)@ns.T-off)]
                a1,b1=a*.964-v*.012,b*.964-v*.012
                a2,b2=a*.929-v*.012,b*.929-v*.012
                for tri in ([a,b1,b],[a,a1,b1]):
                    yield np.array(tri),tint([255,105,53],1)
                for tri in ([a1,b2,b1],[a1,a2,b2]):
                    yield np.array(tri),tint([255,73,27],1)
M=[dict(name='Volcanic shell',pbrMetallicRoughness=dict(roughnessFactor=.66,metallicFactor=.06),emissiveFactor=[.03,.003,.005]),dict(name='Lava',emissiveFactor=[1,.37,.01],pbrMetallicRoughness=dict(baseColorFactor=[1,.31,.015,1],roughnessFactor=.74,metallicFactor=0))]
D=dict(asset=dict(version='2.0',generator='Star Scoop',copyright='Adapted from Scenario 3D Collection, Meshy 7.1, scenario:asset_C5PMkQ13mwg9UrEkfCRp6jCP, CC BY 4.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name='Meteor',mesh=0)],meshes=[dict(name='Meteor',primitives=[])],materials=M,accessors=[],bufferViews=[])
buf=bytearray()
def pack(points):
    b=points.astype('<f4').tobytes()
    idx=len(D['accessors'])
    D['bufferViews'].append(dict(buffer=0,byteLength=len(b),byteOffset=len(buf),target=34962))
    D['accessors'].append(dict(bufferView=idx,componentType=5126,count=len(points),type='VEC3',min=points.astype('<f4').min(0).tolist(),max=points.astype('<f4').max(0).tolist()))
    buf.extend(b)
    return idx
def mesh(material,tris):
    vs=[]
    ns=[]
    cs=[]
    for f,col in tris:
        n=np.cross(f[1]-f[0],f[2]-f[0])
        if np.linalg.norm(n)<1e-6:continue
        vs.extend(f)
        ns.extend([unit(n)]*3)
        cs.extend([col]*3)
    unique,ids=np.unique(np.hstack((vs,np.round(ns,6),cs)).astype('<f4'),axis=0,return_inverse=True)
    a=dict(POSITION=pack(unique[:,:3]),NORMAL=pack(unique[:,3:6]))
    if material==0:a['COLOR_0']=pack(unique[:,6:])
    b=ids.astype('<u2').tobytes()
    idx=len(D['accessors'])
    D['bufferViews'].append(dict(buffer=0,byteLength=len(b),byteOffset=len(buf),target=34963))
    D['accessors'].append(dict(bufferView=idx,componentType=5123,count=ids.size,type='SCALAR'))
    buf.extend(b)
    buf.extend(b'\0'*(-len(buf)%4))
    D['meshes'][0]['primitives'].append(dict(material=material,attributes=a,indices=idx))
    print('Output faces',len(vs)//3)
mesh(0,surfaces())
mesh(1,[(data[f]*.947,[1]*3) for f in faces])
D['buffers']=[dict(byteLength=len(buf))]
j=json.dumps(D,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
Path('meteor.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
