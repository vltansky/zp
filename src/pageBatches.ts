import * as T from 'three'

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

type Bin={sources:T.InstancedMesh[];count:number}
type Cluster={members:Map<T.Object3D,number>;merged:T.InstancedMesh[];hidden:T.InstancedMesh[]}

// Every distant page repeats the same dozen crowns, trunks and poles with a
// few instances each, about a hundred draws of 250 triangles in one frame.
// Join them over four-by-four pages. The material, geometry and instance
// attributes stay the same, so no new shader variant appears.
const span=4
// The middle ring streams in dense tree bins that are worth culling page by
// page. Merging them all added 25 to 75 thousand triangles per view, so only
// bins cheaper than their own draw call join.
const light=600

const triangles=(m:T.InstancedMesh)=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3*m.count

// Parts behind a visibility range sit inside a LOD and are not direct
// children, shadows need page culling, and blended decals keep their order.
function mergeable(o:T.Object3D,lod:number):o is T.InstancedMesh{
  return o instanceof T.InstancedMesh&&o.visible&&!o.castShadow&&!o.receiveShadow&&!!o.instanceColor&&
    !Array.isArray(o.material)&&!o.material.transparent&&(lod>1||triangles(o)<=light)
}

export class PageBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  private binMap=new Map<number,Bin>()
  private work?:{cluster:Cluster;bins:Bin[]}
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  join(i:number,j:number,lod:number,furniture:T.Object3D){
    const id=Math.floor(i/span)+','+Math.floor(j/span)
    let cluster=this.clusters.get(id)
    if(!cluster)this.clusters.set(id,cluster={members:new Map(),merged:[],hidden:[]})
    const home=cluster
    home.members.set(furniture,lod)
    this.restart(home)
    return ()=>{
      this.clear(home)
      home.members.delete(furniture)
      this.restart(home)
      if(!home.members.size){this.clusters.delete(id);this.dirty.delete(home)}
    }
  }
  private restart(cluster:Cluster){
    if(this.work?.cluster===cluster)this.work=undefined
    this.dirty.add(cluster)
  }
  // The pages' own meshes come back until the next idle frames merge them.
  private clear(cluster:Cluster){
    for(const mesh of cluster.hidden)mesh.visible=true
    for(const mesh of cluster.merged){mesh.removeFromParent();mesh.dispose()}
    cluster.merged.length=cluster.hidden.length=0
  }
  // The overhead map draws its own distant city. Hand the pages their own
  // meshes back meanwhile, because it shows only a few of them.
  show(joined:boolean){
    for(const cluster of this.clusters.values()){
      for(const mesh of cluster.merged)mesh.visible=joined
      for(const mesh of cluster.hidden)mesh.visible=!joined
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
        this.clear(cluster)
        this.work={cluster,bins:this.bins(cluster)}
      }
      const {cluster,bins}=this.work,bin=bins.pop()
      if(bin)this.merge(cluster,bin)
      else{this.dirty.delete(cluster);this.work=undefined}
    }while(performance.now()<stop)
  }
  private merge(cluster:Cluster,{sources,count}:Bin){
    const [{geometry,material}]=sources,mesh=new T.InstancedMesh(geometry,material,count)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    const sphere=mesh.boundingSphere=new T.Sphere().makeEmpty()
    let at=0
    for(const source of sources){
      mesh.instanceMatrix.array.set(source.instanceMatrix.array,at*16)
      mesh.instanceColor.array.set(source.instanceColor!.array,at*3)
      at+=source.count
      if(!source.boundingSphere)source.computeBoundingSphere()
      sphere.union(source.boundingSphere!)
      source.visible=false
      cluster.hidden.push(source)
    }
    mesh.renderOrder=sources[0].renderOrder
    mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    mesh.updateMatrixWorld=skipStaticMatrixWorld
    cluster.merged.push(mesh)
    this.scene.add(mesh)
  }
  private bins(cluster:Cluster){
    const bins=this.binMap
    bins.clear()
    for(const [furniture,lod] of cluster.members)for(const mesh of furniture.children){
      if(!mergeable(mesh,lod))continue
      const id=mesh.geometry.id*67108864+(mesh.material as T.Material).id
      const bin=bins.get(id)
      if(bin){bin.sources.push(mesh);bin.count+=mesh.count}
      else bins.set(id,{sources:[mesh],count:mesh.count})
    }
    const out:Bin[]=[]
    for(const bin of bins.values())if(bin.sources.length>1)out.push(bin)
    bins.clear()
    return out
  }
}
