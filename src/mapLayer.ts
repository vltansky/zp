import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {DistrictPacks} from './districtPacks.ts'
import type {World} from './geography.ts'
import {key,size} from './grid.ts'
import type {GroundQueue} from './groundQueue.ts'
import {span} from './mapBlock.ts'
import type {MapBlockData} from './mapBlockBuild.ts'
import {hideCells,mapBuildingMesh} from './mapBuildings.ts'
import {finish,inSlices} from './startupWork.ts'
import {MapGroundMesh,mapRelief,uploadMask} from './mapGround.ts'
import {MapTrees} from './mapTrees.ts'

const side=span*size
// About 1.1 MB of buffers each. A 900 metre view holds 45 to 70 blocks, so the
// rest remembers where the camera has just been. A wider picture may exceed
// this: blocks on screen are never dropped, or they would push each other out
// and be rebuilt for ever.
const capacity=device.mobile?64:110
const kept=device.mobile?9:24
// While the visitor plays, the blocks this close to them are built ahead, so
// the map opens on a finished picture. The circle must fit in `kept`.
const warmReach=device.mobile?300:520
// A new mask is one texture upload, so play gets them one at a time.
const warmEvery=250
// New blocks upload their buffers on their first draw. The opening flight
// would otherwise send every warm block to the GPU in one frame.
const revealed=device.mobile?2:4
// Lane marks and kerbs need three mask pixels per metre when seen from below
// this height, but only in the middle of the picture.
const fineMaskBelow=360,fineMasks=device.mobile?6:12
// Above this height the 8 metre grid and the large quads look the same.
const coarseAbove=420

type Relief=ReturnType<typeof mapRelief> extends Generator<void,infer R>?R:never
type Slot={k:number;bi:number;bj:number;ground:MapGroundMesh;buildings?:T.Mesh;lod:1|2;seen:number;drawn:boolean}
type Wanted={k:number;bi:number;bj:number;lod:1|2;maskOnly:boolean;priority:number}
type Arrival={wanted:Wanted;data:MapBlockData}

const frustum=new T.Frustum(),projection=new T.Matrix4(),box=new T.Box3()

// The city as the overhead camera sees it: one ground draw and one building
// draw per 256 metre block, built whole in the worker. Street pages carry
// facades, kerbs and furniture that no pixel can show from here.
// In flight the blocks form a disc around the machine, whatever the view, so a
// turn never waits for them. The plain city of aerialCity.ts continues it.
const flightReach=device.mobile?850:1250
// Bars, vents and frames past this distance are smaller than a pixel.
const plainPast=520
// Milliseconds between two looks at which trees belong in the picture.
const relist=150
// Lane marks under the machine need the finer mask.
const laneMarks=device.mobile?0:400
// Trunks and benches, in 128 metre cells around the machine: about 350 metres.
const closeCells=device.mobile?12:24

export class MapLayer{
  readonly group=new T.Group()
  // Every block of the last picture was on screen.
  complete=false
  private built=0
  private trees:MapTrees
  private world:World
  private queue:GroundQueue
  private packs:DistrictPacks
  private gl:T.WebGLRenderer
  private compile:(mesh:T.Object3D)=>Promise<void>
  private slots=new Map<number,Slot>()
  private spare:MapGroundMesh[]=[]
  private wanted:Wanted[]=[]
  private arrived:Arrival[]=[]
  private failed=new Set<number>()
  private relief?:Relief
  private dead=false
  // True once everything around the visitor is prepared.
  rested=false
  private tick=0
  private open=false
  private flying=false
  private listed=0
  private orchard:ReadonlySet<number>=new Set()
  private unseen=0
  private warmed=0
  private compiled=false
  private last=new T.Matrix4()
  constructor(world:World,scene:T.Scene,queue:GroundQueue,packs:DistrictPacks,gl:T.WebGLRenderer,compile:(mesh:T.Object3D)=>Promise<void>){
    this.world=world;this.queue=queue;this.packs=packs;this.gl=gl;this.compile=compile
    this.group.name='map-layer'
    this.group.visible=false
    this.group.matrixAutoUpdate=false
    this.trees=new MapTrees(world,this.group)
    scene.add(this.group)
  }
  // Grows whenever a caster appears or disappears. Trees planted while the
  // layer is hidden cast nothing yet: counting them redrew every street shadow.
  get revision(){return this.built+this.trees.revision-this.unseen}
  private show(on:boolean){
    if(on&&!this.group.visible)this.built++
    this.group.visible=on
  }
  get pending(){return this.wanted.length+this.arrived.length}
  get blocks(){return this.slots.size}

