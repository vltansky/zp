import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import test from 'node:test'
import draco3d from 'draco3dgltf'
import {compactModel} from '../mobileModels.mjs'
import {dracoModel,numbered} from '../dracoModels.mjs'

const width:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
const readers:Record<number,[string,number]>={5120:['readInt8',1],5121:['readUInt8',1],5122:['readInt16LE',2],5123:['readUInt16LE',2],5125:['readUInt32LE',4],5126:['readFloatLE',4]}

function open(bytes:Buffer){
  const end=20+bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,end))
  const view=(i:number)=>{const v=gltf.bufferViews[i],from=end+8+(v.byteOffset??0);return bytes.subarray(from,from+v.byteLength)}
  const read=(i:number)=>{
    const a=gltf.accessors[i],n=width[a.type],[get,size]=readers[a.componentType],data=view(a.bufferView),stride=gltf.bufferViews[a.bufferView].byteStride??n*size
    return Array.from({length:a.count*n},(_,k)=>(data as any)[get]((a.byteOffset??0)+Math.floor(k/n)*stride+k%n*size) as number)
  }
  return {gltf,view,read}
}

test('Draco keeps every model whole: its tree, pictures, types and surface',async()=>{
  const D=await draco3d.createDecoderModule({}),files=readdirSync('assets').filter(f=>f.endsWith('.glb')&&!numbered.has(f))
  for(const file of files){
    const plain=await compactModel(readFileSync('assets/'+file)),packed=await dracoModel(plain)
    assert.ok(packed.length<plain.length,file)
    const a=open(plain),b=open(packed)
    assert.deepEqual(b.gltf.nodes,a.gltf.nodes,file)
    assert.deepEqual(b.gltf.materials,a.gltf.materials,file)
    for(const [i,image] of (a.gltf.images??[]).entries())assert.ok(a.view(image.bufferView).equals(b.view(b.gltf.images[i].bufferView)),file)
    for(const [i,skin] of (a.gltf.skins??[]).entries())assert.deepEqual(b.read(b.gltf.skins[i].inverseBindMatrices),a.read(skin.inverseBindMatrices),file)
    for(const [i,animation] of (a.gltf.animations??[]).entries())for(const [k,s] of animation.samplers.entries())for(const key of ['input','output'])
      assert.deepEqual(b.read(b.gltf.animations[i].samplers[k][key]),a.read(s[key]),file)
    for(const [m,mesh] of a.gltf.meshes.entries())for(const [k,p] of mesh.primitives.entries()){
      const q=b.gltf.meshes[m].primitives[k],where=`${file} ${mesh.name} ${k}`,draco=q.extensions.KHR_draco_mesh_compression
      const decoder=new D.Decoder(),buffer=new D.DecoderBuffer(),shape=new D.Mesh(),data=new Int8Array(b.view(draco.bufferView))
      buffer.Init(data,data.length)
      assert.ok(decoder.DecodeBufferToMesh(buffer,shape).ok(),where)
      const all=a.read(p.indices),at=a.read(p.attributes.POSITION),faces=shape.num_faces()
      const same=(u:number,v:number)=>at[u*3]===at[v*3]&&at[u*3+1]===at[v*3+1]&&at[u*3+2]===at[v*3+2]
      // Triangles with two corners in one point cover nothing and may go, no other.
      const index=all.filter((_,i)=>{const t=i-i%3,[x,y,z]=[all[t],all[t+1],all[t+2]];return !(same(x,y)||same(y,z)||same(x,z))})
      assert.equal(b.gltf.accessors[q.indices].count,faces*3,where)
      assert.equal(b.gltf.accessors[q.attributes.POSITION].count,shape.num_points(),where)
      assert.equal(faces,index.length/3,`${where} lost triangles`)
      const triangle=new D.DracoInt32Array(),order:number[]=[]
      for(let f=0;f<faces;f++){decoder.GetFaceFromMesh(shape,f,triangle);for(let c=0;c<3;c++)order.push(triangle.GetValue(c))}
      for(const [name,i] of Object.entries(p.attributes) as [string,number][]){
        const from=a.gltf.accessors[i],to=b.gltf.accessors[q.attributes[name]],n=width[from.type]
        assert.deepEqual([to.componentType,to.type,to.normalized],[from.componentType,from.type,from.normalized],where)
        const values=new D.DracoFloat32Array()
        decoder.GetAttributeFloatForAllPoints(shape,decoder.GetAttributeByUniqueId(shape,draco.attributes[name]),values)
        // Order differs, so compare what the surface adds up to per component.
        const before=a.read(i)
        for(let c=0;c<n;c++){
          let was=0,now=0
          for(const v of index)was+=before[v*n+c]
          for(const v of order)now+=values.GetValue(v*n+c)
          const loose=from.componentType===5126?(name==='POSITION'?Math.max(...from.max.map((v:number,x:number)=>v-from.min[x]))/65536:.003):0
          assert.ok(Math.abs(was/index.length-now/order.length)<=loose+1e-6,`${where} ${name}.${c}: ${was/index.length} became ${now/order.length}`)
        }
        D.destroy(values)
      }
      for(const x of [triangle,shape,buffer,decoder])D.destroy(x)
    }
  }
})
