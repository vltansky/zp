import {readFile,writeFile} from 'node:fs/promises'
import {MeshoptSimplifier as meshopt} from 'three/addons/libs/meshopt_simplifier.module.js'

// One small figure for walkers beyond 32 m, where a person is under 50 px
// tall. Clothes, skin, shoes and hair of the CC0 GLB are welded without
// their UV seams, reduced and merged, so a distant walker is one instance
// of one mesh and still bends with the shared pose atlas.
//   node data/crowd_far.mjs
const glb=await readFile(new URL('../assets/sam-pedestrian.glb',import.meta.url))
const end=20+glb.readUInt32LE(12)
const g=JSON.parse(glb.subarray(20,end))
const width={SCALAR:1,VEC3:3,VEC4:4}
function read(ref){
  const a=g.accessors[ref],v=g.bufferViews[a.bufferView]
  if(v.byteStride||a.sparse||v.buffer!==0)throw Error('Sam requires tightly packed attributes')
  const T=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
  return new T(glb.buffer,glb.byteOffset+end+8+(v.byteOffset??0)+(a.byteOffset??0),a.count*width[a.type])
}
await meshopt.ready
// Region numbers are read by src/crowdFar.ts: skin, top, trousers, shoes, hair.
const parts=[['body',0,96],['top',1,110],['bottom',2,90],['shoes01',3,36],['short01',4,30]]
const position=[],joint=[],weight=[],region=[],index=[]
for(const [suffix,part,target] of parts){
  const p=g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material]?.name?.endsWith(suffix))
  if(!p)throw Error('Missing part '+suffix)
  const pos=read(p.attributes.POSITION),joints=read(p.attributes.JOINTS_0),weights=read(p.attributes.WEIGHTS_0),all=read(p.indices)
  const welded=new Map(),remap=[],source=[],xyz=[]
  for(let i=0;i<pos.length/3;i++){
    const key=[0,1,2].map(k=>Math.round(pos[3*i+k]*2000)).join()
    if(!welded.has(key)){welded.set(key,source.length);source.push(i);xyz.push(pos[3*i],pos[3*i+1],pos[3*i+2])}
    remap.push(welded.get(key))
  }
  const faces=[]
  for(let i=0;i<all.length;i+=3){
    // Skin under the clothes never shows. Keep the head and the hands.
    if(part===0&&![0,1,2].some(k=>pos[3*all[i+k]+1]>1.47||Math.abs(pos[3*all[i+k]])>.5))continue
    const f=[0,1,2].map(k=>remap[all[i+k]])
    if(new Set(f).size===3)faces.push(...f)
  }
  // Permissive plus Prune drops the small loose shells: eyelids, soles, cuffs.
  const [out,error]=meshopt.simplify(new Uint32Array(faces),new Float32Array(xyz),3,3*target,.6,['Permissive','Prune'])
  const used=new Map()
  for(const i of out){
    if(!used.has(i)){
      const s=source[i],scale=weights instanceof Float32Array?1:weights instanceof Uint8Array?255:65535
      used.set(i,region.length)
      region.push(part)
      for(let k=0;k<3;k++)position.push(Math.round(pos[3*s+k]*10000))
      const w=[0,1,2,3].map(k=>Math.round(weights[4*s+k]/scale*255))
      w[w.indexOf(Math.max(...w))]+=255-w.reduce((a,b)=>a+b)
      for(let k=0;k<4;k++){joint.push(joints[4*s+k]);weight.push(w[k])}
    }
    index.push(used.get(i))
  }
  console.log(suffix,all.length/3,'→',out.length/3,'error',error.toFixed(3))
}
const pack=a=>Buffer.from(a.buffer).toString('base64')
await writeFile(new URL('./crowdFar.json',import.meta.url),JSON.stringify({
  position:pack(Int16Array.from(position)),joint:pack(Uint8Array.from(joint)),weight:pack(Uint8Array.from(weight)),
  region:pack(Uint8Array.from(region)),index:pack(Uint16Array.from(index))})+'\n')
console.log(region.length,'vertices',index.length/3,'triangles')
