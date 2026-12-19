import * as T from 'three'

type BatchEntry={batch:T.BatchedMesh;hidden:T.Mesh[];owners:Map<T.Group,number[]>}
type Cluster={members:Set<T.Group>;batches:Map<T.Material,BatchEntry>}
const identity=new T.Matrix4()

// Limit rebuilds to four-by-four blocks. BatchedMesh still tests each original
// bounding sphere against the active camera, including reflection cameras.
export class SkylineBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  // The cluster being rebuilt and its remaining material bins. It stays in
  // dirty until the last bin is batched, so a streaming idle test still waits.
  private work?:{cluster:Cluster;bins:[T.Material,T.Mesh[]][];stale:Set<T.Material>;batched:Set<T.Mesh>}
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  join(i:number,j:number,buildings:T.Group){
    const id=Math.floor(i/4)+','+Math.floor(j/4)
    let cluster=this.clusters.get(id)
    if(!cluster){
      cluster={members:new Set(),batches:new Map()}
      this.clusters.set(id,cluster)
    }
    cluster.members.add(buildings)
    this.restart(cluster)
    return ()=>{
      cluster.members.delete(buildings)
      if(!cluster.members.size){
        this.clear(cluster)
        if(this.work?.cluster===cluster)this.work=undefined
        this.clusters.delete(id);this.dirty.delete(cluster)
        return
      }
      // When a multi-page cluster is already batched and not mid-rebuild, hide
      // only the departing page's instances in place. Unhiding surviving cells
      // would force Three.js to re-upload every disposed GPU buffer in one frame.
      if(this.work?.cluster!==cluster&&cluster.members.size>1&&cluster.batches.size){
        for(const entry of cluster.batches.values()){
          const ids=entry.owners.get(buildings)
          if(!ids)continue
          for(const instance of ids)entry.batch.setVisibleAt(instance,false)
          entry.owners.delete(buildings)
          entry.hidden=entry.hidden.filter(mesh=>{
            if(mesh.parent!==buildings)return true
            mesh.visible=true
            return false
          })
        }
        this.restart(cluster)
        return
      }
      // Unhide survivors before any page disposes its source geometry.
      this.clear(cluster)
      this.restart(cluster)
    }
  }
  // Membership changed: any partial rebuild of this cluster is stale.
  private restart(cluster:Cluster){
    if(this.work?.cluster===cluster)this.work=undefined
    this.dirty.add(cluster)
  }
  private releaseEntry(entry:BatchEntry){
    for(const mesh of entry.hidden)mesh.visible=true
    entry.batch.removeFromParent()
    entry.batch.dispose()
    entry.hidden.length=0
    entry.owners.clear()
  }
  private clear(cluster:Cluster){
    for(const entry of cluster.batches.values())this.releaseEntry(entry)
    cluster.batches.clear()
  }
  // Rebuild dirty clusters one material bin at a time within the budget,
  // swapping each old BatchedMesh only when its replacement is ready so
  // surviving meshes stay hidden and never re-upload their disposed buffers.
  flush(budget=Infinity){
    const stop=performance.now()+budget
    do{
      if(!this.work){
        const cluster=this.dirty.values().next().value
        if(!cluster)return
        const batched=new Set<T.Mesh>()
        for(const entry of cluster.batches.values())for(const mesh of entry.hidden)batched.add(mesh)
        this.work={cluster,bins:this.bins(cluster,batched),stale:new Set(cluster.batches.keys()),batched}
      }
      const {cluster,bins,stale,batched}=this.work,next=bins.pop()
      if(!next){
        for(const material of stale){
          const old=cluster.batches.get(material)
          if(old){this.releaseEntry(old);cluster.batches.delete(material)}
        }
        this.dirty.delete(cluster)
        this.work=undefined
        continue
      }
      const [material,meshes]=next
      const vertices=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
      const indices=meshes.reduce((n,m)=>n+m.geometry.index!.count,0)
      const batch=new T.BatchedMesh(meshes.length,vertices,indices,material)
      batch.receiveShadow=true
      batch.matrixAutoUpdate=false
      batch.matrixWorldAutoUpdate=false
      const hidden:T.Mesh[]=[]
      const owners=new Map<T.Group,number[]>()
      for(const mesh of meshes){
        const instance=batch.addInstance(batch.addGeometry(mesh.geometry))
        const group=mesh.parent as T.Group
        let list=owners.get(group)
        if(!list){list=[];owners.set(group,list)}
        list.push(instance)
        mesh.visible=false
        hidden.push(mesh)
        // Keep CPU buffers for later splits, release redundant GPU storage.
        if(!batched.has(mesh))mesh.geometry.dispose()
      }
      const previous=cluster.batches.get(material)
      if(previous){
        previous.batch.removeFromParent()
        previous.batch.dispose()
        previous.hidden.length=0
        previous.owners.clear()
      }
      cluster.batches.set(material,{batch,hidden,owners})
      stale.delete(material)
      this.scene.add(batch)
    }while(performance.now()<stop)
  }
  private bins(cluster:Cluster,batched:Set<T.Mesh>){
    const bins=new Map<T.Material,T.Mesh[]>()
    for(const group of cluster.members)for(const mesh of group.children){
      if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||(!mesh.visible&&!batched.has(mesh))||
        mesh.castShadow||!mesh.receiveShadow||Array.isArray(mesh.material)||mesh.material.transparent||
        !mesh.geometry.index||mesh.geometry.groups.length)continue
      mesh.updateMatrix()
      if(!mesh.matrix.equals(identity))continue
      const bin=bins.get(mesh.material)??[]
      bin.push(mesh)
      bins.set(mesh.material,bin)
    }
    return [...bins.entries()].filter(([,b])=>b.length>1)
  }
}
