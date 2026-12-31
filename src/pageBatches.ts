import {pools} from './damageParts.ts'
import * as T from 'three'
import {spanStart} from './thinWires.ts'

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

const defaultBefore=T.Object3D.prototype.onBeforeRender
const defaultAfter=T.Object3D.prototype.onAfterRender
function isIdentityTransform(o:T.Object3D){
  const {position:p,quaternion:q,scale:s}=o
  return p.x===0&&p.y===0&&p.z===0&&
    q.x===0&&q.y===0&&q.z===0&&q.w===1&&
    s.x===1&&s.y===1&&s.z===1
}
function hasOwnKeys(o:Record<string,unknown>){
  for(const _ in o)return true
  return false
}

type Key=number|string
type Entry={source:T.InstancedMesh;slots:number[]}
type Pool={
  key:Key
  mesh:T.InstancedMesh
  capacity:number
  entries:Map<T.InstancedMesh,Entry>
  // Per-slot back-references so swap-remove from the tail updates the moved
  // source's slot index in O(1) without tearing down the pool.
  owner:Entry[]
  ownerIdx:number[]
}
type Bin={key:Key;sources:T.InstancedMesh[];count:number}
type Cluster={members:Map<T.Object3D,number>;pools:Map<Key,Pool>;pooled:Map<T.InstancedMesh,Pool>}

// Every distant page repeats the same dozen crowns, trunks and poles with a
// few instances each, about a hundred draws of 250 triangles in one frame.
// Join them over four-by-four pages. The material, geometry and instance
// attributes stay the same, so no new shader variant appears.
const defaultSpan=4
// The middle ring streams in dense tree bins that are worth culling page by
// page. Merging them all added 25 to 75 thousand triangles per view, so only
// bins cheaper than their own draw call join.
const light=600
// In 2x2 near (lod=0) clusters covering the immediate pages around the player,
// small static props and shadow-casting fixtures share one draw without blowing
// up frustum-cull triangle counts. Heavy kerbs/canopies stay per-page culled.
const nearLight=1200

const triangles=(m:T.InstancedMesh)=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3*m.count
const poolCapacity=(count:number)=>Math.max(32,Math.ceil(count*1.5))

// Additive light halos (dst = dst + src) and polygon-offset ground decals
// (contact shadows, court stripes) with depthWrite off commute across
// disjoint 128 m pages; keep them under the triangle ceiling like lod=1 bins.
function orderIndependentTransparent(m:T.Material){
  if(m.depthWrite)return false
  if(m.blending===T.AdditiveBlending||m.blending===T.CustomBlending&&m.blendDst===T.OneFactor)return true
  return m instanceof T.MeshBasicMaterial&&m.polygonOffset&&m.polygonOffsetFactor<0
}

// Parts behind a visibility range sit inside a LOD and are not direct
// children, distant shadows need page culling, and order-dependent transparents
// keep their per-page sort order.
function mergeable(o:T.Object3D,lod:number,allowNear:boolean):o is T.InstancedMesh{
  if(!(o instanceof T.InstancedMesh)||!o.visible||o.count<=0||Array.isArray(o.material))return false
  if(o.material.transparent&&!orderIndependentTransparent(o.material))return false
  if(!allowNear){
    return !o.castShadow&&!o.receiveShadow&&!!o.instanceColor&&
      (lod>1&&!o.material.transparent||triangles(o)<=light)
  }
  // Keep ShadowCache sway meshes, thin-wire range splits, named special meshes,
  // custom hooks, non-identity transforms, and heavy bins out of near pools.
  return o.name===''&&
    o.children.length===0&&
    !o.morphTargetInfluences&&
    o.onBeforeRender===defaultBefore&&
    o.onAfterRender===defaultAfter&&
    !hasOwnKeys(o.userData)&&
    !o.geometry.userData.sway&&
    !o.customDepthMaterial?.userData.sway&&
    spanStart(o)===o.count&&
    isIdentityTransform(o)&&
    triangles(o)<=nearLight
}

function meshKey(mesh:T.InstancedMesh,allowNear:boolean):Key{
  const mat=mesh.material as T.Material
  if(!allowNear)return mesh.geometry.id*67108864+mat.id
  return `${mesh.geometry.id}|${mat.id}|${mesh.castShadow?1:0}|${mesh.receiveShadow?1:0}|${mesh.customDepthMaterial?.id??0}|${mesh.renderOrder}|${mesh.layers.mask}|${mesh.instanceColor?1:0}`
}

