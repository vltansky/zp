import {recoverySpeed} from './trolleyContact.ts'
import {tr} from './i18n.ts'
import {entry,type Room} from './indoors/plan.ts'
import type {Pickup,StreetCar} from './takeCar.ts'
import {PlayProbe} from './playClimb.ts'
import type {DamageScene} from './damageScene.ts'
import {nearbySwing,swingExit,type SwingSeat} from './swing.ts'
import {cushion} from './cafeTable.ts'
import {leads} from './arrivalSpot.ts'
import {club,clubClear} from './rossiyaPlan.ts'
import {settle,tip,type CrashRoll} from './crashRoll.ts'
import {curbSides} from './pavement.ts'
import {DriveGhost} from './driveGhost.ts'
import {advance,carProbes,type Impact,type Scrape,type Target} from './impact.ts'
import {recoveryLane} from './roadside.ts'
import {releaseSeat,type Trip} from './passenger.ts'
import {roadHalfWidth,shoulderGrip} from './shoulderGrip.ts'
import {RoadContact} from './roadContact.ts'
import type {Tremor} from './deckTremor.ts'
import type {createCraft} from './craft.ts'
import {Handling} from './handling.ts'
import {tuneOf} from './carTune.ts'
import type {Tram} from './trams.ts'
import {bulkOf} from './bulk.ts'
import {mouthAt,stairPace,Walkway} from './underpass.ts'
import {World,clamp,distance,inArea,onDeck,type Deck} from './geography.ts'
import type {Place,Point} from './types.ts'
import type {CafeSeat} from './cafeSeats.ts'
import {Swim,nearestBank} from './swimming.ts'
import {climbReach,haul,tuck,type Climb,type Vault} from './fenceClimb.ts'
// Take-off speed of each jump on foot, about 0.68 m at 9.81 m/s² with the
// key held. The air jump repeats it, so a double jump from the apex reaches
// about 1.36 m.
export const jumpSpeed=3.65
// Jump feel borrowed from platformers. Coyote time keeps the ground jump
// for a moment after walking off a kerb, the buffer keeps a press made just
// before landing. Releasing the key while rising cuts the jump short, the
// apex floats while held and the fall is heavier than the rise. Changing
// these moves the heights asserted in qa/doubleJump.spec.ts.
export const jumpFeel={coyote:.12,buffer:.14,release:2.1,hang:.9,hangGravity:.55,fallGravity:1.5,maxFall:22,airControl:5}
// Rise over run that feet still follow downhill, about 60°. A kerb or a wall
// drops away faster and is a fall.
const steepest=1.7
// Metres from the player at which a car left standing is forgotten.
const leftBehind=300
// A vehicle target whose push also takes the touching probe point.
export type Contact=Omit<Target,'push'>&{push?:(ix:number,iz:number,px:number,pz:number)=>void}
export class Player extends Handling {
  protection=new DriveGhost()
  get ghost(){return this.drive&&!this.ride&&this.protection.active}
  // Cars of other players, see peerCollision.ts. Only a step may be stopped by
  // one, a place to stand or to appear is never taken by it.
  peers?:{solid(x:number,z:number,r:number):boolean;target(x:number,z:number,r:number):Contact|undefined}
  // Gas, brake or wheel held in the last frame.
  steering=false
  trafficAt:(x:number,z:number,r:number)=>boolean=()=>false
  peerOverlap?:()=>boolean
  private occupied=()=>{
    if(this.peerOverlap?.())return true
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    for(const d of this.discs)if(this.trafficAt(this.x+s*d,this.z-c*d,this.girth))return true
    return false
  }
  updateGhost(now:number,input:boolean){
    this.steering=input
    if(!this.drive||this.ride)this.protection.stop(now)
    else this.protection.update(now,Math.hypot(this.speed,this.side),input,this.occupied)
  }
  borrowed?:StreetCar
  // The colour of a car another player drives or left behind, see carPaint.ts.
  coat?:number
  override get bulk(){return this.borrowed?.bus&&bulkOf(this.borrowed.bus.service!)}
  override get tune(){return tuneOf(this.model,this.borrowed?.model)}
  // The vehicle as a row of discs along its axis.
  get discs(){return this.bulk?.discs??carProbes}
  // Traffic keeps its walls 5 cm closer than its neighbours, so must whoever
  // takes the wheel at the kerb.
  get girth(){return this.bulk?this.bulk.radius-.06:.93}
  nearbyCar?:()=>Pickup|undefined
  nearbyTram?:()=>Tram|undefined
  x=0;z=0;y=0;yaw=0;pitch=0;vertical=0;drive=false;view=0
  readonly roadContact=new RoadContact()
  rear=false
  // One extra jump per airtime. A new press is required, so holding the
  // key still hops on the ground but never spends the air jump by itself.
  airJump=true
  private jumpHeld=false
  // Seconds since the feet left the ground without a jump, the time left on
  // a buffered press, and whether releasing the key may still cut the rise.
  private ledge=0
  private queued=0
  private rising=false
  // Climbing over a fence. The way across was clear when it started, so
  // nothing can leave the player inside the fence.
  private playProbe=new PlayProbe()
  private onPlay=false
  vault?:Vault
  // Save a dry pose before the first bumper crosses the bank. A jump may
  // also clear the water completely before the player's feet touch down.
  private bank?:{x:number;z:number;y:number;yaw:number}
  private sinking=0
  // In the water on foot. Cars still sink and return to the bank.
  swim?:Swim
  // Seen from outside while it lasts, see gesture.ts.
  dancing=false
  // Downward speed at the last touchdown on foot, read and cleared by the
  // camera for its landing dip.
  landed=0
  // The deck of a bridge shaking underfoot, set once a frame by the controls.
  tremor?:Tremor
  rollHit?:CrashRoll
  collisionSpin=0
  lastVehicle?:object
  scrape?:Scrape
  impactDelay=0
  // The latest hard hit, see impacts() for reading it once.
  impact?:Impact
  contacts=0
  touching=false
  damage?:DamageScene
  vehicleTarget?:(x:number,z:number,r:number)=>Contact|undefined
  pedestrianContact?:(x:number,z:number,r:number,y:number)=>boolean
  clear(x:number,z:number,yaw=this.yaw){
    return this.free(x,z,true,yaw,true)
  }
  targetAt(x:number,z:number):Target|undefined{
    if(!this.vehicleTarget&&!this.peers)return
    const r=this.girth
    for(const d of this.discs){
      const px=x+d*Math.sin(this.yaw),pz=z-d*Math.cos(this.yaw)
      const target=this.peers?.target(px,pz,r)??this.vehicleTarget?.(px,pz,r)
      if(!target)continue
      const {push,mass,vx,vz,hull,strike,metal,axis}=target
      return {mass,vx,vz,hull,strike,metal,axis,probe:{x:px,z:pz},push:push&&((ix,iz,point)=>push(ix,iz,point?.x??px,point?.z??pz))}
    }
  }
  touch(){
    if(!this.pedestrianContact)return
    let contact=false
    for(const d of this.discs){
      if(this.pedestrianContact(this.x+d*Math.sin(this.yaw),this.z-d*Math.cos(this.yaw),this.girth,this.y))contact=true
    }
    if(contact&&!this.touching){this.contacts++;this.speed*=.92;this.side*=.92}
    this.touching=contact
  }
  poseVersion=0
  protected override resetHandling(){
    this.poseVersion++
    super.resetHandling()
    this.roadContact.suspension.reset()
    this.bank=undefined;this.sinking=0
    this.rollHit=undefined;this.collisionSpin=0;this.lastVehicle=this.scrape=undefined
    this.impactDelay=0;this.impact=undefined;this.touching=false
    this.ledge=this.queued=this.landed=0;this.rising=false
    this.onPlay=false
    this.vault=this.swim=undefined
  }
  world:World
  trip?:Trip
  // A seat in a vehicle another player drives. It moves this player, and
  // `end` puts them back on their own feet without a place to stand yet.
  ride?:{step(dt:number):void;end():void}
  // The boat or helicopter the player steers, and its climb input, -1 to 1.
  craft?:ReturnType<typeof createCraft>
  lift=0
  // The flat roof the player stepped out on. Its edge holds like a railing,
  // and the only ways down are the helicopter and a jump on the map.
  roof?:Deck
  seat?:CafeSeat|SwingSeat
  // Seconds of a quicker step left from a coffee.
  pep=0
  // Hands on a bar. Whoever set it moves the feet; a step or a jump lets go.
  grip?:{x:number;y:number;z:number;left:boolean}
  get swing(){return this.seat&&'rig' in this.seat?this.seat:undefined}
  get cafe(){return this.seat&&'table' in this.seat?this.seat:undefined}
  offeredSwing(){
    if(this.drive||this.seat||this.swim||this.trip||this.ride||this.passage||this.roof||this.craft?.active||
      this.inClub||this.belowStreet||this.vault||Math.abs(this.vertical)>.05)return
    return nearbySwing(this.x,this.y,this.z)
  }
  private rise?:Point
  sit(seat:CafeSeat|SwingSeat){
    if('table' in seat&&this.damage?.tableDown(seat.table))return false
    if(this.drive||this.trip||this.passage||this.seat||this.roof||this.swim||this.craft?.active)return false
    this.resetHandling()
    this.rise=[this.x,this.z]
    this.seat=seat
    this.speed=this.side=this.vertical=this.view=0
    this.x=seat.x;this.z=seat.z;this.pitch=-.4
    if('rig' in seat){
      this.yaw=seat.yaw;this.pitch=-.12;this.y=seat.y-cushion
      return true
    }
    // End places look slightly inwards so both the setting and toast fit
    // the first-person lens. The body stays square to the long edge.
    const across=(seat.table[0]-seat.x)*Math.cos(seat.yaw)+(seat.table[1]-seat.z)*Math.sin(seat.yaw)
    this.yaw=seat.yaw+clamp(across*.55,-.34,.34)
    this.y=this.world.ground(seat.x,seat.z,this.y)
    return true
  }
  stand(){
    if(!this.seat)return false
    let spot:Point=this.rise??[this.x,this.z]
    if(this.swing){
      const floor=this.world.ground(...spot)
      const exit=swingExit(this.swing,spot,(x,z)=>Math.abs(this.world.ground(x,z)-floor)<.45&&this.free(x,z))
      if(!exit)return false
      this.swing.rig.reset()
      spot=exit
    }
    this.seat=undefined
    const [x,z]=spot
    this.x=x;this.z=z;this.rise=undefined
    this.y=this.world.ground(x,z,this.y)
    this.pitch=0
    return true
  }
  // The car waits where the player got out of it (#225). A jump or a long walk
  // leaves it behind, and then the car key brings it again.
  private left?:{x:number;y:number;z:number;yaw:number}
  get waiting(){
    const c=this.left
    if(this.drive||!c)return
    if(Math.hypot(c.x-this.x,c.z-this.z)>leftBehind)this.left=undefined
    return this.left
  }
  /** Take over the car another player object left, during the early drive. */
  keepCar(from:Player){this.left=from.waiting}
  get byCar(){
    const c=this.waiting
    if(!c||this.inClub||this.passage||this.trip||this.ride||this.swim||this.roof||this.craft?.active)return false
    return Math.abs(c.y-this.y)<1.6&&this.carSolid(this.x,this.z,1.5)
  }
  carSolid(x:number,z:number,r:number){
    const c=this.waiting
    if(!c)return false
    const s=Math.sin(c.yaw),o=Math.cos(c.yaw),dx=x-c.x,dz=z-c.z
    const {bulk}=this,half=bulk?.half??1.3
    const t=clamp(dx*s-dz*o,-half,half)
    return Math.hypot(dx-t*s,dz+t*o)<(bulk?.radius??.86)+r
  }
  passage?:Walkway
  belowStreet=false
  people:(x:number,z:number,r:number,y:number)=>boolean=()=>false
  // Metres of loose snow at a spot. It slows whoever goes through it.
  drift?:(x:number,z:number)=>number
  obstacle:(x:number,z:number,r:number,moving?:boolean,climb?:Climb)=>boolean=()=>false
  // Carry a jump across the survey switch without treating a held
  // button as another press or spending the remaining air jump.
  resumeWalk(from:Player){
    this.vertical=from.vertical;this.airJump=from.airJump
    this.jumpHeld=from.jumpHeld;this.ledge=from.ledge
    this.queued=from.queued;this.rising=from.rising
    this.onPlay=from.onPlay
    this.vault=from.vault
  }
  constructor(w:World){super();this.world=w}
  inClub=false
  // The hall or shop behind a door. `inClub` is set too: most systems only ask
  // whether the player is under a roof.
  room?:Room
  private outside?:{x:number;y:number;z:number}
  enterRoom(room:Room){
    if(this.drive||this.trip||this.ride||this.seat||this.swim||this.passage||this.roof||this.inClub||this.grip||this.craft?.active)return false
    const {door,y}=room
    this.outside={x:this.x,y:this.y,z:this.z}
    this.room=room;this.inClub=true;this.vault=undefined
    this.x=door.x-entry*door.nx;this.z=door.z-entry*door.nz;this.y=y
    this.speed=this.side=this.vertical=this.view=0
    this.yaw=Math.atan2(-door.nx,door.nz);this.pitch=-.05
    return true
  }
  leaveRoom(){
    const {room,outside}=this
    if(!room||!outside)return false
    this.room=undefined;this.inClub=false
    this.x=outside.x;this.y=outside.y;this.z=outside.z
    this.speed=this.side=this.vertical=this.view=0
    this.yaw=Math.atan2(room.door.nx,-room.door.nz);this.pitch=0
    return true
  }
  get clubAction(){
    if(this.room)return tr('Вийти надвір')
    if(this.inClub)return tr('Вийти з ігротеки')
    if(this.drive||this.trip||this.seat||this.passage||this.craft?.active)return
    const [x,z]=club.landing
    if(Math.abs(this.x-x)<1.25&&Math.abs(this.z-z)<1.24&&this.y>this.world.height(x,z)+3)return tr('Увійти в ігротеку')
  }
  visitClub(){
    if(this.room)return this.leaveRoom()
    if(!this.clubAction)return false
    this.inClub=!this.inClub
    this.x=this.inClub?club.x:club.landing[0]
    this.z=this.inClub?club.z-5.7:club.landing[1]
    this.y=this.world.ground(...club.landing)
    this.speed=this.side=this.vertical=this.view=0
    this.yaw=this.inClub?Math.PI:Math.PI/2
    this.pitch=-.12
    return true
  }
  free(x:number,z:number,driving=this.drive,yaw=this.yaw,moving=false,climb?:Climb){
    if(this.room)return !driving&&this.room.clear(x,z)
    if(this.inClub)return !driving&&clubClear(x,z)
    if(this.roof)return !driving&&onDeck(this.roof.b,x,z,.45)&&!this.craft?.solid(x,z,.32)
    if(!driving){
      if(this.passage){
        const step=this.passage.sample(x,z)
        if(step)return !this.people(x,z,.32,step.y)&&(!step.top||!this.obstacle(x,z,.32))
        if(!this.passage.exit(x,z))return false
      }else if(mouthAt(x,z))return !this.obstacle(x,z,.32,false,climb)
    }
    if(!driving&&moving&&this.onPlay&&!climb)climb=this.playProbe.reset(this.y-this.world.ground(x,z)+.48)
    const r=driving?this.girth:.32
    for(const off of (driving?this.discs:[0])){
      const px=x+Math.sin(yaw)*off,pz=z-Math.cos(yaw)*off
      // A ground obstacle remains solid below a deck. Only the actor
      // sampling the upper surface gets to clear a boulder beneath it.
      // Deck rails test the actor's own level: the street under a raised
      // road deck stays open, the kerb beside its carriageway does not.
      const span=this.world.crossingAt(px,pz),floor=span?.floor(px,pz,this.y)
      if(span?.blocked(px,pz,r,driving,this.y)||this.world.wall(px,pz,r,floor,true,floor,true,climb,this.y,driving)||this.obstacle(px,pz,r,moving&&driving,climb)||moving&&this.peers?.solid(px,pz,r))return false
      // Only real movement may enter the Dnipro. Spawns and lane recovery
      // require solid footing. Keep ungraded pools and fountains solid.
      if(this.world.wet(px,pz,this.y)){
        if(!driving&&this.world.pierStep(px,pz))continue
        if(!moving||!this.world.city?.river)return false
        if(driving&&this.world.pierStep(px,pz))return false
        // Match the two graded pools and the tolerance in data/river_grade.py.
        const y=this.world.height(px,pz)
        if(!this.world.city.river.levels.some(level=>Math.abs(level-y)<=.45)&&(driving||!this.world.riverside(px,pz)))return false
      }
    }
    return true
  }
  place(p:Place) {
    if(!this.borrowed?.selected)this.borrowed=undefined
    this.left=undefined
    this.inClub=false;this.room=undefined
    this.ride?.end()
    this.craft?.abandon()
    this.roof=undefined
    releaseSeat(this)
    this.swing?.rig.reset()
    this.seat=this.rise=this.grip=undefined
    this.resetHandling()
    this.passage=undefined;this.belowStreet=false
    this.drive=false;this.speed=this.vertical=this.side=this.steer=this.view=0
    this.x=p.p[0];this.z=p.p[1]
    this.yaw=Math.atan2(p.target[0]-this.x,this.z-p.target[1])
    this.pitch=p.id==='college'?.184:p.id==='island'?.22:p.id==='bulvar'?.10:p.id==='station'?.15:p.id==='home'?.218:p.id==='damba'?-.016:p.id==='balka'?-.05:.07
    // Clearance under and over a deck depends on the height of the new place.
    this.y=this.world.ground(this.x,this.z)
    if(!this.free(this.x,this.z)){
      for(let i=1;i<=1800;i++){
        const x=this.x+.65*Math.sqrt(i)*Math.sin(2.4*i),z=this.z+.65*Math.sqrt(i)*Math.cos(2.4*i)
        this.y=this.world.ground(x,z)
        if(this.free(x,z)){this.x=x;this.z=z;break}
      }
    }
    this.y=this.world.ground(this.x,this.z)
  }
  // A car pushed against the player, a passer-by moved by another player's
  // game, or street furniture that arrived with a late page, can cover the spot they stand on. Every step from there is
  // blocked, so step aside to the nearest clear spot.
  private stepAside(){
    if(this.free(this.x,this.z,this.drive,this.yaw,true))return
    for(let i=1;i<=90;i++){
      const r=.3*Math.sqrt(i),x=this.x+r*Math.sin(2.4*i),z=this.z+r*Math.cos(2.4*i)
      // In an underpass the floor is the gallery's, not the street's above it.
      const floor=this.passage?.sample(x,z)?.y??this.world.ground(x,z,this.y,this.drive)
      if(Math.abs(floor-this.y)<.6&&this.free(x,z)){this.x=x;this.z=z;return}
    }
  }
  toggle(start?:'opening'|'garage') {
    if(this.inClub||this.passage||this.trip||this.ride||this.bank||this.swim||this.roof||this.craft?.active)return false
    if(this.seat&&!this.stand())return false
    const pick=!this.drive&&!start&&this.nearbyCar?.()
    if(pick){
      pick.take()
      this.left=undefined
      this.board(pick.handling)
      this.borrowed=pick.body
      this.x=pick.x;this.z=pick.z;this.y=pick.y;this.yaw=pick.yaw;this.speed=pick.speed
      return true
    }
    this.resetHandling()
    this.view=0;this.speed=this.steer=this.side=this.vertical=0
    if(this.drive){
      const {x,y,z,yaw}=this
      const side=this.bulk?this.bulk.radius+.62:1.45,end=this.bulk?this.bulk.half+this.bulk.radius+.5:2.6
      this.left=undefined
      this.drive=false
      // The doors first, then the tailgate and the bonnet. A door against a
      // fence or a wall may open onto a gap with no way out.
      const free=[[side,0],[-side,0],[0,-end],[0,end],[0,0]].map(([n,u])=>
        [this.x+n*Math.cos(this.yaw)+u*Math.sin(this.yaw),this.z+n*Math.sin(this.yaw)-u*Math.cos(this.yaw)] as Point)
        .filter(([x,z])=>this.free(x,z))
      // The seat itself is last. The car got here, so its driver can walk back.
      const spot=free.find(([x,z])=>leads((a,b)=>this.free(a,b,false,0,true),x,z))??free.at(-1)
      if(spot)[this.x,this.z]=spot
      if(this.x!==x||this.z!==z)this.left={x,y,z,yaw}
    }else{
      const own=this.byCar?this.left:undefined
      this.left=undefined
      if(own&&this.free(own.x,own.z,true,own.yaw)){
        this.x=own.x;this.z=own.z;this.yaw=own.yaw;this.drive=true
        this.y=this.world.ground(own.x,own.z,own.y,true);this.pitch=-.035
        return true
      }
      if(!this.borrowed?.selected)this.borrowed=undefined
      const loc:Point=[this.x,this.z]
      const {edge,d,q}=this.world.street(...loc,false,true)
      let a=this.yaw
      if(edge&&d<edge.r.w/2+4){
        a=Math.atan2(edge.b[0]-edge.a[0],edge.a[1]-edge.b[1])
        if(!edge.r.oneway&&Math.cos(this.yaw-a)<0)a+=Math.PI
      }
      const candidates:Point[]=edge&&distance(q,loc)<edge.r.w/2+4?[[q[0]+Math.cos(a)*edge.r.w*.19,q[1]+Math.sin(a)*edge.r.w*.19],q,loc]:[loc]
      // The opening looks down a one-way three-lane carriageway. Its
      // projected axis runs through the middle lane, clear of both dividers.
      if(start==='opening'&&edge?.r.oneway&&(edge.r.lanes??Math.round(edge.r.w/3.4))%2)candidates.unshift(q)
      const p=candidates.find(([x,z])=>this.free(x,z,true,a))
      // A path between fences has no room for a car. The nearest lane does.
      const lane=p?undefined:recoveryLane(this)
      if(lane){this.x=lane.x;this.z=lane.z;this.yaw=lane.yaw;this.y=lane.y}
      else if(p){this.x=p[0];this.z=p[1];this.yaw=a}
      else return false
      this.drive=true
    }
    this.y=this.world.ground(this.x,this.z,this.y,this.drive);this.pitch=-.035
    return true
  }
  // The passenger seat of another player's car. The wheels, the springs, the
  // gauges and the sound follow what the car does, not this player's pedals.
  board(model:number){
    this.borrowed=undefined
    this.stand()
    this.resetHandling()
    this.model=model;this.drive=true;this.roof=undefined;this.rear=false
    this.speed=this.steer=this.side=this.vertical=this.view=0;this.pitch=-.035
  }
  carry(dt:number,to:{x:number;y:number;z:number;yaw:number},speed:number){
    const {x,z}=this,w=this.world,turn=Math.atan2(Math.sin(to.yaw-this.yaw),Math.cos(to.yaw-this.yaw))
    this.braking=Math.abs(this.speed)-Math.abs(speed)>dt*2.5
    this.shiftTime=Math.max(0,this.shiftTime-dt)
    this.speed=speed;this.selectGear(Math.abs(speed))
    const lock=Math.abs(speed)>.6?clamp(Math.atan(turn/dt*this.wheelbase/speed),-.6,.6):this.steer
    this.steer+=(lock-this.steer)*(1-Math.exp(-dt*8))
    this.x=to.x;this.z=to.z;this.y=to.y;this.yaw+=turn
    const {edge,d,cell}=w.street(to.x,to.z,false,true)
    const road=edge&&d<=roadHalfWidth(edge)?edge:undefined
    this.roadContact.update(road,!!road||!!cell?.pavedLots?.some(a=>inArea(to.x,to.z,a)),cell,x,z,to.x-x,to.z-z,{
      yaw:this.yaw,world:w,dt,model:this.model,turn
    })
  }
  recover(){
    if(!this.drive||this.ride)return false
    const lane=recoveryLane(this)
    if(!lane)return false
    this.resetHandling()
    this.x=lane.x;this.z=lane.z;this.y=lane.y;this.yaw=lane.yaw
    this.pitch=-.035;this.rear=false
    this.speed=this.side=this.steer=this.vertical=this.view=0
    return true
  }
  private footing(){
    if(this.roof)return this.roof.y
    const ground=this.world.ground(this.x,this.z,this.y,this.drive)
    if(!this.onPlay||this.drive)return ground
    const probe=this.playProbe.reset(this.y-ground+.48)
    this.free(this.x,this.z,false,this.yaw,true,probe)
    // Keep clearing the collision margin while stepping off, but start
    // falling as soon as the feet leave the actual surface.
    if(!probe.contact)this.onPlay=false
    return ground+probe.support
  }
  private mountPlay(dx:number,dz:number):Vault|undefined{
    if(this.roof||this.passage)return
    const pace=Math.hypot(dx,dz),u=dx/pace,v=dz/pace
    for(let length=.08;length<=1.05;length+=.08){
      const x=this.x+u*length,z=this.z+v*length
      const probe=this.playProbe.reset(3.5)
      if(!this.free(x,z,false,this.yaw,true,probe))return
      if(!probe.support||length<.52)continue
      const top=this.world.ground(x,z)+probe.support
      if(top-this.y>3.5)return
      return {x:this.x,z:this.z,u,v,length,top,done:0,pace:2.3,landing:true}
    }
  }
  // Look across the fence along a blocked step. The far side must be free,
  // dry and close enough to its ground that the player can climb back.
  private overFence(dx:number,dz:number):Vault|undefined{
    if(this.roof||this.passage)return
    const w=this.world,step=Math.hypot(dx,dz),u=dx/step,v=dz/step
    const climb:Climb={top:0},near=w.ground(this.x,this.z,this.y)
    let high=near
    for(let length=.1;length<1.95;length+=.1){
      const x=this.x+u*length,z=this.z+v*length
      if(!this.free(x,z,false,this.yaw,false,climb))return
      const floor=w.ground(x,z,this.y)
      high=Math.max(high,floor)
      if(!climb.top||!this.free(x,z))continue
      const top=high+climb.top
      if(top-Math.min(near,floor)>climbReach+.3)return
      return {x:this.x,z:this.z,u,v,length,top,done:0,pace:Math.max(2.3,Math.min(4.2,step))}
    }
  }
  // From a jump, a fall or a boat. `falling` is the speed at the surface.
  enterWater(falling=0){
    if(this.drive||this.swim)return
    this.swim=new Swim(this,falling)
    this.bank=undefined;this.vertical=this.landed=0;this.view=0
    this.airJump=true;this.queued=0;this.rising=false
  }
  // Back to the closest dry ground, wherever the swimmer got stuck.
  ashore(){
    if(!this.swim)return false
    this.y=this.swim.surface
    const free=(x:number,z:number)=>this.free(x,z,false)
    const to=nearestBank(this,(x,z)=>free(x,z)&&leads(free,x,z))
    if(!to)return false
    this.resetHandling()
    this.x=to.x;this.z=to.z;this.y=to.y
    this.speed=this.side=this.vertical=0
    return true
  }
  private climbOver(over:Vault,dt:number){
    const crest=over.landing?over.top:over.top-tuck
    // Anything but zero: feet off the ground, no steps and no landing yet.
    this.vertical=1
    if(this.y<crest)this.y=Math.min(crest,this.y+haul*dt)
    if(this.y<crest-.12)return
    over.done=Math.min(over.length,over.done+over.pace*dt)
    this.x=over.x+over.u*over.done;this.z=over.z+over.v*over.done
    if(over.done<over.length)return
    if(over.landing){
      this.onPlay=true
      this.speed=this.side=0
      this.y=over.top
    }
    this.vault=undefined;this.vertical=0;this.airJump=true;this.queued=0;this.rising=false
  }
  tick(dt:number,f:number,s:number,fast:boolean,brake:boolean,wet:boolean) {
    if(dt<=0)return
    if(this.ride){this.ride.step(dt);return}
    if(this.craft?.active){this.craft.tick(this,dt,{f,s,up:this.lift},wet);return}
    if(this.inClub)brake=false
    const press=brake&&!this.jumpHeld
    this.jumpHeld=brake
    const swing=this.swing
    if(swing){
      this.yaw+=swing.rig.step(dt,f)
      this.x=swing.x;this.z=swing.z;this.y=swing.y-cushion
      return
    }
    const driver=this.trip?.tram?.driver
    if(driver){driver.gas=f;driver.fast=fast;driver.brake=brake}
    if(this.trip||this.seat)return
    if(this.grip&&!this.drive){
      const g=this.grip
      if(press||f||s)g.left=true
      this.x=g.x;this.y=g.y;this.z=g.z;this.speed=this.side=this.vertical=0
      return
    }
    if(this.vault&&!this.drive){this.climbOver(this.vault,dt);return}
    const w=this.world
    if(this.swim&&!this.drive){
      const out=this.swim.tick(this,dt,f,s,fast)
      if(!out)return
      this.swim=undefined;this.airJump=true
      if('vault' in out){this.vault=out.vault;this.speed=this.side=0}
      else this.y=out.floor
      return
    }
    if(this.sinking&&this.bank){
      this.sinking+=dt
      this.y-=dt*1.6
      if(this.sinking<1.2)return
      const {x,z,y,yaw}=this.bank
      this.resetHandling()
      this.x=x;this.z=z;this.yaw=yaw
      this.y=w.ground(x,z,y,this.drive)
      this.airJump=true;this.rear=false
      if(this.drive&&!this.free(x,z))this.recover()
      return 'rescued'
    }
    const x0=this.x,z0=this.z,y0=this.y,yaw0=this.yaw
    // Metres covered on foot from solid ground.
    let walked=0
    if(this.drive){
      if(this.rollHit){
        const airborne=this.rollHit.air
        settle(this,dt)
        if(airborne&&!this.rollHit?.air){
          this.side*=.72;this.speed*=.86
          this.roadContact.kick=-3.5;this.roadContact.joints++
        }
      }
      const {edge,d,cell}=w.street(this.x,this.z,false,true)
      const road=edge&&d<=roadHalfWidth(edge)?edge:undefined
      const paved=!!road||!!cell?.pavedLots?.some(a=>inArea(this.x,this.z,a))
      const grade=w.ground(this.x+Math.sin(this.yaw),this.z-Math.cos(this.yaw),this.y,true)-this.y
      // In the car the fast input is the nitro request, on foot it runs.
      if(this.rollHit?.air){
        // Continue collision sweeps without throttle or steering in the air.
        // Friction from the side and roof touching down bleeds
        // speed without changing the direction of travel.
        const drag=Math.exp(-1.35*dt)
        this.speed*=drag;this.side*=drag
        advance(this,dt,.45)
      }else{
        const shoulder=this.sport?shoulderGrip(w,edge,d,this.x,this.z,this.yaw,this.model,this.speed,paved):undefined
        const prior=Math.abs(this.speed)
        const {turn,grip,blend,lateralForce,carry}=this.driveStep(dt,f,s,brake,wet,paved,grade,fast,shoulder)
        const service=this.borrowed?.bus?.service
        if(service?.destination?.open)this.speed=0
        else if((service?.unwired??0)>=1){
          const limit=Math.max(recoverySpeed,prior-dt*4)
          this.speed=clamp(this.speed,-limit,limit)
        }
        // Retain part of the old velocity across a turn. Rear grip recovers
        // gradually so releasing the handbrake doesn't snap the car straight.
        const rotation=this.clear(this.x,this.z,this.yaw+turn)?turn:0
        this.yaw+=rotation
        // Let the lateral impulse slide out even when the nose has stopped.
        const struck=!!this.rollHit||!!this.collisionSpin||this.impactDelay>0&&(this.impact?.kind==='car'||this.impact?.kind==='bus')
        const momentum=Math.hypot(this.speed,this.side)
        const limit=Math.max(Math.abs(this.speed)*(.68+1.1*carry),struck?Math.abs(this.side):0)
        const legacy=(this.side-this.speed*rotation*(.16+.84*carry))*Math.exp(-dt*grip*(struck?6:13-11*carry))
        const dynamic=this.side+dt*lateralForce-this.speed*rotation
        this.side=clamp(legacy+(dynamic-legacy)*blend,-limit,limit)
        // Turning only feeds side speed. Without this cap a held handbrake
        // would gain momentum from the spin itself.
        if(this.handbrake){
          const keep=momentum/Math.hypot(this.speed,this.side)
          if(keep<1){this.speed*=keep;this.side*=keep}
        }
        if(this.drift&&this.speed)this.speed*=Math.exp(-dt*2.2*Math.min(1,this.drift(this.x,this.z)))
        advance(this,dt,grip,s)
        if(this.impactDelay>0)this.cancelSlide()
        if(f&&x0===this.x&&z0===this.z&&yaw0===this.yaw)this.stepAside()
        // Only a fast sideways trip over an actual kerb can lever the
        // wheels up. Ignore road ends, bridge edges and open junctions.
        if(!this.bulk&&Math.abs(this.side)>10&&road?.len&&cell&&!road.r.bridge&&d>road.r.w*.5-1.5){
          const u=(road.b[0]-road.a[0])/road.len,v=(road.b[1]-road.a[1])/road.len
          const offset=(x0-road.a[0])*(-v)+(z0-road.a[1])*u
          const along=(x0-road.a[0])*u+(z0-road.a[1])*v
          const crossing=((this.z-z0)*u-(this.x-x0)*v)*Math.sign(offset)
          const gap=road.r.w*.5-.75-Math.abs(offset)
          if(gap>=0&&crossing>gap&&crossing>dt*8&&along>2&&along<road.len-2&&
            curbSides(road,[x0,z0],cell.edges,'impact')[offset>0?1:0]){
            tip(this,-this.side,13)
            this.side*=.55
          }
        }
      }
      this.roadContact.update(road,paved,cell,x0,z0,this.x-x0,this.z-z0,{
        yaw:this.yaw,world:w,dt,model:this.model,turn:this.yaw-yaw0
      })
    }else{
      // Pace by tread depth keeps the cadence even on differently sized steps.
      const run=this.passage?.run(this.x,this.z)
      const pace=run?run.f.tread*(fast?stairPace.run:stairPace.walk):fast?4.6:1.86
      const wade=this.drift&&!this.passage&&!this.roof&&!this.inClub?1-.55*Math.min(1,this.drift(this.x,this.z)/.8):1
      const factor=pace*wade*(this.pep>0?1.12:1)/Math.max(1,Math.hypot(f,s))
      const grounded=this.inClub||this.y<=this.footing()+.002
      // Momentum carries through the air, so steering mid-jump is softer.
      const accel=1-Math.exp(-dt*(grounded||this.passage?13:jumpFeel.airControl))
      this.speed+=(f*factor-this.speed)*accel;this.side+=(s*factor-this.side)*accel
      if(grounded){this.airJump=true;this.ledge=0}
      else this.ledge+=dt
      this.queued=press?jumpFeel.buffer:Math.max(0,this.queued-dt)
      const footing=grounded||this.ledge<jumpFeel.coyote&&this.vertical<=0
      if(footing&&(brake&&grounded&&!this.onPlay||this.queued>0)){
        this.vertical=jumpSpeed;this.queued=0;this.ledge=jumpFeel.coyote;this.rising=true
      }else if(press&&this.airJump&&!this.passage){
        // The air jump redirects: the body turns to the stick at once.
        this.vertical=jumpSpeed;this.airJump=false;this.queued=0;this.rising=true
        if(f||s){this.speed=f*factor;this.side=s*factor}
      }
      if(this.rising&&!brake){this.rising=false;this.vertical=Math.min(this.vertical,jumpFeel.release)}
      const dx=(this.speed*Math.sin(this.yaw)+this.side*Math.cos(this.yaw))*dt
      const dz=(-this.speed*Math.cos(this.yaw)+this.side*Math.sin(this.yaw))*dt
      if((dx||dz)&&this.free(this.x+dx,this.z+dz,false,this.yaw,true)){
        this.x+=dx;this.z+=dz
      }else if(dx||dz){
        // A jump into a fence goes over it. Aim with the stick, not with the
        // speed, which a slide along the fence has already bent.
        const airborne=this.vertical>0||!grounded
        if(airborne&&(f||s)){
          const pace=Math.max(1,Math.hypot(this.speed,this.side)),turn=this.yaw+Math.atan2(s,f)
          const u=pace*Math.sin(turn),v=-pace*Math.cos(turn)
          this.vault=this.mountPlay(u,v)??this.overFence(u,v)
          if(this.vault){this.climbOver(this.vault,dt);return}
        }
        if(this.free(this.x+dx,this.z,false,this.yaw,true))this.x+=dx
        else if(this.free(this.x,this.z+dz,false,this.yaw,true))this.z+=dz
      }
      if((f||s)&&x0===this.x&&z0===this.z)this.stepAside()
      if(grounded)walked=Math.hypot(this.x-x0,this.z-z0)
      // The club has a level floor above the terrain and no street exits.
      if(this.inClub){this.vertical=0;return}
      const next=this.passage||this.roof?undefined:mouthAt(this.x,this.z)
      if(next)this.passage=new Walkway(next,w.height)
      const step=this.passage?.sample(this.x,this.z)
      if(step){
        this.y=step.y;this.vertical=0;this.airJump=true
        this.belowStreet=this.y<w.height(this.x,this.z)-1.95
        return
      }
      this.passage=undefined;this.belowStreet=false
    }
    const floor=this.footing()
    // Keep a double jump below the slab so the next ground sample cannot
    // mistake a downstairs jump for an arrival on the upper landing.
    if(!this.drive&&!this.roof&&w.rooms?.size)for(const room of w.rooms.values()){
      const top=room.ceiling(this.x,this.z,floor)
      if(top!==undefined&&this.y>top-1.86){
        this.y=top-1.86;this.vertical=Math.min(this.vertical,0)
      }
    }
    // Feet follow a slope down. Falling after it instead leaves the walker in
    // the air on every hill, where steps go silent and the lens stops moving.
    if(walked&&this.vertical<=0&&this.y>floor&&this.y-floor<=walked*steepest){
      this.y=floor;this.vertical=0
    }
    const v=this.vertical
    const gravity=this.drive?1:v<-jumpFeel.hang?jumpFeel.fallGravity:brake&&Math.abs(v)<jumpFeel.hang&&this.y>floor?jumpFeel.hangGravity:1
    this.vertical=Math.max(-jumpFeel.maxFall,v-dt*9.81*gravity);this.y+=this.vertical*dt
    if(this.y<floor||this.drive){
      if(!this.drive&&this.vertical<-2.5)this.landed=-this.vertical
      this.vertical=0;this.y=floor
    }
    if(this.bank||x0!==this.x||z0!==this.z||this.drive&&yaw0!==this.yaw){
      const overWater=w.wet(this.x,this.z,this.y)&&!w.pierStep(this.x,this.z)
      const dx=1.17*Math.sin(this.yaw),dz=1.17*Math.cos(this.yaw)
      if(overWater||this.drive&&(w.wet(this.x+dx,this.z-dz,this.y)||w.wet(this.x-dx,this.z+dz,this.y))){
        if(!this.drive){
          if(this.y<=floor)this.enterWater(this.landed)
          return
        }
        this.bank??={x:x0,z:z0,y:y0,yaw:yaw0}
        if(overWater&&this.y<=floor){
          this.sinking=dt
          this.speed=this.side=this.steer=this.view=this.vertical=this.landed=0
        }
      }else this.bank=undefined
    }
  }
}
