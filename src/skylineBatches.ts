import * as T from 'three'

type Cluster={members:Set<T.Group>;batches:T.BatchedMesh[];hidden:T.Mesh[]}
const identity=new T.Matrix4()

// Limit rebuilds to four-by-four blocks. BatchedMesh still tests each original
// bounding sphere against the active camera, including reflection cameras.
export class SkylineBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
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
    this.dirty.add(cluster)
    return ()=>{
      // Unhide survivors before any page disposes its source geometry.
      this.clear(cluster)
      cluster.members.delete(buildings)
      if(cluster.members.size)this.dirty.add(cluster)
      else{this.clusters.delete(id);this.dirty.delete(cluster)}
    }
  }
  private clear(cluster:Cluster){
    for(const mesh of cluster.hidden)mesh.visible=true
    for(const batch of cluster.batches){batch.removeFromParent();batch.dispose()}
    cluster.batches.length=cluster.hidden.length=0
  }
  flush(){
    const cluster=this.dirty.values().next().value
    if(!cluster)return
    this.dirty.delete(cluster)
    this.clear(cluster)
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
    for(const [material,meshes] of bins){
      if(meshes.length<2)continue
      const vertices=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
      const indices=meshes.reduce((n,m)=>n+m.geometry.index!.count,0)
      const batch=new T.BatchedMesh(meshes.length,vertices,indices,material)
      batch.receiveShadow=true
      for(const mesh of meshes){
        batch.addInstance(batch.addGeometry(mesh.geometry))
        mesh.visible=false
        cluster.hidden.push(mesh)
        // Keep CPU buffers for later splits, release redundant GPU storage.
        mesh.geometry.dispose()
      }
      cluster.batches.push(batch)
      this.scene.add(batch)
    }
  }
}