export class PageBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  private binMap=new Map<Key,Bin>()
  private work?:{cluster:Cluster;bins:Bin[]}
  private shown=true
  private scene:T.Scene
  private readonly span:number
  private readonly allowNear:boolean
  constructor(scene:T.Scene,span=defaultSpan,allowNear=false){
    this.scene=scene
    this.span=span
    this.allowNear=allowNear
  }
  join(i:number,j:number,lod:number,furniture:T.Object3D){
    const id=this.span>0?Math.floor(i/this.span)+','+Math.floor(j/this.span):'near'
    let cluster=this.clusters.get(id)
    if(!cluster)this.clusters.set(id,cluster={members:new Map(),pools:new Map(),pooled:new Map()})
    const home=cluster
    home.members.set(furniture,lod)
    if(this.work?.cluster===home)this.work=undefined
    this.dirty.add(home)
    return ()=>{
      home.members.delete(furniture)
      if(this.work?.cluster===home)this.work=undefined
      for(const child of furniture.children){
        if(!(child instanceof T.InstancedMesh))continue
        const pool=home.pooled.get(child)
        if(pool)this.removeFromPool(home,pool,child)
      }
      if(!home.members.size){
        this.clusters.delete(id)
        this.dirty.delete(home)
      }
    }
  }
  // The overhead map draws its own distant city. Hand the pages their own
  // meshes back meanwhile, because it shows only a few of them.
  show(joined:boolean){
    this.shown=joined
    for(const cluster of this.clusters.values()){
      for(const pool of cluster.pools.values()){
        pool.mesh.visible=joined
        for(const source of pool.entries.keys())source.visible=!joined
      }
    }
  }
  // One geometry and material pair per step, within the streaming budget.
  flush(budget=Infinity){
    if(!this.work&&!this.dirty.size)return
    const stop=performance.now()+budget
    do{
      if(!this.work){
        const cluster=this.dirty.values().next().value
        if(!cluster)return
        this.work={cluster,bins:this.bins(cluster)}
      }
      const {cluster,bins}=this.work,bin=bins.pop()
      if(bin)this.applyBin(cluster,bin)
      else{this.dirty.delete(cluster);this.work=undefined}
    }while(performance.now()<stop)
  }
  private applyBin(cluster:Cluster,{key,sources,count}:Bin){
    const existing=cluster.pools.get(key)
    if(!existing){
      this.createPool(cluster,key,sources,count)
      return
    }
    if(existing.mesh.count+count<=existing.capacity){
      this.appendToPool(cluster,existing,sources)
      return
    }
    const all=[...existing.entries.keys(),...sources]
    const total=existing.mesh.count+count
    existing.mesh.removeFromParent()
    existing.mesh.dispose()
    for(const source of existing.entries.keys())cluster.pooled.delete(source)
    cluster.pools.delete(key)
    this.createPool(cluster,key,all,total)
  }
  private createPool(cluster:Cluster,key:Key,sources:T.InstancedMesh[],count:number){
    const capacity=poolCapacity(count)
    const [first]=sources
    const {geometry,material}=first
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.count=count
    const hasColor=!!first.instanceColor
    if(hasColor)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
    const sphere=mesh.boundingSphere=new T.Sphere().makeEmpty()
    const pool:Pool={key,mesh,capacity,entries:new Map(),owner:[],ownerIdx:[]}
    const matArr=mesh.instanceMatrix.array as Float32Array
    const colArr=hasColor?mesh.instanceColor!.array as Float32Array:undefined
    let at=0
    for(const source of sources){
      const n=source.count
      const slots:number[]=new Array(n)
      const entry:Entry={source,slots}
      pools.set(source,{mesh,slots})
      matArr.set((source.instanceMatrix.array as Float32Array).subarray(0,n*16),at*16)
      if(colArr)colArr.set((source.instanceColor!.array as Float32Array).subarray(0,n*3),at*3)
      for(let k=0;k<n;k++){
        slots[k]=at+k
        pool.owner.push(entry)
        pool.ownerIdx.push(k)
      }
      at+=n
      if(!source.boundingSphere)source.computeBoundingSphere()
      sphere.union(source.boundingSphere!)
      source.visible=!this.shown
      pool.entries.set(source,entry)
      cluster.pooled.set(source,pool)
    }
    mesh.visible=this.shown
    mesh.castShadow=first.castShadow
    mesh.receiveShadow=first.receiveShadow
    if(first.customDepthMaterial)mesh.customDepthMaterial=first.customDepthMaterial
    mesh.renderOrder=first.renderOrder
    mesh.layers.mask=first.layers.mask
    mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    mesh.updateMatrixWorld=skipStaticMatrixWorld
    cluster.pools.set(key,pool)
    this.scene.add(mesh)
  }
  private appendToPool(cluster:Cluster,pool:Pool,sources:T.InstancedMesh[]){
    const mat=pool.mesh.instanceMatrix,col=pool.mesh.instanceColor
    const matArr=mat.array as Float32Array,colArr=col?.array as Float32Array|undefined
    const sphere=pool.mesh.boundingSphere!
    const start=pool.mesh.count
    let at=start
    for(const source of sources){
      const n=source.count
      const slots:number[]=new Array(n)
      const entry:Entry={source,slots}
      pools.set(source,{mesh:pool.mesh,slots})
      matArr.set((source.instanceMatrix.array as Float32Array).subarray(0,n*16),at*16)
      if(colArr)colArr.set((source.instanceColor!.array as Float32Array).subarray(0,n*3),at*3)
      for(let k=0;k<n;k++){
        slots[k]=at+k
        pool.owner.push(entry)
        pool.ownerIdx.push(k)
      }
      at+=n
      if(!source.boundingSphere)source.computeBoundingSphere()
      sphere.union(source.boundingSphere!)
      source.visible=!this.shown
      pool.entries.set(source,entry)
      cluster.pooled.set(source,pool)
    }
    const added=at-start
    pool.mesh.count=at
    if(added>0){
      mat.addUpdateRange(start*16,added*16)
      mat.needsUpdate=true
      if(col){
        col.addUpdateRange(start*3,added*3)
        col.needsUpdate=true
      }
    }
  }
  private removeFromPool(cluster:Cluster,pool:Pool,source:T.InstancedMesh){
    const entry=pool.entries.get(source)
    if(!entry)return
    pools.delete(source)
    pool.entries.delete(source)
    cluster.pooled.delete(source)
    source.visible=true
    const slots=entry.slots
    const mat=pool.mesh.instanceMatrix,col=pool.mesh.instanceColor
    const matArr=mat.array as Float32Array,colArr=col?.array as Float32Array|undefined
    let count=pool.mesh.count,dirty=false
    let runStart=-1,runLen=0
    const flushRun=()=>{
      if(runLen<=0)return
      mat.addUpdateRange(runStart*16,runLen*16)
      if(col)col.addUpdateRange(runStart*3,runLen*3)
      runLen=0
    }
    for(let i=slots.length-1;i>=0;i--){
      const slot=slots[i]
      const last=--count
      if(slot!==last){
        const moved=pool.owner[last]
        const movedIdx=pool.ownerIdx[last]
        pool.owner[slot]=moved
        pool.ownerIdx[slot]=movedIdx
        if(moved===entry){
          slots[movedIdx]=slot
        }else{
          matArr.copyWithin(slot*16,last*16,last*16+16)
          if(colArr)colArr.copyWithin(slot*3,last*3,last*3+3)
          moved.slots[movedIdx]=slot
          if(runLen>0&&slot===runStart-1){runStart=slot;runLen++}
          else if(runLen>0&&slot===runStart+runLen){runLen++}
          else{flushRun();runStart=slot;runLen=1}
          dirty=true
        }
      }
      pool.owner.pop()
      pool.ownerIdx.pop()
    }
    pool.mesh.count=count
    if(count===0){
      pool.mesh.removeFromParent()
      pool.mesh.dispose()
      cluster.pools.delete(pool.key)
    }else if(dirty){
      flushRun()
      mat.needsUpdate=true
      if(col)col.needsUpdate=true
    }
  }
  private bins(cluster:Cluster){
    const bins=this.binMap
    bins.clear()
    for(const [furniture,lod] of cluster.members)for(const mesh of furniture.children){
      if(mesh instanceof T.InstancedMesh&&cluster.pooled.has(mesh))continue
      if(!mergeable(mesh,lod,this.allowNear))continue
      const key=meshKey(mesh,this.allowNear)
      const bin=bins.get(key)
      if(bin){bin.sources.push(mesh);bin.count+=mesh.count}
      else bins.set(key,{key,sources:[mesh],count:mesh.count})
    }
    const out:Bin[]=[]
    for(const bin of bins.values())if(cluster.pools.has(bin.key)||bin.sources.length>1)out.push(bin)
    bins.clear()
    return out
  }
}
