import * as T from 'three'
import {device} from './deviceProfile.ts'
import {leafShadow} from './foliage.ts'
import type {World} from './geography.ts'
import {key} from './grid.ts'
import {span} from './mapBlock.ts'
import type {MapBlockData} from './mapBlockBuild.ts'
import {street} from './street.ts'
import {Batch} from './streetBatch.ts'

// Parts below this area are invisible from the lowest view the layer draws.
const smallest=.5
// Trunks, benches and signs only matter in a low view.
const large=5
// About 6 KB each. The whole city holds 6700 cells.
const remembered=device.mobile?500:2000
const stride=19
// Each refill copies the visible set and redraws the shadow map, so freshly
// planted cells wait for company.
const refillEvery=180
// In flight new cells appear a kilometre away, where nobody waits for them.
const refillAloft=450

type StreetPlan=NonNullable<MapBlockData['streets']>[number]
type Part={geometry:T.BufferGeometry;material:T.Material;fine:boolean;stamps:Float32Array}
type Cell={parts:Map<string,Part>;group?:T.Group}
type Pool={mesh:T.InstancedMesh;capacity:number;fine:boolean}

// Street planting and furniture as plain instance data. The pages' own
// batch makes a mesh for every part of every sub-cell.
class Stamps extends Batch{
  override readonly overhead=true
  override finish(){return this.group}
}
const area=new T.Vector3(),extent=new T.Vector3()
function pack(batch:Stamps):Cell{
  const parts=new Map<string,Part>()
  for(const [material,types] of batch.bins){
    // Blended contact decals become a smudge from above.
    if(material.transparent)continue
    for(const [geometry,stamps] of types){
      if(!geometry.boundingBox)geometry.computeBoundingBox()
      geometry.boundingBox!.getSize(extent)
      const bins:[number[],number[]]=[[],[]]
      for(const [matrix,color] of stamps){
        const [a,b,c]=area.setFromMatrixScale(matrix).multiply(extent).toArray().sort((p,q)=>q-p)
        // A thin pole reads by its length, a plate by its face.
        const seen=a*Math.max(b,c)
        if(seen<smallest)continue
        bins[seen<large?1:0].push(...matrix.elements,color.r,color.g,color.b)
      }
      bins.forEach((values,fine)=>{
        if(values.length)parts.set(geometry.id+','+material.id+','+fine,{geometry,material,fine:!!fine,stamps:new Float32Array(values)})
      })
    }
  }
  return {parts,group:batch.group.children.length?batch.group:undefined}
}

// The trees, kiosks and stops of the overhead view. Every cell keeps its own
// stamps, and one instanced draw per material shows all cells in the picture.
export class MapTrees{
  // Grows whenever the drawn set changes, so the shadow map follows.
  revision=0
  private world:World
  private group:T.Group
  private cells=new Map<number,Cell>()
  private shown=new Set<number>()
  private pools=new Map<string,Pool>()
  private work?:{k:number;batch:Stamps;steps:Generator}
  private filled=0
  private plans=new Map<number,StreetPlan>()
  constructor(world:World,group:T.Group){this.world=world;this.group=group}
  // The worker has already worked out the paving and planting of a block.
  plan(bi:number,bj:number,plans:MapBlockData['streets']){
    plans?.forEach((plan,n)=>{
      const k=key(bi*span+n%span,bj*span+Math.floor(n/span))
      if(!this.cells.has(k))this.plans.set(k,plan)
    })
    // A block that left before its trees were planted never collects its plan.
    // A cell without one works it out here instead.
    for(const k of this.plans.keys()){
      if(this.plans.size<=remembered)break
      this.plans.delete(k)
    }
  }
  // Plant without drawing. True once every cell is ready.
  prepare(wanted:readonly number[],stop:number){
    for(const k of wanted)while(!this.cells.has(k)){
      if(performance.now()>=stop)return false
      this.plant(k,stop)
    }
    return true
  }
  // Cells come nearest first. `budget` is in ms and covers planting only.
  // Only the first `close` cells keep their trunks, benches and signs.
  frame(wanted:ReadonlySet<number>,coarse:boolean,budget:number,close=Infinity){
    const stop=performance.now()+budget
    let waiting=false
    for(const k of wanted){
      const cell=this.cells.get(k)
      if(!cell){
        if(performance.now()<stop)this.plant(k,stop)
        if(!this.cells.has(k)){waiting=true;break}
      }
    }
    // A cell that left the picture stays in the buffers until one arrives.
    let gained=false,lost=0
    for(const k of wanted)if(!this.shown.has(k)&&this.cells.has(k)){gained=true;break}
    for(const k of this.shown)if(!wanted.has(k))lost++
    if((gained||lost>this.shown.size/3)&&(!waiting||stop-this.filled>refillEvery)&&(close===Infinity||stop-this.filled>refillAloft)){
      this.filled=stop
      this.fill(wanted,close)
    }
    for(const {mesh,fine} of this.pools.values())mesh.visible=mesh.count>0&&!(fine&&coarse)
  }
  dispose(){
    for(const {mesh} of this.pools.values()){mesh.removeFromParent();mesh.dispose()}
    for(const cell of this.cells.values())this.drop(cell)
    this.pools.clear();this.cells.clear();this.plans.clear()
  }

