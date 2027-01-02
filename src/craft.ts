import {raining} from './wetness.ts'
import * as T from 'three'
import type {Player} from './motion.ts'
import type {Boats} from './boats.ts'
import {swell,type Swell} from './boats.ts'
import {Motorboat} from './boating.ts'
import {ceiling,Helicopter,hull,type Landing} from './flight.ts'
import {findSpots,type Spot,type Spots} from './craftSpots.ts'
import {finish} from './startupWork.ts'
import {boatShape,helmSeat,outboard,outboardPivot} from './boatModel.ts'
import {boatWakes} from './boatWake.ts'
import {Parts,rider} from './craftParts.ts'
import {craftFinish,craftGlass} from './craftFinish.ts'
import {helicopterModel} from './helicopterModel.ts'
import {clamp,inside,onDeck,type Deck} from './geography.ts'
import {leads} from './arrivalSpot.ts'
import {Stork,warmth} from './storkFlight.ts'
import {storkModel,type StorkPose} from './storkModel.ts'
import {besidePlayer,walk,type Caller,type Someone} from './craftCall.ts'
import {passengers} from './craftPassengers.ts'
import type {Hull} from './sharedRide.ts'

const airNear=1,birdNear=.7
type Parked='boat'|'heli'
export type CraftKind=Parked|'stork'
// The part of Player a craft moves. The body stays with the craft so that
// streaming, the map, sound and the HUD keep reading one position.
type Rider=Pick<Player,'world'|'x'|'y'|'z'|'yaw'|'pitch'|'view'|'speed'|'side'|'vertical'|'drive'|'free'>&
  Partial<Pick<Player,'trip'|'seat'|'passage'|'inClub'|'roof'|'belowStreet'|'swim'|'enterWater'>>
export type CraftInput={f:number;s:number;up:number}
export type CraftSky={hour:number;weather:string;light:number}
// `at` is the surface a helicopter was left on, once it has moved.
// `vip` is the livery of whoever flew it last.
type Vessel={spot:Spot;x:number;z:number;yaw:number;at?:Landing;vip?:boolean}
// A disc of a helicopter standing where cars, trams and people pass.
export type Stand={x:number;z:number;r:number}
export const standing=(list:readonly Stand[],x:number,z:number,r:number)=>list.some(s=>(s.x-x)**2+(s.z-z)**2<(s.r+r)**2)
const nothing:readonly Stand[]=[]
type Refusal='speed'|'air'|'shore'
export type Offer={kind:Parked;index:number}
// A boat, helicopter or stork another player steers, already smoothed.
export type PeerCraft={kind:CraftKind;index:number;x:number;y:number;z:number;yaw:number;pitch:number;roll:number;
  power:number;speed:number;turn:number;landed:boolean;places:readonly number[]
  // Steered by a player whose pass the relay has checked.
  vip?:boolean
  // The connection is gone and this is only its last picture: solid to nobody.
  held?:boolean}

const boardReach={boat:3.1,heli:4.6}
// A craft left behind returns to its berth once nobody can see it.
const forgotten=700
// A helicopter this close to another player is theirs to take back.
const guarded=30
const shownBoats=420,shownHeli=1500
// Vessels of other players drawn at once, of each kind.
const shownPeers=6
const nobody:readonly number[]=[]
const boatPaints=[0x3f7fa8,0xe9ebe6,0x5d8f6b,0xb84a3b]

