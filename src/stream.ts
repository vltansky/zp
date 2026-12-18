import {unpackBuildings} from './buildingBuffers.ts'
import {clipFacade,facadeBounds} from './facadeRanges.ts'
import type {GroundData} from './groundWorker.ts'
import {SkylineBatches} from './skylineBatches.ts'
import {type GroundQueue,urgent} from './groundQueue.ts'
import {overlapsBlock} from './blockContact.ts'
import {closeFacades,stride} from './frontageLod.ts'
import type {PorchLamp} from './porchLights.ts'
import {vista,across} from './damba.ts'
import {courtyard} from './courtyard.ts'
import {enclosures} from './enclosures.ts'
import * as T from 'three'
import {World,key,size} from './geography.ts'
import {buildBuildings} from './buildings.ts'
import {terrain} from './surface.ts'
import {street,type Blocker} from './street.ts'
type Lod=0|1|2
interface Page {leave?:()=>void;ground:ReturnType<typeof terrain>;lod:Lod;architecture:Lod;group:T.Group;blocks:Blocker[];lamps:T.Vector3[];porches:PorchLamp[]}
interface Request {i:number;j:number;lod:Lod;architecture?:Lod;priority:number}
function release({group,leave}:Page){
  leave?.()
  group.removeFromParent()
  // Instanced templates and architecture materials are shared across pages. Only
  // instance attributes, generated triangles and the local ground mask expire here.
  // Wall material clones borrow every surface texture from the palette.
  // Release their shared occlusion texture only once, after the last mesh.
  let shade:T.Texture|undefined
  group.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose()
    else if(o instanceof T.Mesh){
      o.geometry.dispose()
      if(o.material.userData?.wallShade){
        shade=o.material.aoMap
        o.material.dispose()
      }
      if(o.material.userData?.page){o.material.map.dispose();o.material.dispose()}
    }
  })
  shade?.dispose()
}
export class District{
  lamps:T.Vector3[]=[]
  porches:PorchLamp[]=[]
  shadowRevision=0
  pages=new Map<number,Page>()
  queue:Request[]=[]
  last=''
  scene:T.Scene
  world:World
  private ahead:Request[]=[]
  private pending?:{request:Request;data?:GroundData;steps:Generator<void,Page>}
  private skyline?:SkylineBatches
  private groundQueue:GroundQueue
  get workerStats(){return this.groundQueue.stats}
  constructor(w:World,scene:T.Scene,queue:GroundQueue,multiDraw:boolean){
    this.world=w;this.scene=scene
    this.groundQueue=queue
    if(multiDraw)this.skyline=new SkylineBatches(scene)
  }
  update(x:number,z:number,yaw:number,quality:number){
    const id=[Math.floor(x/stride),Math.floor(z/stride),Math.round(yaw*4),quality].join(',')
    if(this.last===id)return
    this.last=id
    const keep=new Set<number>(),radius=[315,475,640][quality]
    // Keep the opposite skyline visible through a narrow strip. Loading a
    // full 1 km disc would needlessly stream the entire valley behind us.
    const reach=radius+vista(x,z)*(quality===0?680:852)
    const close=closeFacades(this.world,x,z)
    this.queue=[]
    this.ahead=[]
    for(let i=Math.floor((x-reach)/size);i<=(x+reach)/size;i++)for(let j=Math.floor((z-reach)/size);j<=(z+reach)/size;j++){
      const dx=(i+.5)*size-x,dz=(j+.5)*size-z,d=Math.hypot(dx,dz)
      const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1)
      const k=key(i,j),near=close.has(k)
      if(!near&&(d>radius+52&&(d>reach||facing<.35||Math.abs(across(x+dx,z+dz))>292)||d>253&&facing<-.35))continue
      const prev=this.pages.get(k)
      const detail=[130,168,194][quality]
      const lod:Lod=d<detail?0:d<318?1:2
      // Start the next foreground strip in the direction of travel. It
      // remains worker-only until the normal LOD boundary is crossed.
      if(lod===1&&facing>.45&&d-detail<stride*1.5*facing){
        this.ahead.push({i,j,lod:0,architecture:0,priority:d})
      }
      keep.add(k)
      // Promote only the architecture. Road surfaces, vegetation and
      // street furniture keep the original budget on remote owner tiles.
      const architecture=near?0:lod
      if(!prev||prev.lod!==lod||prev.architecture!==architecture){
        this.queue.push({i,j,lod,architecture,priority:near?Math.min(100,d):d*(1-.36*facing)+(prev?125:0)})
      }
    }
    for(const [k,page] of this.pages)if(!keep.has(k)){release(page);this.pages.delete(k);this.shadowRevision++}
    this.refreshLights()
    // Preserve partially assembled street furniture across camera turns, but
    // never publish an obsolete LOD or a tile from the previous destination.
    if(this.pending){
      const {i,j,lod,architecture}=this.pending.request
      const n=this.queue.findIndex(r=>r.i===i&&r.j===j&&r.lod===lod&&r.architecture===architecture)
      if(n<0){
        this.pending.data?.mask.close()
        this.pending=undefined
      }else this.queue[n].priority=-1
    }
    if(!this.queue.length)this.groundQueue.plan(this.ahead)
    this.queue.sort((a,b)=>a.priority-b.priority)
  }
  private refreshLights(){
    const pages=[...this.pages.values()]
    this.lamps=pages.flatMap(p=>p.lamps)
    this.porches=pages.flatMap(p=>p.porches)
  }
  private *assemble({i,j,lod,architecture=lod}:Request,data?:GroundData):Generator<void,Page>{
    const cell=this.world.at(i,j),blocks:Blocker[]=[],lamps:T.Vector3[]=[]
    const porches=data?.buildings.porches??[]
    const furniture=yield* street(this.world,cell,lod,blocks,lamps,data?.street)
    yield
    const fences=enclosures(this.world,cell,lod,blocks)
    const court=courtyard(this.world,cell,lod,blocks)
    yield
    const buildings=data?unpackBuildings(data.buildings):
      buildBuildings(cell.buildings,this.world.height,architecture,this.world.doors,porches,(x,z,r)=>this.world.wall(x,z,r))
    yield
    // Worker pages already carry their bounds. Immediate arrivals build
    // the same ranges locally. Distant geometry belongs to SkylineBatches.
    if(!data&&architecture<2)buildings.traverse(mesh=>{
      if(!(mesh instanceof T.Mesh))return
      const ranges=facadeBounds(mesh.geometry)
      if(ranges)clipFacade(mesh,ranges)
    })
    const ground=terrain(this.world,cell,lod,data)
    const group=new T.Group().add(ground,buildings,furniture,fences,court)
    // A page never moves after assembly. Bake its world matrices once so
    // every render skips the subtree instead of recomposing ~1000 objects.
    group.updateMatrixWorld(true)
    group.traverse(o=>{o.matrixAutoUpdate=false})
    group.matrixWorldAutoUpdate=false
    const leave=architecture===2?this.skyline?.join(i,j,buildings):undefined
    return {leave,group,ground,lod,architecture,blocks,lamps,porches}
  }
  load(budget=7,arrival=false){
    const drain=budget===Infinity
    // Reserve time for the last indivisible step, eviction and buffer uploads.
    const stop=performance.now()+Math.min(budget,1.2)
    if(!this.queue.length){this.skyline?.flush();return}
    // Arrival collision queries and synchronous survey scripts must finish
    // before yielding. Gameplay can keep the previous page until commit.
    const waiting=this.pending?this.queue.slice(1):this.queue
    this.groundQueue.plan(drain||arrival?[]:waiting.concat(this.ahead))
    let changed=false
    while(this.queue.length){
      const request=this.queue[0]
      if(!this.pending){
        if(arrival&&request.priority>urgent)break
        const data=drain||arrival?undefined:this.groundQueue.take(request)
        if(data===null)break
        this.pending={request,data,steps:this.assemble(request,data)}
      }
      const step=this.pending.steps.next()
      if(step.done){
        const k=key(request.i,request.j),old=this.pages.get(k)
        if(old)release(old)
        this.pages.set(k,step.value)
        this.scene.add(step.value.group)
        this.shadowRevision++
        this.queue.shift()
        this.pending=undefined
        changed=true
        // Let Three submit the new foreground buffers before adding another
        // heavy page. Smaller skyline pages can share the remaining budget.
        if(!drain&&!arrival&&request.architecture===0)break
      }
      if(!arrival&&!drain&&performance.now()>=stop)break
    }
    if(changed)this.refreshLights()
  }
  obstacle=(x:number,z:number,r:number)=>overlapsBlock(this.pages,x,z,r)
}