  // Draw every cell that has no street page of its own on screen.
  frame(camera:T.PerspectiveCamera,focus:T.Vector3,covered:(k:number)=>boolean){
    this.open=true;this.flying=false;this.show(true)
    this.tick++
    const height=camera.position.y-focus.y
    this.choose(camera,focus,height)
    this.upload(device.mobile?1:3)
    this.request()
    this.reveal()
    const relief=this.lowland()
    relief.mesh.visible=true
    const coarse=height>coarseAbove
    for(const slot of this.slots.values()){
      slot.ground.coarse(coarse)
      const {buildings}=slot
      if(buildings)buildings.geometry.setDrawRange(0,coarse?buildings.userData.major:Infinity)
      this.hide(slot,covered)
      if(slot.drawn)for(let n=0;n<span*span;n++)relief.cover(slot.bi*span+n%span,slot.bj*span+Math.floor(n/span))
    }
    for(const k of this.streets){
      const i=Math.round(k/65536)
      relief.cover(i,k-i*65536)
    }
    relief.commit()
    // A resting picture can spend the frame on the trees it still lacks.
    const still=this.last.equals(camera.matrixWorld)
    this.last.copy(camera.matrixWorld)
    this.plant(focus,covered,coarse,device.mobile?still?5:2:still?8:3)
  }
  // The same picture around a flying viewer. `heading` only orders the work.
  fly(x:number,z:number,heading:number,covered:(k:number)=>boolean){
    this.open=this.flying=true;this.show(true)
    this.tick++
    if(this.relief)this.relief.mesh.visible=false
    const list:Wanted[]=[],east=Math.sin(heading),north=Math.cos(heading),reach=Math.ceil(flightReach/side)
    const ci=Math.floor(x/side),cj=Math.floor(z/side)
    for(let bi=ci-reach;bi<=ci+reach;bi++)for(let bj=cj-reach;bj<=cj+reach;bj++){
      const dx=(bi+.5)*side-x,dz=(bj+.5)*side-z,d=Math.hypot(dx,dz),k=key(bi,bj),slot=this.slots.get(k)
      // A block on screen stays a little longer, so circling does not flicker.
      if(d>flightReach+(slot?side*.6:0))continue
      if(slot){
        slot.seen=this.tick
        slot.buildings?.geometry.setDrawRange(0,d>plainPast?slot.buildings.userData.major:Infinity)
        if(slot.lod===2&&d<laneMarks&&!this.arrived.some(a=>a.wanted.k===k))
          list.push({k,bi,bj,lod:1,maskOnly:true,priority:flightReach+d})
      }else if(!this.failed.has(k)&&!this.arrived.some(a=>a.wanted.k===k))
        list.push({k,bi,bj,lod:2,maskOnly:false,priority:d*(1-.4*(dx*east-dz*north)/(d||1))})
    }
    this.wanted=list.sort((a,b)=>a.priority-b.priority)
    this.upload(1)
    this.request()
    this.reveal()
    for(const slot of this.slots.values()){
      const on=slot.drawn&&slot.seen===this.tick
      slot.ground.coarse(Math.hypot((slot.bi+.5)*side-x,(slot.bj+.5)*side-z)>plainPast)
      slot.ground.mesh.visible=on
      if(slot.buildings)slot.buildings.visible=on
      if(on)this.hide(slot,covered)
    }
    // The trees refill twice a second at most, so their list can be this old.
    const now=performance.now()
    if(now-this.listed>relist){this.listed=now;this.orchard=new Set(this.cells(x,z,covered))}
    this.trees.frame(this.orchard,false,device.mobile?1:1.5,closeCells)
  }
  // Cells this layer has on screen, for the plain city below them.
  *drawnCells(){
    for(const {bi,bj,drawn,seen} of this.slots.values())if(drawn&&seen===this.tick)
      for(let n=0;n<span*span;n++)yield key(bi*span+n%span,bj*span+Math.floor(n/span))
  }
  // Keys of the street pages on screen, so the relief stays out from under them.
  streets:Iterable<number>=[]
  // After landing, stand in only for the street pages still on their way.
  fill(missing:ReadonlySet<number>){
    this.open=this.flying=false
    this.wanted=[]
    if(this.relief)this.relief.mesh.visible=false
    this.show(missing.size>0)
    if(!missing.size){this.trim(kept);return}
    for(const slot of this.slots.values())this.hide(slot,k=>!missing.has(k))
    this.trees.frame(missing,false,0)
  }
  // Spend idle street frames on the blocks around the visitor. Nothing here
  // is drawn, and the street's own tiles keep the worker first.
  warm(x:number,z:number,budget:number){
    const stop=performance.now()+budget,near:Wanted[]=[],reach=Math.ceil(warmReach/side)
    this.tick++
    const ci=Math.floor(x/side),cj=Math.floor(z/side)
    for(let bi=ci-reach;bi<=ci+reach;bi++)for(let bj=cj-reach;bj<=cj+reach;bj++){
      const k=key(bi,bj),slot=this.slots.get(k),priority=Math.hypot((bi+.5)*side-x,(bj+.5)*side-z)
      if(priority>warmReach)continue
      if(slot)slot.seen=this.tick
      else if(!this.failed.has(k)&&!this.arrived.some(a=>a.wanted.k===k))near.push({k,bi,bj,lod:2,maskOnly:false,priority})
    }
    if(this.arrived.length){
      this.rested=false
      if(stop-this.warmed<warmEvery)return
      this.warmed=stop
      this.upload(1)
      this.trim(kept)
      return
    }
    this.wanted=near.sort((a,b)=>a.priority-b.priority)
    this.request()
    const cells=this.cells(x,z,()=>false)
    this.rested=this.trees.prepare(cells,stop)&&!near.length
    if(!this.rested||this.compiled)return
    this.compiled=true
    const planted=this.trees.revision
    this.trees.frame(new Set(cells),false,0)
    if(!this.group.visible)this.unseen+=this.trees.revision-planted
    void this.precompile()
  }
  // One program at a time, so that no frame of play waits for the driver.
  private async precompile(){
    const seen=new Set<T.Material>(),meshes:T.Mesh[]=[]
    // The map may open, or the city close, while the relief is being sampled.
    const relief=this.relief??await inSlices(mapRelief(this.world))
    if(this.dead)return
    if(!this.relief)this.group.add((this.relief=relief).mesh)
    this.group.traverse(o=>{
      if(!(o instanceof T.Mesh)||seen.has(o.material))return
      seen.add(o.material);meshes.push(o)
    })
    for(const mesh of meshes)await this.compile(mesh).catch(()=>{})
  }
  dispose(){
    this.dead=true
    this.trim(0)
    this.trees.dispose()
    for(const ground of this.spare)ground.dispose()
    this.relief?.mesh.geometry.dispose()
    this.group.removeFromParent()
  }

