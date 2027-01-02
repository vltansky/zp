import {PageRetirement} from './pageRetirement.ts'
import {DamageScene} from './damageScene.ts'
import {pageProps} from './damageParts.ts'
import {DistrictPacks,region} from './districtPacks.ts'
import {landingCollisionReach,landingPackRadius,landingPacks,predictedTile} from './districtTravel.ts'
import {pageSky} from './skyTransfer.ts'
import {unpackBuildings} from './buildingBuffers.ts'
import {clipFacade,facadeBounds} from './facadeRanges.ts'
import type {GroundData} from './groundWorker.ts'
import {SkylineBatches} from './skylineBatches.ts'
import {PageBatches} from './pageBatches.ts'
import {coalesceInstanced} from './coalesceInstanced.ts'
import {discard,type GroundQueue} from './groundQueue.ts'
import {overlapsBlock} from './blockContact.ts'
import type {Climb} from './fenceClimb.ts'
import {stride} from './frontageLod.ts'
import {drivingBudget,inView,rectDistance,select,streetReach,flightPages,selectOverlook,urgent,type Lod,type Request} from './streamPolicy.ts'
import {device} from './deviceProfile.ts'
import {dropVertices} from './uploadOnce.ts'
import {inSlices} from './startupWork.ts'
import {lampHeads} from './lampGrid.ts'
import {CrownArrivals,fineTrees} from './crownDetail.ts'
import type {FineTree} from './fineCrown.ts'
import type {PorchLamp} from './porchLights.ts'
import {courtyard} from './courtyard.ts'
import {enclosures} from './enclosures.ts'
import * as T from 'three'
import type {Doorway} from './doorways.ts'
import {size} from './grid.ts'
import {MapLayer} from './mapLayer.ts'
import {World,key} from './geography.ts'
import {buildBuildings} from './buildings.ts'
import {terrain} from './surface.ts'
import {street,type Blocker} from './street.ts'
import {markCullBox} from './sceneCull.ts'
interface Page {furniture:T.Group;leave?:()=>void;ground:ReturnType<typeof terrain>;lod:Lod;architecture:Lod;group:T.Group;blocks:Blocker[];lamps:T.Vector3[];heads:number[];crowns:FineTree[];porches:PorchLamp[];doors:readonly Doorway[]}
function release({group,leave}:Page,retired?:PageRetirement){
  leave?.()
  group.removeFromParent()
  // Instanced templates and architecture materials are shared across pages. Only
  // instance attributes, generated triangles and the local ground mask expire here.
  // Wall material clones borrow every surface texture from the palette.
  // Release their shared occlusion texture only once, after the last mesh.
  let shade:T.Texture|undefined
  group.traverse(o=>{
    if(o instanceof T.InstancedMesh){if(retired)retired.add(o);else o.dispose()}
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
// Below this height single trees and window frames fill enough pixels to show
// the street's own pages. Above it the map blocks look the same.
const pagesBelow=135,pagesReach=190
// A flight hands the city over at this height. Drawing street pages and map
// blocks together all the way up would make the opening the slowest part.
const handover=70
export class District{
  readonly damage=new DamageScene(()=>{this.shadowRevision++;this.nearShadowRevision++;this.refreshLights()})
  readonly crownArrivals=new CrownArrivals()
  lamps:T.Vector3[]=[]
  // Every lit head in the loaded pages, as lampGrid.ts reads them.
  heads:readonly number[]=[]
  crowns:readonly FineTree[]=[]
  porches:PorchLamp[]=[]
  shadowRevision=0
  // Tracks only shadow-casting changes inside near-sun reach so distant lod=2
  // streaming does not rebuild the static near ShadowCache every frame.
  nearShadowRevision=0
  pages=new Map<number,Page>()
  queue:Request[]=[]
  last=''
  nearLimit=device.nearPages
  scene:T.Scene
  world:World
  private readonly headsA:number[]=[]
  private readonly headsB:number[]=[]
  private readonly crownsA:FineTree[]=[]
  private readonly crownsB:FineTree[]=[]
  private ahead:Request[]=[]
  private overlookStreet?:Set<number>
  private overlookShown?:Set<number>
  private overlookTarget?:Set<number>
  private overlookRequired?:Set<number>
  private map?:MapLayer
  // At rest above the city the map layer draws it alone. During the flights
  // the resident street pages share the picture.
  private resting=false
  // Map blocks surround the machine while it is in the air.
  private airborne=false
  // The layer keeps standing in for street pages after a landing.
  private filling=false
  private lifted=false
  private here:readonly [number,number]=[0,0]
  private overlookLanding?:ReturnType<typeof landingPacks>
  private readonly retired=new PageRetirement()
  private pending?:{request:Request;data?:GroundData;steps:Generator<void,Page>}
  private skyline?:SkylineBatches
  private furniture:PageBatches
  private nearFurniture:PageBatches
  private groundQueue:GroundQueue
  private packs:DistrictPacks
  private predicting=false
  private predictionAfter=0
  prefetch=(x:number,z:number)=>this.packs.request({i:Math.floor(x/size),j:Math.floor(z/size)},5)
  prefetchTravel(x:number,z:number,vx:number,vz:number){
    const now=performance.now()
    if(this.predicting||now<this.predictionAfter)return
    this.predictionAfter=now+200
    const tile=predictedTile(x,z,vx,vz)
    if(!tile)return
    // A single speculative district leaves connections for the visible queue.
    const waiting=this.packs.prefetch(tile)
    if(!waiting)return
    this.predicting=true
    const done=()=>{this.predicting=false}
    void waiting.then(done,done)
  }
  private plan(list:Request[]){
    // GroundQueue admits at most twelve jobs. A patch must precede its
    // first job in the worker message queue, even on a fast cache hit.
    const ready:Request[]=[]
    let requested=false
    for(const tile of list){
      if(this.packs.ready(tile))ready.push(tile)
      else if(!requested){this.packs.request(tile);requested=true}
      if(ready.length===12)break
    }
    this.groundQueue.plan(ready)
  }
  get workerStats(){return this.groundQueue.stats}
  constructor(w:World,scene:T.Scene,queue:GroundQueue,multiDraw:boolean){
    this.world=w;this.scene=scene
    this.damage.scene=scene
    this.damage.ground=w.height
    this.groundQueue=queue
    this.packs=new DistrictPacks(w,rows=>queue.district(rows))
    this.furniture=new PageBatches(scene)
    this.nearFurniture=new PageBatches(scene,2,true)
    if(multiDraw)this.skyline=new SkylineBatches(scene)
  }
  // Without a worker the overhead view keeps drawing street pages.
  overview(gl:T.WebGLRenderer,compile:(mesh:T.Object3D)=>Promise<void>){
    if(this.groundQueue.mapWorker)this.map=new MapLayer(this.world,this.scene,this.groundQueue,this.packs,gl,compile)
  }
  // The overhead view has its own layer and never waits for street pages.
  get mapped(){return !!this.map&&this.groundQueue.mapWorker}
  get mapRested(){return this.map?.rested??true}
  get mapPending(){return this.map?.pending??0}
  // Moves with every change of shadow casters, pages and map blocks alike.
  get casters(){return this.shadowRevision+(this.map?.revision??0)}
  // Moves only when casters inside near-sun range change.
  get nearCasters(){return this.nearShadowRevision+(this.map?.revision??0)}
  private affectsNearShadow(i:number,j:number,lod:Lod,architecture:Lod){
    if(this.overlookStreet)return true
    if(lod>=2&&architecture>=2)return false
    // Max near shadow frustum is 88 m + 16 m snap margin; 130 m is strictly conservative.
    return rectDistance(this.here[0],this.here[1],i,j)<=130
  }
  private rest(on:boolean){
    if(this.resting===on)return
    this.resting=on
    this.furniture.show(!on)
    this.nearFurniture.show(!on)
    this.skyline?.show(!on)
    if(!on)for(const page of this.pages.values())page.group.visible=true
    this.shadowRevision++
    this.nearShadowRevision++
  }
  private updateMap(map:MapLayer,camera:T.PerspectiveCamera,focus:T.Vector3,quality:number,flying:boolean,landing:boolean){
    const height=camera.position.y-focus.y
    // Once lifted, a block still on its way must not bring the pages back.
    this.lifted=!flying||height>handover&&(this.lifted||map.complete)
    const close=this.lifted&&height<pagesBelow
    const street=this.overlookStreet??=new Set(this.pages.keys())
    this.rest(this.lifted)
    this.filling=true
    if(this.lifted)for(const [k,page] of this.pages){
      const i=Math.round(k/65536),visible=close&&page.lod<2&&rectDistance(focus.x,focus.z,i,k-i*65536)<pagesReach
      if(page.group.visible!==visible){page.group.visible=visible;this.shadowRevision++;this.nearShadowRevision++}
    }
    const shown=(k:number)=>!!this.pages.get(k)?.group.visible
    map.streets=this.lifted?[]:this.pages.keys()
    map.frame(camera,focus,shown)
    // Street pages stream only around the middle of a low view, and around
    // the destination of a landing. An opening flight finds them all resident.
    const id=['map',Math.floor(focus.x/stride),Math.floor(focus.z/stride),close,flying,landing,quality].join(',')
    if(this.last===id)return
    this.last=id
    const keep=new Set(flying?this.pages.keys():street)
    let queue:Request[]=[]
    if(flying?!landing:close){
      const selection=selectOverlook(this.world,this.pages,camera,focus,[focus.x,focus.z],quality,flying)
      queue=selection.queue.filter(({i,j,lod})=>{
        const distance=rectDistance(focus.x,focus.z,i,j)
        return distance<(flying?315:pagesReach)&&(flying||lod<2)&&!this.pages.has(key(i,j))
      })
      if(!flying)for(const [k] of this.pages){
        const i=Math.round(k/65536)
        if(rectDistance(focus.x,focus.z,i,k-i*65536)<pagesReach*1.5)keep.add(k)
      }
    }
    this.schedule({keep,queue,ahead:[]})
  }
  // Drop the overhead state once the street camera is back.
  private leaveMap(){
    this.overlookStreet=undefined
    this.lifted=false
    this.rest(false)
    this.fill()
  }
  private fill(){
    if(!this.filling)return
    const missing=new Set<number>()
    for(const {i,j} of this.queue)if(!this.pages.has(key(i,j)))missing.add(key(i,j))
    this.map?.fill(missing)
    this.filling=missing.size>0
  }
  // Doors drawn close enough to try, page by page.
  *doors(){
    for(const page of this.pages.values())if(page.doors.length)yield page.doors
  }
  // Every cell drawn in detail, as a street page or a map block.
  *detailed(){
    yield* this.pages.keys()
    if(this.airborne&&this.map)yield* this.map.drawnCells()
  }
  private fly(x:number,z:number,heading:number,altitude:number,flying:boolean){
    const up=flying&&!!this.map&&this.mapped&&altitude>(this.airborne?10:14)
    if(up)this.map!.fly(x,z,heading,k=>this.pages.has(k))
    else if(this.airborne){this.filling=true;this.last=''}
    if(up)this.filling=false
    this.airborne=up
    return up
  }
  update(x:number,z:number,yaw:number,quality:number,travel=yaw,altitude=0,reachScale=1,flying=false,driving=false,ring=1){
    const up=this.fly(x,z,travel,altitude,flying)
    if(!up)reachScale=streetReach(device.mobile,quality,reachScale)
    const id=[Math.floor(x/stride),Math.floor(z/stride),Math.round(yaw*4),Math.round(travel*(driving?10:4)),quality,Math.round(altitude/(up?16:32)),up,driving,Math.round(reachScale*100),ring].join(',')
    if(this.last===id)return
    this.last=id
    this.here=[x,z]
    this.overlookStreet=this.overlookShown=this.overlookTarget=this.overlookRequired=undefined
    this.overlookLanding=undefined
    this.schedule(select(this.world,this.pages,x,z,yaw,quality,travel,this.nearLimit,altitude,reachScale,up?flightPages(altitude):Infinity,driving&&!flying,ring))
    if(this.map&&!up)this.leaveMap()
  }
  updateOverlook(camera:T.PerspectiveCamera,focus:T.Vector3,parked:readonly [number,number],quality:number,flying=false,landing=!flying){
    if(this.map&&this.mapped){this.updateMap(this.map,camera,focus,quality,flying,landing);return}
    const {x,y,z}=camera.position,{x:pitch,y:yaw,z:roll}=camera.rotation
    const id=['overlook',x,y,z,pitch,yaw,roll,camera.fov,camera.aspect,quality,flying,landing].join(',')
    if(this.last===id)return
    this.last=id
    const street=this.overlookStreet??=new Set(this.pages.keys())
    this.overlookShown??=street
    const selection=selectOverlook(this.world,this.pages,camera,focus,parked,quality,flying)
    // The parked street stays resident at its original detail or better.
    for(const k of street)selection.keep.add(k)
    const queue=selection.queue.filter(request=>{
      const k=key(request.i,request.j)
      const page=street.has(k)?this.pages.get(k):undefined
      return !page||request.lod<=page.lod&&(request.architecture??request.lod)<=page.architecture
    })
    this.overlookTarget=new Set(selection.keep)
    this.overlookRequired=selection.required
    this.overlookLanding=landing?landingPacks(selection.required,region):undefined
    // The visible camera stays put while the incoming view loads, so the
    // pages under its last complete view must remain resident until the cut.
    for(const k of this.overlookShown)selection.keep.add(k)
    this.schedule({...selection,queue})
    if(this.queue[0])this.packs.request(this.queue[0])
    this.landingPacksReady()
  }
  private landingPacksReady(){
    let ready=true
    for(const tile of this.overlookLanding??[]){
      if(this.packs.ready(tile,0))continue
      this.packs.request(tile,0)
      ready=false
    }
    return ready
  }
  prepareLanding(x:number,z:number,yaw:number,quality:number){
    // Load collision geometry before checking a click. Keep the visible map
    // and the original street intact in case the destination is blocked.
    const tile={i:Math.floor(x/size),j:Math.floor(z/size)}
    if(!this.packs.ready(tile,landingPackRadius)){
      this.packs.request(tile,landingPackRadius)
      return false
    }
    const selection=select(this.world,this.pages,x,z,yaw,quality,yaw,this.nearLimit)
    for(const request of selection.queue){
      if(request.i>=Math.floor((x-landingCollisionReach)/size)&&request.i<=Math.floor((x+landingCollisionReach)/size)&&
        request.j>=Math.floor((z-landingCollisionReach)/size)&&request.j<=Math.floor((z+landingCollisionReach)/size))request.priority=-2
    }
    for(const k of this.pages.keys())selection.keep.add(k)
    this.last=''
    this.schedule(selection)
    this.load(Infinity,true,false,-1)
    return this.collisionReady(x,z,landingCollisionReach,true)
  }
  showOverlook(){
    // The map layer always has something to draw, so the camera never waits.
    if(this.mapped)return true
    if(!this.landingPacksReady())return false
    for(const k of this.overlookRequired??[])if(!this.pages.has(k))return false
    if(this.overlookShown!==this.overlookTarget){
      for(const k of this.overlookShown??[]){
        if(this.overlookTarget?.has(k))continue
        const page=this.pages.get(k)
        if(!page)continue
        release(page);this.pages.delete(k);this.shadowRevision++;this.nearShadowRevision++
      }
      this.overlookShown=this.overlookTarget
      this.refreshLights()
    }
    return true
  }
  private schedule({keep,queue,ahead}:ReturnType<typeof select>){
    this.queue=queue
    this.ahead=ahead
    for(const [k,page] of this.pages)if(!keep.has(k)){
      const i=Math.round(k/65536),j=k-i*65536
      const near=this.affectsNearShadow(i,j,page.lod,page.architecture)
      release(page,this.retired);this.pages.delete(k);this.shadowRevision++
      if(near)this.nearShadowRevision++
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
      }else this.queue[n].priority=-Infinity // Keep its generator ahead of landing requests too.
    }
    if(!this.queue.length)this.plan(this.ahead)
    this.queue.sort((a,b)=>a.priority-b.priority)
  }
  private refreshLights(){
    this.lamps.length=0
    this.porches.length=0
    // Ping-pong persistent buffers so lampGrid.ts and crownDetail.ts still see
    // a new array reference on every update without per-refresh allocations.
    const heads=this.heads===this.headsA?this.headsB:this.headsA
    const crowns=this.crowns===this.crownsA?this.crownsB:this.crownsA
    heads.length=0
    crowns.length=0
    for(const p of this.pages.values()){
      const props=this.damage.active?pageProps.get(p.furniture):undefined
      const dark=props?.filter(a=>a.down&&a.light)
      for(let i=0;i<p.lamps.length;i++)if(!dark?.length||!dark.some(a=>a.light===p.lamps[i]))this.lamps.push(p.lamps[i])
      for(let i=0;i<p.heads.length;i+=4){
        if(dark?.length&&dark.some(a=>Math.hypot(a.light!.x-p.heads[i],a.light!.z-p.heads[i+2])<.1))continue
        heads.push(p.heads[i],p.heads[i+1],p.heads[i+2],p.heads[i+3])
      }
      const fallen=props?.filter(a=>a.down&&a.kind==='tree')
      for(const tree of p.crowns){
        const m=tree.matrix.elements
        if(!fallen?.length||!fallen.some(a=>Math.hypot(a.x-m[12],a.z-m[14])<1))crowns.push(tree)
      }
      for(let i=0;i<p.porches.length;i++)this.porches.push(p.porches[i])
    }
    this.heads=heads
    this.crowns=crowns
  }
  private *assemble({i,j,lod,architecture=lod}:Request,data?:GroundData):Generator<void,Page>{
    const cell=this.world.at(i,j),blocks:Blocker[]=[],lamps:T.Vector3[]=[]
    const porches=data?.buildings.porches??[]
    const furniture=yield* street(this.world,cell,lod,blocks,lamps,data?.street)
    const heads=lampHeads(furniture),crowns=lod?[]:fineTrees(furniture)
    yield
    // Yield between phases and within building pages to let the
    // frame budget split a page across frames. An abandoned page was never
    // drawn and owns no GPU resources yet.
    const fences=enclosures(this.world,cell,lod,blocks)
    yield
    const court=courtyard(this.world,cell,lod,blocks)
    yield
    const buildings=data?yield* unpackBuildings(data.buildings):
      buildBuildings(cell.buildings,this.world.height,architecture,this.world.doors,porches,(x,z,r)=>this.world.wall(x,z,r),(x,z)=>this.world.wet(x,z))
    if(buildings.userData.bays?.length){
      let list=pageProps.get(furniture)
      if(!list)pageProps.set(furniture,list=[])
      for(const bay of buildings.userData.bays)list.push({...bay,parts:[]})
      delete buildings.userData.bays
    }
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
    if(!data&&lod<2)pageSky(this.world,i,j,ground.geometry)(buildings)
    // Distant buildings and non-shadow-casting mid-ring meshes joined into
    // SkylineBatches keep CPU vertices for batch appends and rebuilds.
    if(architecture<2)buildings.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      if(architecture===0||!this.skyline||o.castShadow||!o.receiveShadow||Array.isArray(o.material)||o.material.transparent)dropVertices(o.geometry)
    })
    yield
    coalesceInstanced(furniture)
    coalesceInstanced(fences)
    coalesceInstanced(court)
    yield
    const group=new T.Group().add(ground,buildings,furniture,fences,court)
    // A page never moves after assembly. Bake its world matrices once and
    // replace updateMatrixWorld with a no-op so Three's per-frame scene
    // traversal skips the entire subtree instead of visiting ~1000 static nodes.
    group.updateMatrixWorld(true)
    markCullBox(group)
    group.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
    group.matrixWorldAutoUpdate=false
    group.updateMatrixWorld=()=>{}
    const apart=architecture>=1?this.skyline?.join(i,j,buildings):undefined
    const s1=this.skyline?.join(i,j,furniture),s2=this.skyline?.join(i,j,fences),s3=this.skyline?.join(i,j,court)
    const target=lod>0?this.furniture:this.nearFurniture
    const l1=target.join(i,j,lod,furniture),l2=target.join(i,j,lod,fences),l3=target.join(i,j,lod,court)
    const leave=()=>{apart?.();s1?.();s2?.();s3?.();l1();l2();l3()}
    return {furniture,leave,group,ground,lod,architecture,blocks,lamps,heads,crowns,porches,doors:buildings.userData.doors??[]}
  }
  private commit(request:Request,page:Page,animate=false){
    const k=key(request.i,request.j),old=this.pages.get(k)
    if(animate){
      if(old&&old.lod>0&&page.lod===0)this.crownArrivals.start(page.group)
      if(!old&&page.lod>0)this.crownArrivals.start(page.group,true)
    }
    if(old)release(old,animate?this.retired:undefined)
    const unmount=this.damage.mount(page.furniture),leave=page.leave
    page.leave=()=>{unmount();leave?.()}
    this.pages.set(k,page)
    this.scene.add(page.group)
    this.shadowRevision++
    if(this.affectsNearShadow(request.i,request.j,page.lod,page.architecture)||
      old&&this.affectsNearShadow(request.i,request.j,old.lod,old.architecture))this.nearShadowRevision++
    this.queue.splice(this.queue.indexOf(request),1)
  }
  // Fill the route while stopped too. Otherwise pulling away immediately
  // after entering the car exposes the edges of the walking view.
  loadDrive(speed:number,dt:number,opening=false,cap=16){
    const first=this.queue[0]
    const urgentRoad=!!first&&first.priority<=urgent
    // A resumed page sorts first even across the district. Check the actual
    // gap before spending catch-up time on that unfinished page.
    const budget=first?drivingBudget(speed,dt,urgentRoad,this.pages.has(key(first.i,first.j)),
      rectDistance(this.here[0],this.here[1],first.i,first.j),cap):1.2
    this.load(opening?Math.max(2,budget):budget,false,opening)
  }
  // Start steps for up to budget ms. A frame keeps it small to leave room
  // for the last indivisible step, eviction and buffer uploads.
  load(budget=1.2,arrival=false,starting:boolean|'warm'=false,arrivalLimit=urgent){
    const drain=budget===Infinity
    const start=performance.now(),stop=start+budget
    // Charge disposal to this same slice. Teleports and full drains cannot
    // depend on a later animation frame to reclaim the previous district.
    this.retired.flush(drain||arrival?Infinity:start+.45)
    if(!this.queue.length){
      if(!this.resting)this.batch(stop-performance.now())
      const rest=stop-performance.now()
      if(rest>.3&&!drain&&!this.overlookStreet&&!this.filling&&!this.airborne&&this.mapped)this.map!.warm(...this.here,rest)
      return
    }
    // Arrival collision queries and synchronous survey scripts must finish
    // before yielding. Gameplay can keep the previous page until commit.
    // An arrival still uses any tile the worker has already finished.
    // The next regular frame replans whatever the arrival leaves behind.
    const waiting=this.pending?this.queue.slice(1):this.queue
    if(!arrival)this.plan(drain?[]:waiting.concat(this.ahead))
    let changed=false
    while(this.queue.length){
      let request=this.queue[0]
      if(!this.pending){
        if(!this.packs.ready(request)){
          this.packs.request(request)
          const next=this.queue.findIndex(tile=>this.packs.ready(tile))
          if(next<0)break
          request=this.queue[next]
          if((arrival||starting===true)&&request.priority>arrivalLimit)break
          // Keep the in-progress generator first until commit or replan.
          this.queue.splice(next,1)
          this.queue.unshift(request)
        }
        if((arrival||starting===true)&&request.priority>arrivalLimit)break
        const data=arrival?this.groundQueue.claim(request):drain?undefined:this.groundQueue.take(request,!!starting)
        if(data===null)break
        this.pending={request,data,steps:this.assemble(request,data)}
      }
      const step=this.pending.steps.next()
      if(step.done){
        this.commit(request,step.value,!arrival&&!drain&&!starting)
        this.pending=undefined
        changed=true
        // Let Three submit the new foreground buffers before adding another
        // heavy page. Smaller skyline pages can share the remaining budget.
        if(!drain&&!arrival&&request.architecture===0)break
      }
      if(!arrival&&!drain&&performance.now()>=stop)break
    }
    if(changed){this.refreshLights();if(!this.overlookStreet)this.fill()}
    // A synchronous drain leaves the steady state, distant batches included.
    if(drain&&!this.queue.length)this.batch(Infinity)
  }
  private batch(budget:number){
    const start=performance.now()
    this.skyline?.flush(budget)
    const rest=budget-(performance.now()-start)
    // Only the shared material may enter a persistent instance pool.
    if(budget===Infinity)this.crownArrivals.update(1)
    if(rest>0&&!this.crownArrivals.pending){
      this.nearFurniture.flush(rest)
      const left=budget-(performance.now()-start)
      if(left>0)this.furniture.flush(left)
    }
  }
  dispose(){
    this.map?.dispose()
    this.groundQueue.dispose()
    this.retired.flush(Infinity)
    for(const page of this.pages.values())release(page)
    this.pages.clear()
    this.crownArrivals.update(1)
  }
  prime(x:number,z:number,yaw:number,quality:number){
    this.update(x,z,yaw,quality)
    this.plan(this.queue.filter(r=>r.priority<=urgent))
  }
  // The opening car may snap to a different lane and heading. Prepare
  // the actual driving queue before the chase and overhead GPU draws.
  // Leave any unfinished generator in place for the first live frame.
  async warmStart(p:{x:number;z:number;yaw:number;drive?:boolean},quality:number){
    this.update(p.x,p.z,p.yaw,quality,p.yaw,0,1,false,p.drive)
    const deadline=performance.now()+3000
    while(this.queue.length&&performance.now()<deadline){
      // Use the startup worker deadline without limiting warmup to urgent pages.
      this.load(8,false,'warm')
      await this.groundQueue.settle(this.pending?0:8)
    }
  }
  // While driving, use the gameplay queue so the worker owns terrain and
  // buildings. Recheck the pose after each yield, including shader warmup.
  // Cap total wait so continuous driving or a failed district pack cannot
  // livelock handoff progress.
  async follow(p:{x:number;z:number;yaw:number;drive?:boolean},quality:number){
    const deadline=performance.now()+4000
    while(performance.now()<deadline){
      this.update(p.x,p.z,p.yaw,quality,p.yaw,0,1,false,p.drive)
      if(!this.queue.length||this.queue[0].priority>urgent)return
      const waiting=this.packs.request(this.queue[0])
      if(waiting){
        const remaining=deadline-performance.now()
        if(remaining<=0)return
        let timer:ReturnType<typeof setTimeout>|undefined
        try{
          const ok=await Promise.race([
            waiting.then(()=>true,()=>false),
            new Promise<false>(resolve=>{timer=setTimeout(()=>resolve(false),remaining)})
          ])
          if(!ok)return
        }finally{clearTimeout(timer)}
        continue
      }
      this.load(3,false,true)
      await this.groundQueue.settle(this.pending?0:8)
    }
  }
  // Build the urgent part of an arrival before the first frame, sharing it
  // with the worker. The worker takes tiles from the front of the queue in
  // priority order. The main thread builds tiles from the back, unposted ones
  // first, and yields between them so finished worker pages can be committed.
  // It never waits for the worker, so the worst case is the synchronous arrival.
  async prepare(x:number,z:number,yaw:number,quality:number,opening?:{limit:number;lens?:number}){
    // The opening district gates the first input. Use the same foreground
    // scheduler as map indexing until the street can accept controls.
    const {limit=urgent,lens}=opening??{}
    this.update(x,z,yaw,quality)
    // A narrow linked lens sees distant blocks before the first turn. Pull
    // the visible corridor forward without building the whole skyline.
    const needed=(r:Request)=>r.priority<=limit||lens!==undefined&&inView((r.i+.5)*size-x,(r.j+.5)*size-z,yaw,lens)
    for(;;){
      const list=this.queue.filter(needed)
      if(!list.length)break
      const waiting=list.map(tile=>this.packs.request(tile)).filter(Boolean)
      if(waiting.length){await Promise.all(waiting);continue}
      this.plan(list)
      let request:Request|undefined,data:GroundData|undefined
      for(const r of list)if((data=this.groundQueue.claim(r))){request=r;break}
      request??=list.filter(r=>!this.groundQueue.posted(r)).at(-1)??list.at(-1)!
      this.commit(request,await inSlices(this.assemble(request,data),!!opening))
      await this.groundQueue.settle(0)
    }
    this.refreshLights()
    // Let the worker continue while the remaining landmarks are built.
    if(!opening)this.plan(this.queue.concat(this.ahead))
  }
  obstacle=(x:number,z:number,r:number,climb?:Climb)=>overlapsBlock(this.pages,x,z,r,climb)
  // Whether the streets around a point are drawn in full.
  paged(x:number,z:number,r:number){
    for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
      for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++)if(!this.pages.has(key(i,j)))return false
    return true
  }
  private collisionReady(x:number,z:number,margin:number,requirePages=false){
    for(let i=Math.floor((x-margin)/size);i<=Math.floor((x+margin)/size);i++){
      for(let j=Math.floor((z-margin)/size);j<=Math.floor((z+margin)/size);j++){
        if(!this.packs.ready({i,j})||requirePages&&!this.pages.has(key(i,j)))return false
      }
    }
    return true
  }
  // Match the margin used by street collision owners across page seams.
  // A failed download must not let the player enter approximate collision.
  playerObstacle=(x:number,z:number,r:number,climb?:Climb)=>!this.collisionReady(x,z,r+2.8)||this.obstacle(x,z,r,climb)
}
