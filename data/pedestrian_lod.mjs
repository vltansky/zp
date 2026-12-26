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
const budgets=new Map([[0,[192,192]],[3,[172,172]],[4,[2408,640]],[5,[1712,640]],
  [6,[280,60]],[9,[4000,1390]],[10,[1100,135]],[11,[1600,230]]])
const {wrist}=JSON.parse(await readFile(new URL('./forearms.json',import.meta.url)))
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
      if(face.some(j=>pos[3*j+1]>1.41||Math.abs(pos[3*j])>.41))exposed.push(...face)
    }
    indices=new Uint32Array(exposed)
  }
  let portrait
  const lod=tri.map((target,i)=>{
    if(!target)return []
    if(3*target>=indices.length&&indices===all)return null
    // A permissive collapse across UV boundaries brings scalp and jaw
    // texture into the neck. Preserve these seams within 18 metres.
    if(p.material===9&&!i){
      const collar=Uint8Array.from({length:pos.length/3},(_,j)=>Number(pos[3*j+1]>1.41&&pos[3*j+1]<1.50))
      // Keep every open hand edge coincident with the fitted bare arm.
      for(const j of wrist)collar[j]=1
      portrait=meshopt.simplifyWithAttributes(indices,pos,3,new Float32Array(),0,[],collar,3*target,.012,[])[0]
      return Array.from(portrait)
    }
    if(p.material===9){
      // Decimate the intermediate mesh so only the visible eyelid rim is
      // locked. The original has thousands of vertices inside the sockets.
      const lock=Uint8Array.from({length:pos.length/3},(_,j)=>Number(
        Math.abs(Math.abs(pos[3*j])-.032)<.018&&Math.abs(pos[3*j+1]-1.654)<.009&&pos[3*j+2]>.136))
      for(const j of wrist)lock[j]=1
      // A coarse shirt can sink through the covered shoulder. Trim its
      // hidden skin before collapse, leaving the neckline and hands intact.
      const exposed=[]
      for(let k=0;k<portrait.length;k+=3){
        const face=portrait.subarray(k,k+3)
        if(face.every(j=>Math.abs(pos[3*j])<.105||Math.abs(pos[3*j])>.3))exposed.push(...face)
      }
      return Array.from(meshopt.simplifyWithAttributes(new Uint32Array(exposed),pos,3,new Float32Array(),0,[],lock,3*target,.065,['Permissive'])[0])
    }
    if(p.material===5&&i){
      // src/figure.ts opens these legs into skirts, which needs a ring of
      // vertices near every possible hem. Straight shins cost nothing to
      // collapse, so give each height a value of its own.
      const n=pos.length/3,rings=new Float32Array(n*2)
      for(let j=0;j<n;j++){
        rings[j*2]=Math.sin(pos[3*j+1]*70);rings[j*2+1]=Math.cos(pos[3*j+1]*70)
      }
      return Array.from(meshopt.simplifyWithAttributes(indices,pos,3,rings,2,[.05,.05],null,3*target,.2,['Permissive'])[0])
    }
    return Array.from(meshopt.simplify(indices,pos,3,Math.min(3*target,indices.length),i?.14:.012,['Permissive'])[0])
  })
  console.log(g.materials[p.material].name,lod.map(a=>a?a.length/3:all.length/3))
  parts.push({name:g.materials[p.material].name,count:all.length,lod})
}
await writeFile(new URL('./pedestrians.json',import.meta.url),JSON.stringify(parts)+'\n')