  private lowland(){
    if(!this.relief)this.group.add((this.relief=finish(mapRelief(this.world))).mesh)
    return this.relief
  }
  private reveal(){
    let left=revealed
    this.complete=!this.wanted.some(w=>!w.maskOnly&&w.priority<1e4)
    for(const slot of this.slots.values()){
      if(slot.drawn||slot.seen!==this.tick)continue
      this.complete=false
      slot.drawn=slot.ground.mesh.visible=true
      if(slot.buildings){slot.buildings.visible=true;this.built++}
      if(!--left)return
    }
  }
  private cells(x:number,z:number,covered:(k:number)=>boolean){
    const cells:[k:number,distance:number][]=[]
    for(const {bi,bj,seen} of this.slots.values()){
      if(seen!==this.tick)continue
      for(let n=0;n<span*span;n++){
        const i=bi*span+n%span,j=bj*span+Math.floor(n/span),k=key(i,j)
        if(!covered(k)&&this.packs.ready({i,j},2))cells.push([k,Math.hypot((i+.5)*size-x,(j+.5)*size-z)])
      }
    }
    return cells.sort((a,b)=>a[1]-b[1]).map(([k])=>k)
  }
  private plant({x,z}:T.Vector3,covered:(k:number)=>boolean,coarse:boolean,budget:number){
    this.trees.frame(new Set(this.cells(x,z,covered)),coarse,budget)
  }
  private hide({bi,bj,ground,buildings}:Slot,covered:(k:number)=>boolean){
    let bits=0
    for(let n=0;n<span*span;n++)if(covered(key(bi*span+n%span,bj*span+Math.floor(n/span))))bits|=1<<n
    ground.hide(bits)
    if(buildings)hideCells(buildings,bits)
  }
  private choose(camera:T.PerspectiveCamera,focus:T.Vector3,height:number){
    const {x,z}=camera.position,reach=camera.far*Math.max(1,camera.aspect)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const list:Wanted[]=[],near:Wanted[]=[]
    let used=this.arrived.length
    for(let bi=Math.floor((x-reach)/side);bi<=Math.floor((x+reach)/side);bi++)
      for(let bj=Math.floor((z-reach)/side);bj<=Math.floor((z+reach)/side);bj++){
        const k=key(bi,bj),px=bi*side,pz=bj*side
        const ground=this.world.height(px+side/2,pz+side/2)
        // The ring around the picture is built last, for the next pan or zoom.
        const border=side*.75
        box.min.set(px-border,ground-60,pz-border);box.max.set(px+side+border,ground+175,pz+side+border)
        if(!frustum.intersectsBox(box))continue
        box.min.x=px;box.min.z=pz;box.max.x=px+side;box.max.z=pz+side
        const inFrame=frustum.intersectsBox(box)
        const slot=this.slots.get(k)
        const distance=Math.hypot(px+side/2-focus.x,pz+side/2-focus.z)
        if(slot){slot.seen=this.tick;used++}else if(inFrame)used++
        const wanted:Wanted={k,bi,bj,lod:2,maskOnly:false,priority:distance+(inFrame?0:1e4)}
        if(!slot)list.push(wanted)
        else if(slot.lod===2&&inFrame)near.push({...wanted,lod:1,maskOnly:true,priority:distance+5e3})
      }
    if(height<fineMaskBelow){
      near.sort((a,b)=>a.priority-b.priority)
      list.push(...near.slice(0,fineMasks).filter(w=>w.priority<5e3+side*1.6))
    }
    // The ring only takes the room that the picture leaves.
    this.wanted=list.filter(w=>!this.failed.has(w.k)&&!this.arrived.some(a=>a.wanted.k===w.k))
      .sort((a,b)=>a.priority-b.priority)
      .filter(w=>w.priority<1e4||used++<capacity)
  }
  private request(){
    if(!this.queue.mapIdle||this.arrived.length>5)return
    let asked=0
    for(const wanted of this.wanted){
      const tile={i:wanted.bi*span,j:wanted.bj*span}
      if(!this.packs.ready(tile,1)){
        if(asked++<2)this.packs.request(tile,1)
        continue
      }
      this.wanted.splice(this.wanted.indexOf(wanted),1)
      this.queue.mapBlock({block:[wanted.bi,wanted.bj],lod:wanted.lod,maskOnly:wanted.maskOnly},data=>{
        if(!data){this.failed.add(wanted.k);return}
        this.arrived.push({wanted,data})
        // Ask again at once. Waiting for the next frame would leave the
        // worker idle for half of its time.
        this.wanted=this.wanted.filter(w=>w.k!==wanted.k)
        if(this.open)this.request()
      },this.flying)
      return
    }
  }
  private upload(limit:number){
    while(limit-->0){
      const next=this.arrived.shift()
      if(!next)return
      const {wanted:{k,bi,bj,lod,maskOnly},data}=next
      let slot=this.slots.get(k)
      if(maskOnly&&!slot){data.mask.close();continue}
      if(!slot){
        if(this.slots.size>=capacity)this.trim(capacity-1,this.tick)
        const ground=this.spare.pop()??new MapGroundMesh()
        ground.place(bi,bj,data.ground!)
        this.group.add(ground.mesh)
        slot={k,bi,bj,ground,lod,seen:this.tick,drawn:false}
        ground.mesh.visible=false
        if(data.buildings){
          const mesh=slot.buildings=mapBuildingMesh(bi,bj,data.ground!.low,data.buildings)
          mesh.userData.major=data.buildings.major
          mesh.visible=false
          this.group.add(mesh)
        }
        this.slots.set(k,slot)
        this.trees.plan(bi,bj,data.streets)
      }
      slot.lod=lod
      slot.ground.mask(uploadMask(this.gl,data.mask))
    }
  }
  // Drops the blocks unused for longest, and none of those seen at `spared`.
  private trim(limit:number,spared?:number){
    if(this.slots.size<=limit)return
    const old=[...this.slots.values()].filter(slot=>slot.seen!==spared).sort((a,b)=>a.seen-b.seen)
    for(const slot of old.slice(0,this.slots.size-limit)){
      this.slots.delete(slot.k)
      slot.ground.mesh.removeFromParent()
      slot.ground.clear()
      this.spare.push(slot.ground)
      if(slot.buildings){
        slot.buildings.removeFromParent()
        slot.buildings.geometry.dispose()
        this.built++
      }
    }
  }
}
