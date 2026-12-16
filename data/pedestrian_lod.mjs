import {readFile,writeFile} from 'node:fs/promises'
import {MeshoptSimplifier as meshopt} from 'three/addons/libs/meshopt_simplifier.module.js'

// Keep the player's rig, UVs and skin weights untouched. Only the index
// buffers for the two crowd distances accompany the existing CC0 GLB.
const glb=await readFile(new URL('../assets/sam-pedestrian.glb',import.meta.url))
const end=20+glb.readUInt32LE(12)
const g=JSON.parse(glb.subarray(20,end))
function read(ref){
  const a=g.accessors[ref],v=g.bufferViews[a.bufferView]
  if(v.byteStride||a.sparse||v.buffer!==0)throw Error('Sam requires tightly packed attributes')
  const T=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
  return new T(glb.buffer,glb.byteOffset+end+8+(v.byteOffset??0)+(a.byteOffset??0),a.count*(a.type==='VEC3'?3:1))
}
await meshopt.ready
const budgets=new Map([[0,[192,0]],[3,[172,0]],[4,[2408,480]],[5,[1712,320]],
  [6,[280,60]],[9,[4000,390]],[10,[1100,135]],[11,[1600,230]]])
const parts=[]
for(const {primitives} of g.meshes)for(const p of primitives){
  const tri=budgets.get(p.material)
  if(!tri)continue
  const pos=read(p.attributes.POSITION),all=read(p.indices)
  let indices=all
  if(p.material===9){
    const exposed=[]
    for(let i=0;i<all.length;i+=3){
      const face=all.subarray(i,i+3)
      if(face.some(j=>pos[3*j+1]>1.41||Math.abs(pos[3*j])>.46))exposed.push(...face)
    }
    indices=new Uint32Array(exposed)
  }
  const lod=tri.map((target,i)=>{
    if(!target)return []
    if(3*target>=indices.length&&indices===all)return null
    return Array.from(meshopt.simplify(indices,pos,3,Math.min(3*target,indices.length),i?.14:.012,['Permissive'])[0])
  })
  console.log(g.materials[p.material].name,lod.map(a=>a?a.length/3:all.length/3))
  parts.push({name:g.materials[p.material].name,count:all.length,lod})
}
await writeFile(new URL('./pedestrians.json',import.meta.url),JSON.stringify(parts)+'\n')
