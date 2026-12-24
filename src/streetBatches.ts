import * as T from 'three'

type Cluster={members:Set<T.Group>;batches:T.InstancedMesh[];hidden:T.InstancedMesh[]}
const identity=new T.Matrix4()

// Merge identical static InstancedMeshes across neighbouring mid/far street pages
// into one InstancedMesh per cluster, eliminating ~150-250 tiny draw calls while
// preserving every instance transform, colour, and shadow flag identically.
export class StreetBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  private work?:{cluster:Cluster;bins:T.InstancedMesh[][]}
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  join(i:number,j:number,lod:1|2,furniture:T.Group){
    const span=lod===1?2:4
    const id=`${lod}:${Math.floor(i/span)},${Math.floor(j/span)}`
    let cluster=this.clusters.get(id)
    if(!cluster){
      cluster={members:new Set(),batches:[],hidden:[]}
      this.clusters.set(id,cluster)
    }
    cluster.members.add(furniture)
    this.restart(cluster)
    return ()=>{
      this.clear(cluster)
      cluster.members.delete(furniture)
      this.restart(cluster)
      if(!cluster.members.size){this.clusters.delete(id);this.dirty.delete(cluster)}
    }
  }
  private restart(cluster:Cluster){
    if(this.work?.cluster===cluster)this.work=undefined
    this.dirty.add(cluster)
  }
  private clear(cluster:Cluster){
    for(const mesh of cluster.hidden){
      mesh.visible=true
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    for(const batch of cluster.batches){batch.removeFromParent();batch.dispose()}
    cluster.batches.length=cluster.hidden.length=0
  }
  // Rebuild dirty clusters one (geometry, material) bin at a time within budget.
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
      const first=meshes[0]
      const total=meshes.reduce((n,m)=>n+m.count,0)
      const batch=new T.InstancedMesh(first.geometry,first.material,total)
      batch.castShadow=first.castShadow
      batch.receiveShadow=first.receiveShadow
      const hasColor=!!first.instanceColor
      const matrices=batch.instanceMatrix.array as Float32Array
      let colors:Float32Array|undefined
      if(hasColor){
        colors=new Float32Array(total*3)
        batch.instanceColor=new T.InstancedBufferAttribute(colors,3)
      }
      let offset=0
      for(const mesh of meshes){
        const count=mesh.count
        matrices.set((mesh.instanceMatrix.array as Float32Array).subarray(0,count*16),offset*16)
        if(colors&&mesh.instanceColor){
          colors.set((mesh.instanceColor.array as Float32Array).subarray(0,count*3),offset*3)
        }
        offset+=count
        mesh.visible=false
        cluster.hidden.push(mesh)
        // Release redundant per-page instance VBOs while keeping CPU arrays for splits.
        mesh.dispose()
      }
      batch.instanceMatrix.needsUpdate=true
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true
      batch.computeBoundingSphere()
      batch.matrixAutoUpdate=false
      batch.matrixWorldAutoUpdate=false
      cluster.batches.push(batch)
      this.scene.add(batch)
    }while(performance.now()<stop)
  }
  private bins(cluster:Cluster){
    // Group by material -> geometry -> flags (castShadow, receiveShadow, instanceColor).
    const byMat=new Map<T.Material,Map<T.BufferGeometry,Map<number,T.InstancedMesh[]>>>()
    for(const group of cluster.members)for(const mesh of group.children){
      if(!(mesh instanceof T.InstancedMesh)||!mesh.visible||mesh.count<=0||Array.isArray(mesh.material))continue
      if(!mesh.matrix.equals(identity))continue
      const flags=(mesh.castShadow?1:0)|(mesh.receiveShadow?2:0)|(mesh.instanceColor?4:0)
      let byGeo=byMat.get(mesh.material)
      if(!byGeo)byMat.set(mesh.material,byGeo=new Map())
      let byFlags=byGeo.get(mesh.geometry)
      if(!byFlags)byGeo.set(mesh.geometry,byFlags=new Map())
      let list=byFlags.get(flags)
      if(!list)byFlags.set(flags,list=[])
      list.push(mesh)
    }
    const out:T.InstancedMesh[][]=[]
    for(const byGeo of byMat.values())for(const byFlags of byGeo.values())for(const list of byFlags.values()){
      if(list.length>1)out.push(list)
    }
    return out
  }
}