  private plant(k:number,stop:number){
    if(this.work?.k!==k){
      const i=Math.round(k/65536),batch=new Stamps(this.world.height)
      this.work={k,batch,steps:street(this.world,this.world.at(i,k-i*65536),2,[],[],this.plans.get(k),batch)}
      this.plans.delete(k)
    }
    const {batch,steps}=this.work
    do if(steps.next().done){
      this.cells.set(k,pack(batch))
      this.work=undefined
      this.forget()
      return
    }while(performance.now()<stop)
  }
  private forget(){
    for(const [k,cell] of this.cells){
      if(this.cells.size<=remembered)return
      if(this.shown.has(k))continue
      this.drop(cell)
      this.cells.delete(k)
    }
  }
  private drop({group}:Cell){
    group?.removeFromParent()
    group?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  }
  private fill(wanted:ReadonlySet<number>,close:number){
    this.revision++
    const totals=new Map<string,number>(),parts:[string,Part][]=[]
    for(const k of this.shown)if(!wanted.has(k))this.cells.get(k)?.group?.removeFromParent()
    this.shown.clear()
    for(const k of wanted){
      const cell=this.cells.get(k)
      if(!cell)continue
      const near=this.shown.size<close
      this.shown.add(k)
      if(cell.group&&cell.group.parent!==this.group)this.group.add(cell.group)
      for(const [id,part] of cell.parts)if(near||!part.fine){
        parts.push([id,part])
        totals.set(id,(totals.get(id)??0)+part.stamps.length/stride)
      }
    }
    for(const pool of this.pools.values())pool.mesh.count=0
    for(const [id,part] of parts){
      const {mesh}=this.pool(id,part,totals.get(id)!),matrices=mesh.instanceMatrix.array,colors=mesh.instanceColor!.array
      let n=mesh.count
      for(let at=0;at<part.stamps.length;at+=stride,n++){
        for(let e=0;e<16;e++)matrices[n*16+e]=part.stamps[at+e]
        for(let e=0;e<3;e++)colors[n*3+e]=part.stamps[at+16+e]
      }
      mesh.count=n
    }
    for(const {mesh} of this.pools.values()){
      if(!mesh.count)continue
      for(const [attribute,width] of [[mesh.instanceMatrix,16],[mesh.instanceColor!,3]] as const){
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0,mesh.count*width)
        attribute.needsUpdate=true
      }
    }
  }
  private pool(id:string,{geometry,material,fine}:Part,count:number){
    const old=this.pools.get(id)
    if(old&&old.capacity>=count)return old
    // Buffers cannot grow in place. Half as much again keeps this rare.
    const capacity=Math.ceil(count*1.5/32)*32
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    // The pool spans the picture, so its bounds would never cull anything.
    mesh.frustumCulled=false
    mesh.matrixAutoUpdate=false
    mesh.name='map-trees'
    mesh.receiveShadow=true
    mesh.castShadow=!fine&&!material.userData.noShadow
    mesh.customDepthMaterial=leafShadow(material)
    if(old){old.mesh.removeFromParent();old.mesh.dispose()}
    this.group.add(mesh)
    const pool={mesh,capacity,fine}
    this.pools.set(id,pool)
    return pool
  }
}