export function createCraft(w:Player['world'],{fleet,mobile=false,spots=finish(findSpots(w))}:{
  fleet?:Boats;mobile?:boolean;spots?:Spots
}={}){
  const {water,air}=spots
  const vessels=(list:Spot[]):Vessel[]=>list.map(spot=>({spot,x:spot.x,z:spot.z,yaw:spot.yaw}))
  const boats=vessels(spots.boats),helis=vessels(spots.helis)
  const home=(v:Vessel)=>{v.x=v.spot.x;v.z=v.spot.z;v.yaw=v.spot.yaw;v.at=undefined;v.vip=false}
  // Other players' vessels. Their berths stand empty meanwhile.
  let peers:readonly PeerCraft[]=[],places:readonly number[]=[]
  const taken=(kind:Parked,index:number)=>active?.kind===kind&&active.index===index||peers.some(c=>c.kind===kind&&c.index===index)
  // A passenger rides in a vessel somebody else steers.
  let led=false,vip=false
  let following=false,active:{kind:CraftKind;index:number}|undefined,anchor:{x:number;y:number;z:number;yaw:number}|undefined
  const boat=new Motorboat(water,(x,z,r)=>!!fleet?.obstacle(x,z,r)||
    boats.some((b,i)=>!taken('boat',i)&&hullGap(b,x,z,1.5,.85)<r))
  const heli=new Helicopter(air)
  const list=(kind:Parked)=>kind==='boat'?boats:helis
  const own=()=>active!.kind==='boat'?boat:active!.kind==='heli'?heli:stork

  // Capsule along the keel or the cabin.
  function hullGap(v:{x:number;z:number;yaw:number},x:number,z:number,half:number,wide:number){
    const dx=x-v.x,dz=z-v.z,u=Math.sin(v.yaw),n=-Math.cos(v.yaw),k=clamp(dx*u+dz*n,-half,half)
    return Math.max(0,Math.hypot(dx-u*k,dz-n*k)-wide)
  }
  const onFoot=(p:Rider)=>!p.drive&&!p.trip&&!p.seat&&!p.passage&&!p.inClub&&Math.abs(p.vertical)<.1
  // The closest boat or helicopter within reach of a player on foot.
  function nearby(p:Rider):Offer|undefined{
    if(active||!onFoot(p))return
    let best:Offer|undefined,range=Infinity
    for(const kind of ['boat','heli'] as const)for(const [index,v] of list(kind).entries()){
      if(taken(kind,index))continue
      const d=hullGap(v,p.x,p.z,1.5,.9)
      if(d>boardReach[kind]-.9||d>=range)continue
      const level=kind==='boat'?water.level(v.x,v.z)??w.height(v.x,v.z):v.at?.y??w.height(v.x,v.z)
      if(Math.abs(p.y-level)>1.9)continue
      best={kind,index};range=d
    }
    return best
  }
  function settle(p:Rider){
    const c=own()
    p.x=c.x;p.z=c.z;p.y=c.y;p.yaw=c.yaw;p.speed=c.speed;p.side=0;p.vertical=0
  }
  function board(offer:Offer|undefined,p:Rider){
    if(!offer||active||!onFoot(p))return false
    const v=list(offer.kind)[offer.index]
    anchor={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
    active=offer;following=led=false
    if(offer.kind==='heli'&&offer.index===called)called=undefined
    if(offer.kind==='boat')boat.place(v.x,v.z,v.yaw)
    else{heli.place(v.x,v.z,v.yaw,v.at);heli.running=true}
    p.roof=p.swim=undefined
    p.view=0;p.pitch=-.06
    settle(p)
    return true
  }
  // Into the passenger seat of a vessel another player steers.
  function join(offer:Offer,to:PeerCraft,p:Rider){
    if(active||!onFoot(p)||!list(offer.kind)[offer.index])return false
    anchor={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
    active={kind:offer.kind,index:offer.index};following=false;led=true
    if(offer.kind==='boat')boat.place(to.x,to.z,to.yaw)
    else{
      heli.place(to.x,to.z,to.yaw,{y:to.y,pitch:to.pitch,roll:to.roll})
      heli.rotor=to.power
      helis[offer.index].vip=to.vip
    }
    p.roof=p.swim=undefined
    p.view=0;p.pitch=-.06
    settle(p)
    return true
  }
  function carry(p:Rider,dt:number,to:Omit<PeerCraft,'kind'|'index'|'places'>,climb:number){
    if(!led)return
    const c=active!.kind==='boat'?boat:heli
    c.x=to.x;c.z=to.z;c.yaw=to.yaw;c.speed=to.speed;c.side=0;c.turn=to.turn
    if(c===boat){
      boat.y=water.level(to.x,to.z)??to.y
      boat.throttle=to.power;boat.moored=false
      boat.rudder+=(clamp(to.turn*1.2,-1,1)-boat.rudder)*(1-Math.exp(-dt*5))
    }else{
      const ease=1-Math.exp(-dt*8)
      heli.y=to.y;heli.climb=climb;heli.pitch+=(to.pitch-heli.pitch)*ease;heli.roll+=(to.roll-heli.roll)*ease
      heli.rotor+=(to.power-heli.rotor)*(1-Math.exp(-dt*3))
      heli.height=Math.max(0,to.y-w.height(to.x,to.z))
      // The surface under the wheels decides where a passenger may step out.
      if(to.landed&&!heli.landed||to.landed&&!landing){
        landing=true;heli.spot=air.landing(to.x,to.z,to.yaw,to.y)??{y:to.y,pitch:to.pitch,roll:to.roll}
      }else if(!to.landed){landing=false;heli.spot=undefined}
      heli.landed=to.landed
    }
    settle(p)
  }
  let landing=false
  // The one who steered has gone: this player holds the controls now.
  function take(){
    if(!led)return
    led=landing=false
    if(active!.kind==='heli'){heli.running=true;if(!heli.landed)heli.rotor=1}
  }
  // Out of the seat at once, wherever the vessel is.
  function drop(){
    if(led)active=anchor=undefined
    led=landing=false
  }
  // A helicopter moved here and not yet announced to the other players.
  let called:number|undefined
  // Brings the closest helicopter nobody uses to free ground beside a player.
  function call(p:Caller,others:readonly Someone[]=[]):{away:number;x:number;z:number;here?:boolean}|'taken'|'nowhere'{
    let index=-1,range=Infinity
    for(const [i,v] of helis.entries()){
      const d=Math.hypot(v.x-p.x,v.z-p.z)
      if(d>=range||taken('heli',i)||others.some(o=>Math.hypot(o.x-v.x,o.z-v.z)<guarded))continue
      index=i;range=d
    }
    if(index<0)return 'taken'
    const v=helis[index]
    if(range<22&&walk(w,p,v.x,v.z,range))return {x:v.x,z:v.z,away:range,here:true}
    const to=besidePlayer(air,p,others)
    if(!to)return 'nowhere'
    if(heli.x===v.x&&heli.z===v.z)heli.rotor=0
    v.x=to.x;v.z=to.z;v.yaw=to.yaw;v.at=to.at
    called=index
    return to
  }
  // Where another player left a vessel is where everyone finds it.
  function park(h:{kind:Parked;index:number;x:number;y:number;z:number;yaw:number;vip?:boolean}){
    const v=list(h.kind)[h.index]
    if(!v||taken(h.kind,h.index))return
    const at=h.kind==='heli'?air.landing(h.x,h.z,h.yaw,h.y):undefined
    if(h.kind==='heli'&&!at)return
    v.x=h.x;v.z=h.z;v.yaw=h.yaw;v.at=at;v.vip=h.vip
  }
  // The player becomes a stork wherever there is sky above, even in mid-jump.
  function takeWing(p:Rider){
    if(active||p.drive||p.trip||p.seat||p.passage||p.inClub||p.belowStreet)return false
    anchor={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
    active={kind:'stork',index:0};following=led=false
    stork.place(p.x,p.y,p.z,p.yaw)
    p.roof=p.swim=undefined;p.view=0;p.pitch=-.06
    settle(p)
    return true
  }
  // A free, dry place to step out onto. The deck may stand above the gunwale.
  function footing(p:Rider,c:{x:number;z:number;y:number;yaw:number},near:number,far:number,drop:number){
    for(let r=near;r<=far;r+=.35)for(let k=0;k<20;k++){
      // Sides first, bow and stern last.
      const a=c.yaw+(k%2?-1:1)*(Math.PI/2+(k>>2)*.31*(k&2?1:-1))
      const x=c.x+Math.sin(a)*r,z=c.z-Math.cos(a)*r
      if(w.wet(x,z)&&!w.pierStep(x,z)||!p.free(x,z,false))continue
      const y=w.ground(x,z)
      if(y-c.y<drop&&c.y-y<drop)return {x,z,y}
    }
  }
  // Open water beside the hull, for stepping off far from any bank.
  function overboard(p:Rider){
    for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0]){
      const r=a%Math.PI?1.75:3.2,x=boat.x+Math.sin(boat.yaw+a)*r,z=boat.z-Math.cos(boat.yaw+a)*r
      if(w.wet(x,z,boat.y)&&p.free(x,z,false,p.yaw,true)&&!fleet?.obstacle(x,z,.4))return {x,z,y:boat.y,swim:true}
    }
  }
  function exit(p:Rider):{x:number;z:number;y:number;swim?:boolean}|Refusal{
    if(active?.kind==='boat'){
      if(Math.hypot(boat.speed,boat.side)>1.6)return 'speed'
      return footing(p,boat,1.2,4.6,1.9)??(p.enterWater&&overboard(p))??'shore'
    }
    if(!heli.landed)return 'air'
    const roof=heli.spot?.roof
    if(!roof)return footing(p,heli,2.7,6,1.2)??'air'
    // On a roof any side will do that keeps clear of the edge.
    for(let r=2.7;r<=6;r+=.35)for(let k=0;k<20;k++){
      const a=heli.yaw+k*Math.PI/10,x=heli.x+Math.sin(a)*r,z=heli.z-Math.cos(a)*r
      if(onDeck(roof.b,x,z,.6)&&hullGap(heli,x,z,1.6,.95)>.4)return {x,z,y:roof.y}
    }
    return 'air'
  }
  // Where a person fits after a landing: right here, on the flat roof next to
  // the bird's feet, or down on open ground beside the house, post or tree.
  function below(p:Rider):{x:number;z:number;y:number;roof?:Deck}{
    const {x,y,z,spot}=stork
    if(spot?.roof)return {x,y,z,roof:spot.roof}
    const [l,t,r,b]=w.city.bounds
    let found:{x:number;z:number;y:number}|undefined
    for(let i=0;i<9000;i++){
      const d=.3*Math.sqrt(i),u=x+d*Math.sin(i*2.39996),v=z-d*Math.cos(i*2.39996)
      if(u<l+20||u>r-20||v<t+20||v>b-20)continue
      const host=w.near(u,v).walls.some(o=>inside(u,v,o.p))
      if(host){
        const deck=d<4?air.foothold(u,v,y+.5):undefined
        if(deck?.roof&&Math.abs(deck.y-y)<3)return {x:u,z:v,y:deck.y,roof:deck.roof}
        continue
      }
      const level=w.ground(u,v,y)
      if(w.wet(u,v,y)&&!w.pierStep(u,v))continue
      p.y=level
      if(!p.free(u,v,false))continue
      found??={x:u,z:v,y:level}
      // Not into a slit between two garages.
      if(leads((a,c)=>p.free(a,c,false),u,v))return {x:u,z:v,y:level}
    }
    return found??{x,z,y:w.ground(x,z,y)}
  }
  // Returns why leaving is refused, or undefined after stepping out.
  function leave(p:Rider):Refusal|undefined{
    if(!active)return
    if(active.kind==='stork'){
      if(!stork.landed){stork.descend();return 'air'}
      const {x,y,z}=stork
      active=anchor=undefined
      p.roof=undefined;p.x=x;p.y=y;p.z=z
      p.speed=p.side=p.vertical=p.view=0;p.pitch=0
      const to=below(p)
      p.roof=to.roof;p.x=to.x;p.y=to.y;p.z=to.z
      return
    }
    const to=exit(p)
    if(typeof to==='string')return to
    const c=active.kind==='boat'?boat:heli,v=list(active.kind)[active.index]
    v.x=c.x;v.z=c.z;v.yaw=c.yaw
    if(active.kind==='heli'){v.at=heli.spot;p.roof=heli.spot?.roof}
    boat.speed=boat.side=0;boat.moored=true;heli.running=false
    active=anchor=undefined
    led=landing=false
    p.x=to.x;p.z=to.z;p.y=to.y
    p.speed=p.side=p.vertical=p.view=0;p.pitch=0
    if(to.swim)p.enterWater?.(2)
    return
  }
  // A teleport or a return home drops the craft at once.
  function abandon(){
    if(!active)return
    if(led){drop();return}
    if(active.kind!=='stork')home(list(active.kind)[active.index])
    heli.running=false;heli.rotor=0
    active=anchor=undefined
  }
  function tick(p:Rider,dt:number,input:CraftInput,rain:boolean){
    if(!active){
      if(heli.rotor>0)heli.tick(dt,{f:0,s:0,up:0})
      return
    }
    if(active.kind==='boat')boat.tick(dt,input,rain)
    else if(active.kind==='stork')stork.tick(dt,input,rain)
    else heli.tick(dt,input,rain)
    settle(p)
  }
  // Parked craft are solid for walkers and cars.
  const solid=(x:number,z:number,r:number)=>
    boats.some((b,i)=>!taken('boat',i)&&hullGap(b,x,z,1.5,.85)<r)||
    helis.some((h,i)=>!taken('heli',i)&&hullGap(h,x,z,1.6,.95)<r)||
    peers.some(c=>!c.held&&c.kind==='heli'&&c.landed&&hullGap(c,x,z,1.6,.95)<r)
  const stork=new Stork(air,solid)

  // Helicopters standing or coming down on the ground away from their pads.
  function stands():readonly Stand[]{
    let list:Stand[]|undefined
    for(const [i,v] of helis.entries()){
      const own=active?.kind==='heli'&&active.index===i
      if(own?heli.spot?.roof||!heli.landed&&(heli.height>7||heli.climb>.2):taken('heli',i)||!v.at||v.at.roof)continue
      const c=own?heli:v
      for(const [d,r] of hull)(list??=[]).push({x:c.x+Math.sin(c.yaw)*d,z:c.z-Math.cos(c.yaw)*d,r})
    }
    for(const c of peers){
      if(c.held||c.kind!=='heli'||!c.landed||c.y-w.height(c.x,c.z)>2)continue
      for(const [d,r] of hull)(list??=[]).push({x:c.x+Math.sin(c.yaw)*d,z:c.z-Math.cos(c.yaw)*d,r})
    }
    return list??nothing
  }

  // Everything below draws. Models are built on first use.
  const group=new T.Group(),sway:Swell={y:0,pitch:0,roll:0}
  group.name='player-craft'
  const tilt=new T.Euler(0,0,0,'YZX'),pose=new T.Matrix4(),tint=new T.Color()
  let fleetMesh:ReturnType<typeof buildBoats>|undefined,machine:ReturnType<typeof helicopterModel>|undefined
  function buildBoats(){
    const finish=craftFinish(),clear=craftGlass(),{paint,trim,glass}=boatShape('motorboat',false,false),motor=outboard()
    const moored=[paint,trim,motor,glass!].map(g=>{
      const m=new T.InstancedMesh(g,g===glass?clear:finish,boats.length)
      m.frustumCulled=false;m.count=0;m.receiveShadow=true
      return m
    })
    for(let i=0;i<boats.length;i++)moored[0].setColorAt(i,tint.set(0xffffff))
    moored[3].renderOrder=2
    const parts=new Parts()
    rider(parts,helmSeat[0]-.06,helmSeat[1]+.03,helmSeat[2],0x2f5d7e)
    const helm=parts.merge()
    // A boat under way with somebody at the helm: the player's own one first,
    // then one for every other player on the river nearby.
    function launch(){
      const own=new T.Group(),hull=craftFinish(),steer=new T.Mesh(motor,finish),crew=passengers('boat',finish)
      steer.position.set(...outboardPivot)
      own.add(new T.Mesh(paint,hull),new T.Mesh(trim,finish),new T.Mesh(helm,finish),steer)
      for(const m of own.children)m.castShadow=m.receiveShadow=true
      const screen=new T.Mesh(glass,clear)
      screen.renderOrder=2
      own.add(screen,crew.group)
      own.visible=false
      group.add(own)
      return {own,steer,hull,crew}
    }
    const wake=boatWakes(1+shownPeers),running=[launch()]
    group.add(...moored,wake.mesh)
    return {moored,running,launch,wake,finish,clear}
  }
  type Sailing=Pick<PeerCraft,'x'|'y'|'z'|'yaw'|'speed'|'turn'|'index'|'places'>
  function sail({own,steer,hull,crew}:ReturnType<ReturnType<typeof buildBoats>['launch']>,c:Sailing,rudder:number,dt:number,seconds:number,chop:number){
    own.visible=true
    crew.seat(c.places)
    hull.color.set(boatPaints[c.index%boatPaints.length])
    swell(c.x,c.z,seconds,4.7,chop*(1+Math.min(1,Math.abs(c.speed)/9)),sway)
    const v=Math.max(0,c.speed)
    // Bow up over the hump, flatter once planing, and heeled into a turn.
    const trim=.085*Math.exp(-(((v-5.5)/2.6)**2))+.03*Math.min(1,v/9)
    own.rotation.order='YZX'
    own.rotation.set(sway.roll+clamp(c.turn*c.speed*.045,-.3,.3),Math.PI/2-c.yaw,sway.pitch+trim)
    own.position.set(c.x,c.y+sway.y+.09*Math.min(1,v/9),c.z)
    steer.rotation.y=rudder*.5
    if(v>.4)fleetMesh!.wake.add(place.makeRotationY(Math.PI/2-c.yaw).setPosition(c.x,c.y,c.z),v,c.turn/Math.max(2,v),.85,2.35)
  }
  let bird:ReturnType<typeof storkModel>|undefined,flock:T.InstancedMesh|undefined
  const posture:StorkPose={open:0,beat:0,effort:0,tuck:0,gear:1,step:0,pace:0,clatter:0,turn:0,soar:0,seconds:0}
  // `seconds` is the clock shared with the water shader.
  function frame(p:Rider,dt:number,seconds:number,sky:CraftSky){
    const chop=raining(sky.weather)?1.8:1
    flyStork(dt,seconds,sky)
    for(const kind of ['boat','heli'] as const)for(const [i,v] of list(kind).entries())
      if(!(active?.kind===kind&&active.index===i)&&(v.x!==v.spot.x||v.z!==v.spot.z)&&
        Math.hypot(v.x-p.x,v.z-p.z)>forgotten&&Math.hypot(v.spot.x-p.x,v.spot.z-p.z)>forgotten){
        home(v)
      }
    const close=boats.some(b=>Math.abs(b.x-p.x)<shownBoats&&Math.abs(b.z-p.z)<shownBoats)
    if(close||active?.kind==='boat'||peers.some(c=>c.kind==='boat'))fleetMesh??=buildBoats()
    if(fleetMesh){
      const {moored,running,launch,wake}=fleetMesh
      let n=0
      for(const [i,b] of boats.entries()){
        if(taken('boat',i)||Math.hypot(b.x-p.x,b.z-p.z)>shownBoats)continue
        const y=w.height(b.x,b.z)
        swell(b.x,b.z,seconds,4.7,chop*.7,sway)
        tilt.set(sway.roll,Math.PI/2-b.yaw,sway.pitch)
        pose.makeRotationFromEuler(tilt).setPosition(b.x,y+sway.y,b.z)
        moored[0].setMatrixAt(n,pose);moored[1].setMatrixAt(n,pose);moored[3].setMatrixAt(n,pose)
        moored[0].setColorAt(n,tint.set(boatPaints[i%boatPaints.length]))
        moored[2].setMatrixAt(n,pose.multiply(place.makeTranslation(...outboardPivot)))
        n++
      }
      for(const m of moored){m.count=n;m.instanceMatrix.needsUpdate=n>0}
      // A town without berths has no moored boats, so no colours either.
      if(n)moored[0].instanceColor!.needsUpdate=true
      wake.begin(seconds)
      for(const b of running)b.own.visible=false
      if(active?.kind==='boat'){
        const {x,y,z,yaw,speed,turn,rudder}=boat
        sail(running[0],{x,y,z,yaw,speed,turn,index:active.index,places},rudder,dt,seconds,chop)
      }
      let k=1
      for(const c of peers){
        if(c.kind!=='boat'||k>shownPeers)continue
        sail(running[k]??=launch(),c,clamp(c.turn*1.2,-1,1),dt,seconds,chop)
        k++
      }
      wake.end()
    }
    const near=active?.kind==='heli'?undefined:helis.reduce<Vessel|undefined>((a,b,i)=>
      !taken('heli',i)&&Math.hypot(b.x-p.x,b.z-p.z)<Math.min(shownHeli*(mobile?.5:1),a?Math.hypot(a.x-p.x,a.z-p.z):Infinity)?b:a,undefined)
    if(active?.kind==='heli'||near)machine??=attach()
    if(machine){
      const {group:g}=machine,own=active?.kind==='heli'
      g.visible=own||!!near
      if(g.visible){
        const x=own?heli.x:near!.x,z=own?heli.z:near!.z
        if(own&&!led)helis[active!.index].vip=vip
        machine.vip(!!(own?helis[active!.index]:near!).vip)
        g.rotation.order='YZX'
        g.rotation.set(own?heli.roll:near!.at?.roll??0,Math.PI/2-(own?heli.yaw:near!.yaw),own?heli.pitch:near!.at?.pitch??0)
        g.position.set(x,own?heli.y:near!.at?.y??w.height(x,z),z)
        machine.crew.visible=own
        machine.passengers.seat(own?places:nobody)
        // The rotor of the machine just left keeps winding down.
        machine.frame(dt,own||near&&near.x===heli.x&&near.z===heli.z?heli.rotor:0,seconds,sky.light)
      }
    }
    drawPeers(dt,seconds,sky.light)
    drawStorks(p,dt,seconds)
  }
  // Helicopters of other players, one model each, kept for the next flight.
  const hangar:ReturnType<typeof helicopterModel>[]=[]
  function drawPeers(dt:number,seconds:number,light:number){
    let n=0
    for(const c of peers){
      if(c.kind!=='heli'||n>=shownPeers)continue
      const m=hangar[n]??=attach();n++
      m.group.visible=m.crew.visible=true
      m.vip(!!c.vip)
      m.group.rotation.order='YZX'
      m.group.rotation.set(c.roll,Math.PI/2-c.yaw,c.pitch)
      m.group.position.set(c.x,c.y,c.z)
      m.passengers.seat(c.places)
      m.frame(dt,c.power,seconds,light)
    }
    for(;n<hangar.length;n++)hangar[n].group.visible=false
  }
  // Storks of other players. Only place, lean and the strength of the beat are
  // sent, the rest of the posture follows from the way the bird moves.
  const roost:{model:ReturnType<typeof storkModel>;posture:StorkPose}[]=[]
  function drawStorks(p:Rider,dt:number,seconds:number){
    let n=0
    const ease=(rate:number)=>1-Math.exp(-dt*rate)
    for(const c of peers){
      if(c.kind!=='stork'||n>=shownPeers)continue
      const own=roost[n]??={model:storkModel(roost[0]?.model.plain),posture:{...posture}}
      n++
      const {model:{group:g,pose},posture:s}=own
      if(!g.parent)group.add(g)
      g.visible=true
      own.model.gild(!!c.vip)
      s.open+=(+!c.landed-s.open)*ease(c.landed?5:7)
      s.gear+=(+c.landed-s.gear)*ease(3)
      s.effort=c.landed?0:c.power
      s.beat=(s.beat+dt*2*Math.PI*(1.9+.9*s.effort))%(2*Math.PI)
      s.tuck+=(clamp(-c.pitch*2-.4,0,1)*(1-s.gear)-s.tuck)*ease(3.5)
      s.pace=c.landed?c.speed:0;s.step+=s.pace*dt/.52*Math.PI
      s.turn=clamp(c.turn,-1.9,1.9);s.soar=.35;s.seconds=(seconds+n*7)%1000
      g.rotation.set(c.roll,Math.PI/2-c.yaw,c.pitch)
      // A bird is two metres wide: far away it is drawn larger to stay visible.
      const size=c.landed?1:clamp(Math.hypot(c.x-p.x,c.y-p.y,c.z-p.z)/90,1,3)
      eye.set(0,.5*size,0).applyEuler(g.rotation)
      g.position.set(c.x-eye.x,c.y+.5-eye.y,c.z-eye.z)
      g.scale.setScalar(size)
      pose(s)
    }
    for(;n<roost.length;n++)roost[n].model.group.visible=false
  }
  function flyStork(dt:number,seconds:number,sky:CraftSky){
    stork.sun=warmth(sky.hour,sky.weather)
    if(active?.kind!=='stork'){if(bird)bird.group.visible=flock!.visible=false;return}
    if(!bird){
      bird=storkModel();flock=bird.soaring(mobile?3:6)
      group.add(bird.group,flock)
    }
    bird.group.visible=true
    bird.gild(vip)
    bird.group.position.set(stork.x,stork.y,stork.z)
    // The body sits half a metre above the feet: turn around it.
    bird.group.rotation.set(stork.roll,Math.PI/2-stork.yaw,stork.pitch)
    place.makeRotationFromEuler(bird.group.rotation)
    eye.set(0,.5,0).applyMatrix4(place)
    bird.group.position.x-=eye.x;bird.group.position.y+=.5-eye.y;bird.group.position.z-=eye.z
    posture.open=stork.open;posture.beat=stork.beat;posture.effort=stork.effort;posture.tuck=stork.tuck;posture.gear=stork.gear
    posture.step=stork.step;posture.pace=stork.landed?stork.speed:0;posture.clatter=stork.clatter;posture.turn=stork.turn
    posture.soar+=((stork.soaring?1:.35)-posture.soar)*(1-Math.exp(-dt*2));posture.seconds=seconds%1000
    bird.pose(posture)
    // Other storks circle in the nearest rising air. That is how storks find
    // it, and how the player does.
    const near=stork.sun>.25?stork.thermals.reduce<{x:number;z:number;r:number}|undefined>((a,b)=>
      a&&Math.hypot(a.x-stork.x,a.z-stork.z)<Math.hypot(b.x-stork.x,b.z-stork.z)?a:b,undefined):undefined
    flock!.visible=!!near
    if(!near)return
    const floor=w.height(near.x,near.z),n=flock!.instanceMatrix.count
    for(let i=0;i<n;i++){
      const r=near.r*(.34+.09*(i%4)),a=seconds*9.5/r+i*2.4,up=floor+42+i*19+7*Math.sin(seconds*.11+i*1.7)
      tilt.set(.42,-a-Math.PI/2,.04)
      pose.makeRotationFromEuler(tilt).setPosition(near.x+Math.cos(a)*r,up,near.z+Math.sin(a)*r)
      // Far off a bird would shrink below a pixel or two: draw it larger.
      const size=clamp(Math.hypot(near.x-stork.x,near.z-stork.z)/150,1,2.2)
      flock!.setMatrixAt(i,pose.scale(eye.setScalar(size)))
    }
    flock!.boundingSphere!.set(eye.set(near.x,floor+42+n*9.5,near.z),near.r+n*9.5+12)
    flock!.count=n;flock!.instanceMatrix.needsUpdate=true
  }
  function attach(){
    const m=helicopterModel()
    group.add(m.group)
    return m
  }

  // Chase camera. Yaw eases after the hull, looking around stays immediate.
  const eye=new T.Vector3(),aim=new T.Vector3()
  let heading=0,street=0,lean=0
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  function lens(camera:T.PerspectiveCamera,near:number){
    if(!street&&!near)return
    street||=camera.near
    const next=near||street
    if(!near)street=0
    if(camera.near!==next){camera.near=next;camera.updateProjectionMatrix()}
  }
  function view(camera:T.PerspectiveCamera,p:Rider,dt:number){
    if(!active){following=false;lens(camera,0);return false}
    const wings=active.kind==='stork',air=active.kind!=='boat',c=own()
    const turn=Math.atan2(Math.sin(c.yaw-heading),Math.cos(c.yaw-heading))
    heading=following?heading+turn*(1-Math.exp(-dt*(wings?3.6:air?3.2:4.6))):c.yaw
    following=true
    const pace=Math.min(1,Math.abs(c.speed)/(wings?30:air?50:11)),yaw=heading+p.view
    const length=wings?2.5+.5*stork.open+pace*1.1:air?17+pace*5:7.6+pace*1.8,rise=clamp((air?.24:.25)-p.pitch*.7,air?-.12:.09,1.3)
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),up=wings?.75:air?2.2:.95
    aim.set(c.x,c.y+up,c.z)
    // Shorten the boom before it enters a wall, a deck or the ground.
    let clear=length
    for(let d=1.5;d<=length;d+=.5){
      const x=c.x-fx*d*Math.cos(rise),z=c.z-fz*d*Math.cos(rise),y=aim.y+d*Math.sin(rise)
      if(y<w.height(x,z)+.55||w.wall(x,z,.25,y)&&blockedAt(x,y,z)){clear=Math.max(wings?1.6:2.4,d-.5);break}
    }
    eye.set(c.x-fx*clear*Math.cos(rise),aim.y+clear*Math.sin(rise),c.z-fz*clear*Math.cos(rise))
    eye.y=Math.max(eye.y,w.height(eye.x,eye.z)+.5)
    camera.position.copy(eye)
    const ahead=wings?2.6:air?6:3.2
    aim.x+=fx*ahead;aim.z+=fz*ahead;aim.y+=clamp(p.pitch,-1,1)*(air&&!wings?5:2)
    // The horizon leans a little with the bird.
    lean=wings&&!still?lean+(stork.roll*.32-lean)*(1-Math.exp(-dt*3)):0
    camera.up.set(Math.cos(yaw)*Math.sin(lean),Math.cos(lean),Math.sin(yaw)*Math.sin(lean));camera.lookAt(aim)
    // The street's near plane leaves no depth past 700 m: bridges and towers
    // would sink behind the distant ground. Nothing comes this close in the air.
    lens(camera,wings?stork.height>12&&clear>2.8?birdNear:0:air&&heli.height>12&&clear>6?airNear:0)
    return true
  }
  // Walls carry no height, so confirm against the roofs when flying above.
  const blockedAt=(x:number,y:number,z:number)=>air.probe(x,y,z,.4).blocked

  return {
    group,water,air,boat,heli,stork,
    get active(){return active?.kind},
    // Where the player boarded or became a stork.
    get presence(){return anchor},
    // What other players should see of a vessel under this player's command.
    get hull():Hull|undefined{
      if(!active||led)return
      if(active.kind==='stork')return {kind:active.kind,index:0,landed:stork.landed,pitch:stork.pitch,roll:stork.roll,power:stork.effort}
      return active.kind==='heli'?{kind:active.kind,index:active.index,landed:heli.landed,pitch:heli.pitch,roll:heli.roll,power:heli.rotor}:
        {kind:active.kind,index:active.index,landed:false,pitch:0,roll:0,power:Math.min(1,Math.abs(boat.throttle))}
    },
    get readout(){
      if(!active)return
      if(active.kind==='stork')return {kind:active.kind,kmh:Math.round(stork.kmh),altitude:Math.round(stork.height),above:stork.above,ceiling,
        landed:stork.landed,open:!!stork.spot,seeking:stork.descending}
      const c=active.kind==='boat'?boat:heli
      return {kind:active.kind,kmh:Math.round(Math.hypot(c.speed,c.side)*3.6),
        altitude:active.kind==='heli'?Math.round(heli.height):0,above:heli.above,ceiling,
        landed:active.kind==='heli'&&heli.landed,open:active.kind==='heli'&&heli.open,seeking:active.kind==='heli'&&heli.seeking}
    },
    // Height in flight, zero for boats.
    get flying(){return active?.kind==='heli'||active?.kind==='stork'},
    get height(){return active?.kind==='heli'?heli.height:active?.kind==='stork'?stork.height:0},
    // The seats taken beside this player, and the vessels of everyone else.
    set places(list:readonly number[]){places=list},
    get peers(){return peers},
    set peers(list:readonly PeerCraft[]){peers=list},
    get led(){return led},
    // This player holds a VIP or admin pass.
    set vip(on:boolean){vip=on},
    call,
    // The called helicopter while other players do not know of its new place.
    get called():{index:number;x:number;y:number;z:number;yaw:number;hull:Hull}|undefined{
      if(called===undefined)return
      const {x,z,yaw,at}=helis[called]
      return at&&{index:called,x,y:at.y,z,yaw,hull:{kind:'heli',index:called,landed:true,pitch:at.pitch,roll:at.roll,power:0}}
    },
    announced(){called=undefined},
    berth:(kind:Parked,index:number)=>!!list(kind)[index],
    join,carry,take,drop,park,
    // The passing boat that touches a disc, for swimmers.
    afloat:(x:number,z:number,r:number)=>fleet?.at(x,z,r),
    nearby,board,takeWing,leave,abandon,tick,frame,view,solid,stands,
    // Map markers.
    markers:()=>[...boats.map(({x,z},index)=>({kind:'boat' as const,x,z,index})),...helis.map(({x,z},index)=>({kind:'heli' as const,x,z,index}))],
    dispose(){
      if(fleetMesh){
        const {moored,running,wake,finish,clear}=fleetMesh
        for(const m of moored){m.geometry.dispose();m.dispose()}
        for(const {own,hull} of running){own.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});hull.dispose()}
        wake.dispose();finish.dispose();clear.dispose()
      }
      machine?.dispose()
      for(const m of hangar)m.dispose()
      if(flock){flock.geometry.dispose();flock.dispose()}
      bird?.dispose()
      group.removeFromParent()
    }
  }
}
const place=new T.Matrix4()
