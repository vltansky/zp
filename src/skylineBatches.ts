import * as T from 'three'
import {dropVertices} from './uploadOnce.ts'

type Cluster={members:Set<T.Group>;batches:T.BatchedMesh[];hidden:T.Mesh[]}
const identity=new T.Matrix4()

// Limit rebuilds to four-by-four blocks. BatchedMesh still tests each original
// bounding sphere against the active camera, including reflection cameras.
export class SkylineBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  // The cluster being rebuilt and its remaining material bins. It stays in
  // dirty until the last bin is batched, so a streaming idle test still waits.
  private work?:{cluster:Cluster;bins:T.Mesh[][]}
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  join(i:number,j:number,buildings:T.Group){
    const id=Math.floor(i/4)+','+Math.floor(j/4)
    let cluster=this.clusters.get(id)
    if(!cluster){
      cluster={members:new Set(),batches:[],hidden:[]}
      this.clusters.set(id,cluster)
    }
    cluster.members.add(buildings)
    this.restart(cluster)
    return ()=>{
      // Unhide survivors before any page disposes its source geometry.
      this.clear(cluster)
      cluster.members.delete(buildings)
      this.restart(cluster)
      if(!cluster.members.size){this.clusters.delete(id);this.dirty.delete(cluster)}
    }
  }
  // Membership changed: any partial rebuild of this cluster is stale.
  private restart(cluster:Cluster){
    if(this.work?.cluster===cluster)this.work=undefined
    this.dirty.add(cluster)
  }
  private clear(cluster:Cluster){
    for(const mesh of cluster.hidden)mesh.visible=true
    for(const batch of cluster.batches){batch.removeFromParent();batch.dispose()}
    cluster.batches.length=cluster.hidden.length=0
  }
  // The overhead map draws its own distant city. Hand the pages their own
  // meshes back meanwhile, because it shows only a few of them.
  show(joined:boolean){
    for(const cluster of this.clusters.values()){
      for(const mesh of cluster.batches)mesh.visible=joined
      for(const mesh of cluster.hidden)mesh.visible=!joined
    }
  }
  // Rebuild dirty clusters one material bin at a time within the budget.
  // A bin not yet batched keeps drawing its original meshes meanwhile.
  flush(budget=Infinity){
    const stop=performance.now()+budget
    do{
      if(!this.work){
        const cluster=this.dirty.values().next().value
        if(!cluster)return
        this.clear(cluster)
        this.work={cluster,bins:this.bins(cluster)}
      }
      const {cluster,bins}=this.work,meshes=bins.pop()
      if(!meshes){
        this.dirty.delete(cluster)
        this.work=undefined
        continue
      }
      const material=meshes[0].material as T.Material
      const vertices=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
      const indices=meshes.reduce((n,m)=>n+m.geometry.index!.count,0)
      const batch=new T.BatchedMesh(meshes.length,vertices,indices,material)
      batch.receiveShadow=true
      batch.matrixAutoUpdate=batch.matrixWorldAutoUpdate=false
      for(const mesh of meshes){
        // Culling reads these spheres after the merged vertices are gone.
        if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
        batch.addInstance(batch.addGeometry(mesh.geometry))
        mesh.visible=false
        cluster.hidden.push(mesh)
        // Keep CPU buffers for later splits, release redundant GPU storage.
        mesh.geometry.dispose()
      }
      dropVertices(batch.geometry)
      cluster.batches.push(batch)
      this.scene.add(batch)
    }while(performance.now()<stop)
  }
  private bins(cluster:Cluster){
    const bins=new Map<T.Material,T.Mesh[]>()
    for(const group of cluster.members)for(const mesh of group.children){
      if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||!mesh.visible||
        mesh.castShadow||!mesh.receiveShadow||Array.isArray(mesh.material)||mesh.material.transparent||
        !mesh.geometry.index||mesh.geometry.groups.length)continue
      mesh.updateMatrix()
      if(!mesh.matrix.equals(identity))continue
      const bin=bins.get(mesh.material)??[]
      bin.push(mesh)
      bins.set(mesh.material,bin)
    }
    return [...bins.values()].filter(b=>b.length>1)
  }
}
