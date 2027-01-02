import * as T from 'three'
import {device} from './deviceProfile.ts'
import {materialVariant} from './materialVariant.ts'

const defaultBeforeRender=T.Object3D.prototype.onBeforeRender
const defaultBeforeShadow=T.Object3D.prototype.onBeforeShadow

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

function attrKey(geometry:T.BufferGeometry){
  return Object.keys(geometry.attributes).sort().join(',')
}

type Entry={geometryId:number;instanceId:number;vertices:number;indices:number}
type SkylineBin={
  key:string
  material:T.Material
  batch:T.BatchedMesh
  entries:Map<T.Mesh,Entry>
  maxInstances:number
  maxVertices:number
  maxIndices:number
  activeVertices:number
  activeIndices:number
}
type Cluster={members:Set<T.Group>;bins:Map<string,SkylineBin>;pooled:Map<T.Mesh,SkylineBin>}
const materialIds=new WeakMap<T.Material,number>()
let nextMaterialId=1
const materialId=(m:T.Material)=>{
  let id=materialIds.get(m)
  if(!id)materialIds.set(m,id=nextMaterialId++)
  return id
}
const identity=new T.Matrix4()
const headroom=device.mobile?1.12:1.25

// Limit rebuilds to four-by-four blocks. BatchedMesh still tests each original
// bounding sphere against the active camera, including reflection cameras.
export class SkylineBatches{
  private clusters=new Map<string,Cluster>()
  private dirty=new Set<Cluster>()
  // The cluster being updated and its remaining material bins. It stays in
  // dirty until the last bin is batched, so a streaming idle test still waits.
  private work?:{cluster:Cluster;bins:{key:string;material:T.Material;meshes:T.Mesh[]}[]}
  private shown=true
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  join(i:number,j:number,buildings:T.Group){
    const id=Math.floor(i/4)+','+Math.floor(j/4)
    let cluster=this.clusters.get(id)
    if(!cluster){
      cluster={members:new Set(),bins:new Map(),pooled:new Map()}
      this.clusters.set(id,cluster)
    }
    cluster.members.add(buildings)
    if(this.work?.cluster===cluster)this.work=undefined
    this.dirty.add(cluster)
    return ()=>{
      cluster.members.delete(buildings)
      if(this.work?.cluster===cluster)this.work=undefined
      for(const child of buildings.children){
        if(!(child instanceof T.Mesh))continue
        const bin=cluster.pooled.get(child)
        if(bin)this.removeFromBin(cluster,bin,child)
      }
      if(!cluster.members.size){
        this.clusters.delete(id)
        this.dirty.delete(cluster)
      }
    }
  }
  // The overhead map draws its own distant city. Hand the pages their own
  // meshes back meanwhile, because it shows only a few of them.
  show(joined:boolean){
    this.shown=joined
    for(const cluster of this.clusters.values()){
      for(const bin of cluster.bins.values()){
        bin.batch.visible=joined
        for(const mesh of bin.entries.keys())mesh.visible=!joined
      }
    }
  }
  // Update dirty clusters one material bin at a time within the budget.
  // A bin not yet batched keeps drawing its original meshes meanwhile.
  flush(budget=Infinity){
    if(!this.work&&!this.dirty.size)return
    const stop=performance.now()+budget
    do{
      if(!this.work){
        const cluster=this.dirty.values().next().value
        if(!cluster)return
        this.work={cluster,bins:this.pendingBins(cluster)}
      }
      const {cluster,bins}=this.work,next=bins.pop()
      if(!next){
        this.dirty.delete(cluster)
        this.work=undefined
        continue
      }
      this.applyBin(cluster,next.key,next.material,next.meshes)
    }while(performance.now()<stop)
  }
  private applyBin(cluster:Cluster,key:string,material:T.Material,meshes:T.Mesh[]){
    const addVerts=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
    const addIndices=meshes.reduce((n,m)=>n+m.geometry.index!.count,0)
    const existing=cluster.bins.get(key)
    if(!existing){
      this.createBin(cluster,key,material,meshes,addVerts,addIndices)
      return
    }
    const needInstances=existing.batch.instanceCount+meshes.length
    const needVerts=existing.activeVertices+addVerts
    const needIndices=existing.activeIndices+addIndices
    if(needInstances<=existing.maxInstances&&needVerts<=existing.maxVertices&&needIndices<=existing.maxIndices){
      // Deleted geometries do not advance _nextVertexStart/_nextIndexStart back
      // until optimize() compacts active ranges in-place.
      if(existing.batch.unusedVertexCount<addVerts||existing.batch.unusedIndexCount<addIndices){
        existing.batch.optimize()
      }
      this.appendToBin(cluster,existing,meshes)
      return
    }
    // Headroom exceeded: rebuild only this material bin instead of the whole cluster.
    const all=[...existing.entries.keys(),...meshes]
    existing.batch.removeFromParent()
    existing.batch.dispose()
    for(const mesh of existing.entries.keys())cluster.pooled.delete(mesh)
    cluster.bins.delete(key)
    this.createBin(cluster,key,material,all,needVerts,needIndices)
  }
  private createBin(cluster:Cluster,key:string,material:T.Material,meshes:T.Mesh[],vertices:number,indices:number){
    const maxInstances=Math.max(8,Math.ceil(meshes.length*headroom))
    const maxVertices=Math.ceil(vertices*headroom)
    const maxIndices=Math.ceil(indices*headroom)
    // Keep CPU vertex/index arrays on the growing BatchedMesh (do not call
    // dropVertices here) because addGeometry and optimize write/compact them.
    // Give BatchedMesh its own material variant so non-batched lod=0 meshes
    // never thrash initMaterial() on shared facade materials.
    const batch=new T.BatchedMesh(maxInstances,maxVertices,maxIndices,materialVariant(material,'batched'))
    batch.receiveShadow=true
    batch.visible=this.shown
    batch.matrixAutoUpdate=batch.matrixWorldAutoUpdate=false
    batch.updateMatrixWorld=skipStaticMatrixWorld
    const bin:SkylineBin={
      key,material,batch,entries:new Map(),
      maxInstances,maxVertices,maxIndices,
      activeVertices:0,activeIndices:0
    }
    this.appendToBin(cluster,bin,meshes)
    cluster.bins.set(key,bin)
    this.scene.add(batch)
  }
  private appendToBin(cluster:Cluster,bin:SkylineBin,meshes:T.Mesh[]){
    const {batch}=bin
    for(const mesh of meshes){
      // Culling reads these spheres from BatchedMesh geometryInfo.
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
      const geometryId=batch.addGeometry(mesh.geometry)
      const instanceId=batch.addInstance(geometryId)
      const vertices=mesh.geometry.attributes.position.count
      const indices=mesh.geometry.index!.count
      bin.entries.set(mesh,{geometryId,instanceId,vertices,indices})
      bin.activeVertices+=vertices
      bin.activeIndices+=indices
      // BatchedMesh.addInstance does not expand a cached outer boundingSphere;
      // union it here so newly joined pages are never frustum-culled.
      if(batch.boundingSphere)batch.boundingSphere.union(mesh.geometry.boundingSphere!)
      batch.boundingBox=null
      mesh.visible=!this.shown
      cluster.pooled.set(mesh,bin)
      // Keep CPU buffers for later splits/rebuilds, release redundant GPU storage.
      mesh.geometry.dispose()
    }
  }
  private removeFromBin(cluster:Cluster,bin:SkylineBin,mesh:T.Mesh){
    const entry=bin.entries.get(mesh)
    if(!entry)return
    bin.entries.delete(mesh)
    cluster.pooled.delete(mesh)
    mesh.visible=true
    bin.batch.deleteInstance(entry.instanceId)
    bin.batch.deleteGeometry(entry.geometryId)
    bin.activeVertices-=entry.vertices
    bin.activeIndices-=entry.indices
    // Dissolve a bin once fewer than two meshes remain so a lone survivor draws
    // directly without multi-draw overhead.
    if(bin.entries.size<=1){
      for(const survivor of bin.entries.keys()){
        cluster.pooled.delete(survivor)
        survivor.visible=true
      }
      bin.entries.clear()
      bin.batch.removeFromParent()
      bin.batch.dispose()
      cluster.bins.delete(bin.key)
    }
  }
  private pendingBins(cluster:Cluster){
    const bins=new Map<string,{material:T.Material;meshes:T.Mesh[]}>()
    for(const group of cluster.members)for(const mesh of group.children){
      if(mesh instanceof T.Mesh&&cluster.pooled.has(mesh))continue
      if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||!mesh.visible||mesh.name!==''||
        mesh.castShadow||!mesh.receiveShadow||Array.isArray(mesh.material)||mesh.material.transparent||
        mesh.onBeforeRender!==defaultBeforeRender||mesh.onBeforeShadow!==defaultBeforeShadow||
        mesh.customDepthMaterial||mesh.customDistanceMaterial||
        !mesh.geometry.index||mesh.geometry.groups.length)continue
      mesh.updateMatrix()
      if(!mesh.matrix.equals(identity))continue
      const key=`${materialId(mesh.material)}|${attrKey(mesh.geometry)}`
      let entry=bins.get(key)
      if(!entry)bins.set(key,entry={material:mesh.material,meshes:[]})
      entry.meshes.push(mesh)
    }
    const out:{key:string;material:T.Material;meshes:T.Mesh[]}[]=[]
    for(const [key,{material,meshes}] of bins)if(cluster.bins.has(key)||meshes.length>1)out.push({key,material,meshes})
    return out
  }
}
