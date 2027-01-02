import * as T from 'three'
import {lodReady,reduceSurface} from './vehicleReduction.ts'
import {resumeLater} from './startupWork.ts'
export {lodReady}

// Distance tiers for traffic, after Godot's visibility ranges. A tier is left
// only `margin` metres beyond its end and re-entered only `margin` metres
// inside it, so a car cruising near a boundary never flickers between meshes.
// Distances are normalised to a 60° vertical field of view: a zoomed camera
// sees the same pixels per metre at a longer range and keeps the finer mesh.
export type Tier={end:number;margin:number}
export const carTiers:Tier[]=[{end:14,margin:1.5},{end:32,margin:3},{end:80,margin:6}]
// Absolute simplification error in metres per tier. At the start of each tier
// it is about 0.4 of a pixel of the 1280 × 800 view at 60°.
export const carErrors=[0,.008,.018,.045]
export const farthest=carTiers.length
const reference=Math.tan(Math.PI/6)

export function screenRange(range:number,fov:number,reduced=false){
  const distance=range*Math.tan(fov*Math.PI/360)/reference
  // Keep close-ups and zoomed vehicles detailed. Under pressure, allow about
  // one pixel of simplification error instead of 0.4 at the reference height.
  return reduced?distance+Math.max(0,distance-6)*1.6:distance
}

export function pickTier(previous:number|undefined,range:number,tiers:Tier[]=carTiers){
  if(previous===undefined){
    let t=0
    while(t<tiers.length&&range>tiers[t].end)t++
    return t
  }
  let t=previous
  while(t<tiers.length&&range>tiers[t].end+tiers[t].margin)t++
  while(t>0&&range<tiers[t-1].end-tiers[t-1].margin)t--
  return t
}

// Keeps a tier per vehicle for as long as the vehicle object lives.
export class TierMemory<K extends object>{
  private tiers=new WeakMap<K,number>()
  private readonly table:Tier[]
  constructor(table:Tier[]=carTiers){this.table=table}
  pick(key:K,range:number){
    const t=pickTier(this.tiers.get(key),range,this.table)
    this.tiers.set(key,t)
    return t
  }
}

const read=(a:T.BufferAttribute|T.InterleavedBufferAttribute,size:number)=>{
  const out=new Float32Array(a.count*size)
  for(let i=0;i<a.count;i++)for(let k=0;k<size;k++)out[i*size+k]=k<a.itemSize?a.getComponent(i,k):0
  return out
}

// Godot's ImporterMesh::generate_lods: meshoptimizer with normal and UV
// error weights. Permissive lets edges collapse across attribute seams when
// the attribute error stays small, and Prune drops loose parts below the
// error. Only the index buffer is new; the LOD shares the source vertices.
// Call after `lodReady` resolves.
export function simplify(source:T.BufferGeometry,error:number){
  if(!(error>0))return source
  return reduced(source,reduceSurface(surfaceData(source),error))
}

function surfaceData(source:T.BufferGeometry){
  const position=source.attributes.position,index=source.index
  const count=index?index.count:position.count
  const indices=new Uint32Array(count)
  for(let i=0;i<count;i++)indices[i]=index?index.getX(i):i
  const {normal,uv}=source.attributes
  const n=normal?read(normal,3):null,t=uv?read(uv,2):null
  const attributes=new Float32Array(position.count*5)
  for(let i=0;i<position.count;i++){
    if(n)for(let k=0;k<3;k++)attributes[i*5+k]=n[i*3+k]
    if(t)for(let k=0;k<2;k++)attributes[i*5+3+k]=t[i*2+k]
  }
  return {indices,positions:read(position,3),attributes}
}

function reduced(source:T.BufferGeometry,lod:Uint32Array){
  const position=source.attributes.position,count=source.index?.count??position.count
  // Keep the source when little is saved: another pool is another draw call.
  // Always keep an empty result so Prune can drop tiny loose parts completely.
  if(lod.length>0&&(lod.length>count*.8||count-lod.length<300))return source
  const out=new T.BufferGeometry()
  for(const [name,a] of Object.entries(source.attributes))out.setAttribute(name,a)
  out.setIndex(new T.BufferAttribute(position.count>65535?lod:Uint16Array.from(lod),1))
  if(!source.boundingSphere)source.computeBoundingSphere()
  out.boundingSphere=source.boundingSphere!.clone()
  return out
}

// Simplify once per source geometry and error, so shared wheels reuse a LOD.
const cache=new WeakMap<T.BufferGeometry,Map<number,T.BufferGeometry>>()
export function lodGeometry(g:T.BufferGeometry,error:number){
  if(!(error>0))return g
  let byError=cache.get(g)
  if(!byError)cache.set(g,byError=new Map())
  let out=byError.get(error)
  if(!out)byError.set(error,out=simplify(g,error))
  return out
}

export const triangles=(g:T.BufferGeometry)=>(g.index?g.index.count:g.attributes.position.count)/3

// Keep the worker until registration finishes. Send one job at a time to
// cap transient copies. A failed worker leaves the detailed tier in place.
let worker:Worker|undefined
let pending=lodReady
// Snapshot after buildFleet has registered every tier and its cleanup.
export const fleetReady=()=>pending
export async function buildFleet<T>(WorkerType:new()=>Worker,build:()=>Promise<T>){
  let active:Worker
  try{active=worker=new WorkerType()}catch{return build()}
  try{return await build()}finally{
    // Two late cars can arrive at once, each with a worker of its own.
    if(worker===active)worker=undefined
    pending=pending.catch(e=>console.warn('Keeping full vehicle meshes',e)).finally(()=>active.terminate())
  }
}

// A single surface can serve all tiers. Pack and transfer its vertices once,
// then install the results in tier order so shared pools stay deterministic.
export function scheduleLods(source:T.BufferGeometry,errors:number[],apply:(tier:number,g:T.BufferGeometry)=>void){
  const active=worker
  const install=(error:number,tier:number)=>{if(error)apply(tier,lodGeometry(source,error))}
  if(!active){
    void lodReady.then(()=>errors.forEach(install)).catch(e=>console.error('Vehicle LOD',e))
    return
  }
  pending=pending.then(async()=>{
    let byError=cache.get(source)
    if(!byError)cache.set(source,byError=new Map())
    const missing=[...new Set(errors.filter(e=>e&&!byError.has(e)))]
    if(missing.length){
      await resumeLater()
      const data=surfaceData(source)
      const indices=await new Promise<Uint32Array[]>((resolve,reject)=>{
        active.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
        active.onerror=active.onmessageerror=reject
        active.postMessage({...data,errors:missing},[data.indices.buffer,data.attributes.buffer,data.positions.buffer])
      })
      for(const [i,error] of missing.entries())byError.set(error,reduced(source,indices[i]))
    }
    errors.forEach(install)
  })
}

// One pool per tier. A tier uses the detailed pool until its mesh is ready.
export function lodPools(source:T.BufferGeometry,create:(g:T.BufferGeometry)=>T.InstancedMesh){
  const detailed=create(source),tiers=carErrors.map(()=>detailed)
  scheduleLods(source,carErrors,(t,g)=>{
    if(g!==source)tiers[t]=create(g)
  })
  return tiers
}
