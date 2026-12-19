import {unpackBuildingsSteps} from './buildingBuffers.ts'
import {clipFacade,facadeBounds} from './facadeRanges.ts'
import type {GroundData} from './groundWorker.ts'
import {SkylineBatches} from './skylineBatches.ts'
import {discard,type GroundQueue} from './groundQueue.ts'
import {overlapsBlock} from './blockContact.ts'
import {stride} from './frontageLod.ts'
import {rectDistance,select,urgent,type Lod,type Request} from './streamPolicy.ts'
import {device} from './deviceProfile.ts'
import type {PorchLamp} from './porchLights.ts'
import {courtyard} from './courtyard.ts'
import {enclosures} from './enclosures.ts'
import * as T from 'three'
import {World,key} from './geography.ts'
import {buildBuildings} from './buildings.ts'
import {terrain} from './surface.ts'
import {street,type Blocker} from './street.ts'
interface Page {i:number;j:number;leave?:()=>void;ground:ReturnType<typeof terrain>;lod:Lod;architecture:Lod;group:T.Group;blocks:Blocker[];lamps:T.Vector3[];porches:PorchLamp[]}
// Detach immediately so the replaced page never draws again and SkylineBatches
// unhides survivors before any source geometry goes away. GPU deletion of a
// full LOD1 page took up to 14 ms in one frame, so it is drained in chunks.
function* release({group,leave}:Page):Generator<void,void>{
  leave?.()
  group.removeFromParent()
  yield
  // Instanced templates and architecture materials are shared across pages. Only
  // instance attributes, generated triangles and the local ground mask expire here.
  // Wall material clones borrow every surface texture from the palette.
  // Release their shared occlusion texture only once, after the last mesh.
  const meshes:T.Mesh[]=[]
  group.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  let shade:T.Texture|undefined
  for(let n=0;n<meshes.length;n++){
    const o=meshes[n]
    if(o instanceof T.InstancedMesh)o.dispose()
    else{
      o.geometry.dispose()
      const m=o.material as T.MeshStandardMaterial
      if(m.userData?.wallShade){
        shade=m.aoMap??undefined
        m.dispose()
      }
      if(m.userData?.page){m.map?.dispose();m.dispose()}
    }
    if(n%24===23)yield
  }
  shade?.dispose()
}
export class District{
  lamps:T.Vector3[]=[]
  porches:PorchLamp[]=[]
  shadowRevision=0
  nearShadowRevision=0
  farShadowRevision=0
  pages=new Map<number,Page>()
  queue:Request[]=[]
  last=''
  scene:T.Scene
  world:World
  private viewX=0
  private viewZ=0
  private updateMs=0
  private ahead:Request[]=[]
  private pending?:{request:Request;data?:GroundData;steps:Generator<void,Page>}
  private trash:Generator<void,void>[]=[]
  private discard(page:Page){
    const steps=release(page)
    steps.next()
    this.trash.push(steps)
  }
  // Dispose detached pages until the deadline. At least one chunk runs per
  // call so eviction can never outpace disposal while the queue stays busy.
  private sweep(stop:number){
    while(this.trash.length){
      if(this.trash[0].next().done)this.trash.shift()
      if(performance.now()>=stop)return
    }
  }
  private skyline?:SkylineBatches
  private groundQueue:GroundQueue
  get workerStats(){return this.groundQueue.stats}
  constructor(w:World,scene:T.Scene,queue:GroundQueue,multiDraw:boolean){
    this.world=w;this.scene=scene
    this.groundQueue=queue
    if(multiDraw)this.skyline=new SkylineBatches(scene)
  }
  private touchShadows(i:number,j:number,casts:boolean){
    if(!casts)return
    const d=rectDistance(this.viewX,this.viewZ,i,j)
    if(d<=128)this.nearShadowRevision++
    if(d<=256)this.farShadowRevision++
  }
  update(x:number,z:number,yaw:number,quality:number,travel=yaw,speed=0){
    this.viewX=x;this.viewZ=z
    const id=[Math.floor(x/stride),Math.floor(z/stride),Math.round(yaw*4),Math.round(travel*4),quality].join(',')
    if(this.last===id){this.updateMs=0;return}
    const started=performance.now()
    this.last=id
    const {keep,queue,ahead}=select(this.world,this.pages,x,z,yaw,quality,travel,device.nearPages,speed)
    this.queue=queue
    this.ahead=ahead
    for(const [k,page] of this.pages)if(!keep.has(k)){
      this.discard(page);this.pages.delete(k);this.shadowRevision++
      this.touchShadows(page.i,page.j,page.lod<2||page.architecture<2)
    }
    this.refreshLights()
    // Preserve partially assembled street furniture across camera turns, but
    // never publish an obsolete LOD or a tile from the previous destination.
    if(this.pending){
      const {i,j,lod,architecture}=this.pending.request
      const n=this.queue.findIndex(r=>r.i===i&&r.j===j&&r.lod===lod&&r.architecture===architecture)
      if(n<0){
        if(this.pending.data)discard(this.pending.data)
        this.pending=undefined
      }else this.queue[n].priority=-1
    }
    if(!this.queue.length)this.groundQueue.plan(this.ahead)
    this.queue.sort((a,b)=>a.priority-b.priority)
    this.updateMs=performance.now()-started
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
    // Each phase below is indivisible, so yield between them and let the
    // frame budget split a page across frames. An abandoned page was never
    // drawn and owns no GPU resources yet.
    const fences=enclosures(this.world,cell,lod,blocks)
    yield
    const court=courtyard(this.world,cell,lod,blocks)
    yield
    const buildings=data?yield* unpackBuildingsSteps(data.buildings):
      buildBuildings(cell.buildings,this.world.height,architecture,this.world.doors,porches,(x,z,r)=>this.world.wall(x,z,r))
    yield
    // Worker pages already carry their bounds. Immediate arrivals build
    // the same ranges locally. Distant geometry belongs to SkylineBatches.
    if(!data&&architecture<2){
      buildings.traverse(mesh=>{
        if(!(mesh instanceof T.Mesh))return
        const ranges=facadeBounds(mesh.geometry)
        if(ranges)clipFacade(mesh,ranges)
      })
      yield
    }
    const ground=terrain(this.world,cell,lod,data)
    yield
    const group=new T.Group().add(ground,buildings,furniture,fences,court)
    // A page never moves after assembly. Bake its world matrices once so
    // every render skips the subtree instead of recomposing ~1000 objects.
    group.updateMatrixWorld(true)
    group.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
    yield
    const leave=architecture===2?this.skyline?.join(i,j,buildings):undefined
    return {i,j,leave,group,ground,lod,architecture,blocks,lamps,porches}
  }
  private commit(request:Request,page:Page){
    const k=key(request.i,request.j),old=this.pages.get(k)
    if(old)this.discard(old)
    this.pages.set(k,page)
    this.scene.add(page.group)
    this.shadowRevision++
    this.touchShadows(page.i,page.j,page.lod<2||page.architecture<2||!!old&&(old.lod<2||old.architecture<2))
    this.queue.splice(this.queue.indexOf(request),1)
  }
  // Start steps for up to budget ms. A frame keeps it small to leave room
  // for the last indivisible step, eviction and buffer uploads.
  load(budget=1.2,arrival=false){
    const drain=budget===Infinity
    const spent=drain||arrival?0:this.updateMs
    this.updateMs=0
    const remaining=Math.max(0,budget-spent)
    const stop=performance.now()+remaining
    this.sweep(drain?Infinity:stop)
    if(!this.queue.length){if(remaining>0||drain)this.skyline?.flush(Math.max(0,stop-performance.now()));return}
    // Arrival collision queries and synchronous survey scripts must finish
    // before yielding. Gameplay can keep the previous page until commit.
    // An arrival still uses any tile the worker has already finished.
    // The next regular frame replans whatever the arrival leaves behind.
    const waiting=this.pending?this.queue.slice(1):this.queue
    if(!arrival)this.groundQueue.plan(drain?[]:waiting.concat(this.ahead))
    if(!arrival&&!drain&&remaining<=0)return
    let changed=false
    while(this.queue.length){
      const request=this.queue[0]
      if(!this.pending){
        if(arrival&&request.priority>urgent)break
        const data=arrival?this.groundQueue.claim(request):drain?undefined:this.groundQueue.take(request)
        if(data===null)break
        this.pending={request,data,steps:this.assemble(request,data)}
      }
      const step=this.pending.steps.next()
      if(step.done){
        this.commit(request,step.value)
        this.pending=undefined
        changed=true
        // Let Three submit the new foreground buffers before adding another
        // heavy page. Smaller skyline pages can share the remaining budget.
        if(!drain&&!arrival&&request.architecture===0)break
      }
      if(!arrival&&!drain&&performance.now()>=stop)break
    }
    if(changed)this.refreshLights()
    // A synchronous drain leaves the steady state, distant batches included.
    if(drain&&!this.queue.length)this.skyline?.flush()
  }
  // Build the urgent part of an arrival before the first frame, sharing it
  // with the worker. The worker takes tiles from the front of the queue in
  // priority order. The main thread builds tiles from the back, unposted ones
  // first, and yields between them so finished worker pages can be committed.
  // It never waits for the worker, so the worst case is the synchronous arrival.
  async prepare(x:number,z:number,yaw:number,quality:number){
    this.update(x,z,yaw,quality)
    for(;;){
      const list=this.queue.filter(r=>r.priority<=urgent)
      if(!list.length)break
      this.groundQueue.plan(list)
      let request:Request|undefined,data:GroundData|undefined
      for(const r of list)if((data=this.groundQueue.claim(r))){request=r;break}
      request??=list.filter(r=>!this.groundQueue.posted(r)).at(-1)??list.at(-1)!
      const steps=this.assemble(request,data)
      let step
      while(!(step=steps.next()).done);
      this.commit(request,step.value)
      await this.groundQueue.settle(0)
    }
    this.refreshLights()
  }
  obstacle=(x:number,z:number,r:number)=>overlapsBlock(this.pages,x,z,r)
}
