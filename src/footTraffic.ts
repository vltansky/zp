import {checkApproach,notice,trafficLook,type Notice} from './trafficLook.ts'
import {contact,leap,makeWay,recover,type Reaction,type Vehicle} from './stumble.ts'
import {passing,approach} from './passing.ts'
import {firstStepPhase,pivotStep,type Pivot} from './pivot.ts'
import {bustle} from './bustle.ts'
import {giverPosts,givers} from './games/givers.ts'
import {curbTrade,type Post} from './curbPlan.ts'
import {crossingStarts} from './crossingStarts.ts'
import {Zebras,carryOn,mayCross,type Crosser} from './zebras.ts'
import {board,invite,maxShuttleScale,type Ride} from './boarding.ts'
import {boardingPoint,doors,exitPath,faceService,waitingPlaces,type BoardingPoint} from './platformAccess.ts'
import type {Guest,Motorist} from './traffic.ts'
import {device} from './deviceProfile.ts'
import {strides} from './stride.ts'
import {clearFootway} from './stopWalks.ts'
import {key,random,size,type World} from './geography.ts'
import {footPaths,sample,heading,advance,type FootEdge,type Step} from './footPaths.ts'
import type {Point} from './types.ts'
import type {Player} from './motion.ts'

type Observer=Pick<Player,'x'|'z'|'drive'|'yaw'>&{belowStreet?:boolean;y?:number;speed?:number;side?:number;trip?:Player['trip'];bulk?:Player['bulk']}
type Blocked=(x:number,z:number,r:number)=>boolean
export type Person=Step & {
  reaction?:Reaction
  notice?:Notice
  hurryUntil?:number
  // Seconds at the kerb, seconds held up on a crossing, and where the last
  // crossing ended.
  kerb?:number
  held?:number
  crossed?:number
  // Where they last stepped over to another pavement.
  turned?:number
  // Until then they turn a shoulder and slip past somebody who stands still.
  squeeze?:number
  // Metres walked at the last stop, and turns made without getting anywhere.
  halted?:number
  pacing?:number
  chat?:{partner:number;end:number;turn:number}
  pivot?:Pivot
  // A seller or a customer who stays at one spot.
  post?:Post
  starting?:boolean
  ride?:Ride
  seed:number;x:number;z:number;y:number;heading:number;speed:number
  stride:typeof strides[number]
  jersey?:number;garb?:number;lead?:number
  waited?:boolean;seated?:boolean;stop?:number;look?:number;waiting?:number;rest:number;phase:number;metres:number;pause:number;scale:number;blend:number;cruise:number
}
export const pedestrianLimit=device.pedestrians
// On the move new walkers start behind buildings or out of view, and in the
// open only this far away, where a person is a few pixels tall.
const openArrival=125,arrivalReach=140,retireAt=150
// Outside the view the limited crowd stays close to the player.
const asideArrival=80,retireAside=92
// A passenger may look anywhere.
function ahead(p:Observer,x:number,z:number){
  if(p.trip)return true
  const dx=x-p.x,dz=z-p.z,dot=dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)
  return dot>0&&dot*dot>(dx*dx+dz*dz)*.25
}
// Walkers per mapped station. Yards, trails and paths keep their quiet pace.
const crowding=(e:FootEdge)=>e.source==='verge'?3:e.source==='courtyard'||e.source==='subway'||e.r.type==='path'?1:2
function nearPlayer(p:Observer,x:number,z:number,y?:number){
  if(p.trip)return false
  if(y===undefined?p.belowStreet:p.y!==undefined&&Math.abs(y-p.y)>1.85)return false
  const dx=x-p.x,dz=z-p.z
  if(!p.drive)return dx*dx+dz*dz<(y===undefined ? .96 : .75**2)
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const half=p.bulk?p.bulk.half+.15:1.45,t=Math.max(-half,Math.min(half,dx*s-dz*c))
  return (dx-t*s)**2+(dz+t*c)**2<(p.bulk?(p.bulk.radius+.68)**2:2.6)
}
// Quiet streets keep a third of the mapped stations and none of the extra
// walkers. Both grow towards the busy places, see bustle.ts.
const present=(seed:number,extra:boolean,busy:number)=>(Math.imul(seed^(seed>>>15),0x2c1b3c6d)>>>0)/2**32<(extra?busy**1.5:.36+.64*busy)
// Where each walker last had the ground around it checked.
const surveyed=new WeakMap<Person,{x:number;z:number;open:boolean}>()
export function standing(world:World,post:Post,step:Step={edge:post.edge,at:0,sign:1}):Person{
  const {seed,x,z}=post,rnd=random(seed)
  return {...step,post,seed,x,z,y:world.ground(x,z),heading:post.heading,speed:0,phase:rnd(),rest:rnd(),
    metres:0,pause:0,scale:.9+rnd()*.12,blend:0,cruise:1.1,stride:strides[1]}
}
export class FootTraffic{
  seconds=0
  private tick=0
  private previousSpeed?:number
  people:Person[]=[]
  // People a running game stages itself. The crowd draws them first, but
  // nothing here moves, retires or shares them with other players.
  readonly cast:Person[]=[]
  guests:readonly Guest[]=[]
  private world:World
  private blocked:Blocked
  private platforms=new Map<number,BoardingPoint>()
  private cars:()=>readonly Motorist[]
  private served:BoardingPoint[]
  private crossings:ReturnType<typeof crossingStarts>
  private zebras:Zebras
  // People on the painted crossings. Drivers read this and stop.
  readonly crossers:Crosser[]=[]
  private others:{x:number;z:number;u:number;v:number;speed:number;reach:number}[]=[]
  private last:Point=[0,0]
  private observer:Observer={x:0,z:0,drive:false,yaw:0}
  constructor(world:World,blocked:Blocked=()=>false,cars:()=>readonly Motorist[]=()=>[],served?:ReadonlyMap<number,unknown>){
    this.cars=cars
    this.crossings=crossingStarts(world)
    this.world=world;this.blocked=blocked
    this.zebras=new Zebras(world,(x,z,r)=>this.blocked(x,z,r))
    for(const c of world.cells.values())for(const s of c.details){
      if(s.kind!=='bus_stop'||s.angle===undefined)continue
      const stop=boardingPoint(world,s)
      this.platforms.set(stop.id,stop)
    }
    this.served=[...this.platforms.values()].filter(stop=>served?.has(stop.id))
  }
  get ground(){return this.world.ground}
  reset(p:Observer){
    this.seconds=0
    this.previousSpeed=undefined
    for(const w of this.people)if(w.ride?.phase==='approach'||w.ride?.phase==='climb')w.ride.car.service!.entering=undefined
    this.people=[]
    this.crossers.length=0
    this.populate(p,true)
  }
  private clear(x:number,z:number,who?:Person,edge=who?.edge){
    const step=edge?.crossing?.sample(x,z)
    const floor=step?.y,people=this.people
    const apart=who?.squeeze!==undefined&&who.squeeze>this.seconds?.565**2:.6889
    for(let i=0,n=people.length;i<n;i++){
      const w=people[i],dx=x-w.x,dx2=dx*dx
      if(dx2>=.6889)continue
      const dz=z-w.z
      // People leaving the underpass keep their full room.
      if(dx2+dz*dz<(w.edge.crossing?.6889:edge?.zebra&&w.edge.zebra?.565**2:apart)&&w!==who&&
        (!step&&!w.edge.crossing||Math.abs((floor??this.world.ground(x,z))-w.y)<1.85))return false
    }
    // The mapped entrance occupies a solid surface footprint. Its
    // walkable lip, like Player.free, still checks props outside the roof.
    if(edge?.zebra)return this.unblocked(x,z)
    if(who?.edge.fromDoor)return !this.blocked(x,z,.31)&&!this.world.wall(x,z,.31)&&!this.world.wet(x,z)
    if(step)return !step.top||!this.blocked(x,z,.35)
    return !this.blocked(x,z,.35)&&this.footway(x,z,who)
  }
  // Somebody who stays leaves the middle of the pavement to the others.
  private standAside(w:Person,dt:number){
    const [cx,cz]=sample(w),a=heading(w),fx=Math.sin(a),fz=Math.cos(a)
    const offset=(w.x-cx)*fz-(w.z-cz)*fx,room=Math.min(1.05,w.edge.r.w/2-.31)
    const side=Math.abs(offset)>.02?Math.sign(offset):w.seed&1?1:-1
    const step=Math.min(dt*.55,room-Math.abs(offset)),x=w.x+side*step*fz,z=w.z-side*step*fx
    if(step>.001&&!this.near(x,z)&&this.clear(x,z,w)){
      const y=this.world.ground(x,z)
      if(Math.abs(y-w.y)<.1){
        w.x=x;w.y=y;w.z=z
        w.phase+=step/w.scale
        w.blend=Math.min(.4,w.blend+dt*3)
        return
      }
    }
    w.blend=Math.max(0,w.blend-dt*4)
  }
  private queued(w:Person){
    const a=heading(w),s=Math.sin(a),c=Math.cos(a)
    for(const o of this.people)if(o!==w&&o.edge.zebra&&o.sign===w.sign){
      const dx=o.x-w.x,dz=o.z-w.z
      if(dx*dx+dz*dz<1&&dx*s+dz*c>0&&Math.cos(heading(o)-a)>0)return true
    }
    return false
  }
  private crowded(x:number,z:number,w:Person){
    for(const o of this.people)if(o!==w&&(o.x-x)**2+(o.z-z)**2<.6889&&Math.abs(o.y-w.y)<1.85)return true
    return false
  }
  // Walls and kerbs never move. When nothing permanent stands within half a
  // metre more than a walker needs, the next half metre only checks for water.
  private footway(x:number,z:number,who?:Person){
    if(!who)return clearFootway(this.world,x,z)
    let last=surveyed.get(who)
    if(!last){
      last={x,z,open:clearFootway(this.world,x,z,.5)}
      surveyed.set(who,last)
    }else if((x-last.x)**2+(z-last.z)**2>=.25){
      last.x=x;last.z=z;last.open=clearFootway(this.world,x,z,.5)
    }
    return last.open?!this.world.wet(x,z):clearFootway(this.world,x,z)
  }
  // Whether a new walker ahead would appear out of nowhere, with no
  // building between them and the observer.
  private exposed(p:Observer,x:number,z:number){
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
    for(let s=6;s<d-3;s+=4)if(this.world.wall(p.x+dx*s/d,p.z+dz*s/d,.3))return false
    return true
  }
  private populate(p:Observer,initial:boolean){
    const first=this.people.length,min=initial?7:50
    this.last[0]=p.x;this.last[1]=p.z
    this.zebras.around(p.x,p.z,initial?118:arrivalReach)
    if(initial)this.zebras.plan(true)
    const starts:{step:Step;seed:number;d:number;x:number;z:number;jersey?:number;seated?:boolean;face?:number;look?:number;stop?:BoardingPoint;post?:Post}[]=[]
    const radius=initial?118:arrivalReach
    const paths=footPaths(this.world,this.last,radius),tight:Point[]=[]
    for(const {step,seed} of this.crossings){
      const [x,z]=sample(step),d=Math.hypot(x-p.x,z-p.z)
      tight.push([x,z])
      if(d>=min&&d<=radius)starts.push({step,seed,x,z,d})
    }
    for(let i=Math.floor((p.x-radius)/size);i<=Math.floor((p.x+radius)/size);i++){
      for(let j=Math.floor((p.z-radius)/size);j<=Math.floor((p.z+radius)/size);j++){
        const cell=this.world.cells.get(key(i,j))
        if(cell)for(const post of [...giverPosts(cell),...curbTrade(this.world,cell).posts]){
          const {x,z,seed,edge}=post,d=Math.hypot(x-p.x,z-p.z)
          if(d>=(initial?2.2:min)&&d<=radius&&!post.stall?.taken)starts.push({step:{edge,at:0,sign:1},seed,x,z,d,face:post.heading,post})
        }
      }
    }
    for(const stop of this.platforms.values()){
      const [x,z]=stop.detail.p[0]
      if(Math.hypot(x-p.x,z-p.z)>radius)continue
      tight.push([x,z])
      // On arrival a seven-metre exclusion erases the queue at wide aprons.
      // Keep a standing rider near an open door, never refill near a moving player.
      const cars=this.cars()
      const boarding=initial&&!p.drive&&cars.some(c=>c.service?.atStop===stop.id&&!c.service.trolleybus&&c.service.door>=.999&&c.speed<=.01)
      for(const slot of waitingPlaces(this.world,stop,paths,cars,(x,z)=>this.clear(x,z))){
        const d=Math.hypot(slot.x-p.x,slot.z-p.z)
        if(d>=(boarding&&!slot.seated?3:min)&&d<=radius)starts.push({...slot,d})
      }
    }
    for(const edge of paths){
      if(edge.total<9)continue
      const r=edge.r
      const spacing=edge.source==='market'?11:edge.source==='promenade'?32:edge.source==='block'?54:edge.source==='verge'?77:edge.source==='courtyard'?42:
        r.type==='path'?110:r.type==='pedestrian'?21:r.footway==='sidewalk'?31:53
      const phase=random(r.id)()*spacing,fill=edge.source==='verge'&&edge.total<40?1:crowding(edge)
      // Seed by distance along the entire way. Additional OSM vertices
      // or an adjacent streamed cell must not multiply the population.
      for(let k=Math.ceil((edge.start-phase)/spacing)-(fill>1?1:0);;k++){
        const first=k*spacing+phase-edge.start
        if(first>=edge.len)break
        // Extra walkers fill the gaps between the original stations, so
        // those keep their places and identity.
        for(let n=0;n<fill;n++){
          const at=first+n*spacing/fill
          if(at<0)continue
          if(at>=edge.len)break
          const seed=(r.id^Math.imul(k,0x9e3779b9)^Math.imul(n,0x5bd1e995))>>>0
          const step={edge,at,sign:random(seed^271)()>.5?1:-1}
          const [x,z]=sample(step),d=Math.hypot(x-p.x,z-p.z)
          // Boarding queues and tunnel mouths need their free gap.
          if(n&&tight.some(([a,b])=>Math.abs(x-a)<22&&Math.abs(z-b)<22))continue
          if(d>=min&&d<=radius&&present(seed,n>0,bustle(this.world,x,z)))starts.push({step,seed,d,x,z})
        }
      }
    }
    // Some are already on their way over the road.
    for(const {first,id} of this.zebras.routes){
      const {edge}=first,[x,z]=edge.a,d=Math.hypot(x-p.x,z-p.z)
      if(d>=min&&d<=radius&&present(id,false,bustle(this.world,x,z)))starts.push({step:{...first},seed:id,x,z,d})
    }
    // Preserve subway demand. Give passengers the departure distance
    // plus one person's clearance before nearby walkers fill that space.
    // This changes order only, never the cap or collision constraints.
    const rank=(s:typeof starts[number])=>s.post?.named?-1:s.step.edge.crossing ? s.d*.23 : s.post ? s.d*.5 : s.stop ? s.d-3.4 : s.d
    // Someone with a task must be there when the player arrives, so walkers
    // leave places free for them a little before they come into range.
    const room=pedestrianLimit-givers.filter(g=>Math.hypot(g.p[0]-p.x,g.p[1]-p.z)<220&&!this.people.some(w=>w.seed===g.seed)).length
    starts.sort((a,b)=>rank(a)-rank(b)||a.seed-b.seed)
    for(const {step,seed,x,z,d,face,stop,look,seated,jersey,post} of starts){
      if(this.people.length>=(post?.named?pedestrianLimit:room))break
      if(!initial&&(ahead(p,x,z)?d<openArrival&&this.exposed(p,x,z):d>asideArrival))continue
      if(post){
        // Kiosk customers are optional. The pavement plan cannot see props
        // added by the loaded district. Keep named hosts and vendors at their posts.
        if(!post.named&&!post.stall&&this.blocked(x,z,.35))continue
        if(this.people.some(w=>w.seed===seed||(x-w.x)**2+(z-w.z)**2<.7**2))continue
        this.people.push(standing(this.world,post,step))
        continue
      }
      if(this.people.some(w=>w.seed===seed||(x-w.x)**2+(z-w.z)**2<(face===undefined?4.5:1.18)**2)||!this.clear(x,z,undefined,step.edge))continue
      const rnd=random(seed^9517)
      // Select once from steady pace. Re-selecting while braking or
      // pivoting jumps to a different foot position mid-cycle.
      const phase=rnd(),height=.91+rnd()*.148,cruise=1.03+rnd()*.54
      const rider=stop&&this.served.includes(stop)&&!seated
      const scale=seated||step.edge.crossing?1:rider?Math.min(maxShuttleScale,height):height
      const stride=strides[cruise/scale<1.2?2:cruise/scale<1.47?1:0]
      const w:Person={...step,seed,x,z,y:step.edge.crossing?.sample(x,z)?.y??this.world.ground(x,z),heading:heading(step),
        speed:0,phase,rest:random(seed^3781)(),metres:0,pause:0,scale,blend:1,cruise,stride}
      // Reject slivers of footway trapped between parked cars or railings.
      for(let n=0;n<2;n++){
        const ahead=advance(this.world,w,2.5)
        if(ahead&&this.clear(...sample(ahead),undefined,ahead.edge)){
          w.heading=face??heading(w)
          if(face===undefined)w.speed=w.cruise
          else {
            w.jersey=jersey
            w.stop=stop!.id;w.look=look;w.seated=seated
            // Allow a full dispatch interval plus the drive from upstream.
            w.waiting=seated?16+rnd()*9:rider?65+rnd()*20:7+rnd()*11
            w.blend=0
          }
          this.people.push(w)
          break
        }
        if(w.edge.access)break
        w.sign*=-1
      }
    }
    this.pairWalkers(first,p,min)
  }
  // Only rearrange newly spawned walkers. Retain the queue, crossing
  // demand, collision radius and existing instance budget.
  private pairWalkers(first:number,p:Observer,min:number){
    let slots=4-this.people.filter(w=>w.chat).length
    if(slots<2)return
    const free=this.people.slice(first).filter(w=>!w.waiting&&!w.post&&!w.edge.crossing&&!w.edge.access&&!w.edge.fromDoor)
    const others=free.slice().reverse()
    for(const w of free){
      const {edge,at}=w
      if(slots<2||free.length<2)break
      if(w.chat||edge.r.w<2.7||edge.source&&edge.source!=='market'||at<4||edge.len-at<4)continue
      const partner=others.find(o=>o!==w&&!o.chat)
      if(!partner)break
      // A metre of open space beside both people lets others pass.
      // Check both departures before asking them to stand face to face.
      const sign=w.sign,step={edge,at:at-sign*1.32,sign:-sign}
      const [x,z]=sample(step),y=this.world.ground(x,z)
      if(Math.hypot(x-p.x,z-p.z)<min||Math.abs(y-w.y)>.13||!this.clear(x,z,partner,edge))continue
      const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
      if(!this.clear(x-sign*u*2.4,z-sign*v*2.4,partner,edge))continue
      if(![-1,1].some(k=>this.clear(x+v*k,z-u*k,partner,edge)&&this.clear(w.x+v*k,w.z-u*k,partner,edge)))continue
      Object.assign(partner,step,{x,y,z})
      const end=this.seconds+11+(w.seed%11)
      for(const a of [w,partner]){
        const turn=a.sign*.26
        a.chat={partner:a===w?partner.seed:w.seed,end:end+(a===w?0:.65),turn}
        a.speed=a.blend=0
        a.heading=heading(a)+Math.PI-turn
        a.lead=turn
      }
      slots-=2
    }
  }
  // Refill a platform from passing foot traffic without spawning anyone
  // in view. Stay on the current path so a missed ride can resume it.
  private joinQueue(w:Person){
    if(w.waited||w.ride||w.reaction||w.waiting||w.pivot||w.starting||w.speed<.8||
      w.edge.access||w.edge.crossing||w.scale>maxShuttleScale)return
    for(const stop of this.served){
      const [x,z]=stop.detail.p[0],dx=w.x-x,dz=w.z-z
      if(dx*dx+dz*dz>16)continue
      const depth=dz*Math.cos(stop.angle)-dx*Math.sin(stop.angle)
      if(depth<.25||depth>stop.kerb-.75)continue
      let queued=false
      for(let i=0;i<this.people.length;i++){
        const o=this.people[i]
        if(o.stop===stop.id&&!o.seated){queued=true;break}
      }
      if(queued)continue
      w.stop=stop.id;w.look=-stop.angle;w.waiting=65+w.seed%20
      w.speed=w.blend=0
      break
    }
  }
  scatter(x:number,y:number,z:number){
    for(const w of this.people){
      if(w.post||w.ride||w.reaction||w.edge.crossing||w.edge.access||Math.abs(w.y-y)>2)continue
      const dx=w.x-x,dz=w.z-z,a=heading(w)
      if(dx*dx+dz*dz>49)continue
      if(dx*Math.sin(a)+dz*Math.cos(a)<0)w.sign*=-1
      w.hurryUntil=this.seconds+2.4
      w.pause=0;w.waiting=undefined;w.seated=false;w.chat=undefined;w.stop=undefined;w.look=undefined;w.waited=true
    }
  }
  horn(p:Observer){
    for(const w of this.people){
      notice(w,p,this.seconds,true)
      makeWay(w,p,(x,z,w)=>this.landingImpl(x,z,w))
      // On a crossing they finish it at a run.
      const dx=w.x-p.x,dz=w.z-p.z
      if(w.edge.gate&&w.at>0&&dx*dx+dz*dz<16*16&&dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)>0)w.hurryUntil=this.seconds+3
    }
  }
  vehicleContact(p:Vehicle,x:number,z:number,r:number,y:number){
    return contact(this.people,p,x,z,r,y)
  }
  obstacle(x:number,z:number,r:number,y?:number){
    // Every car asks this several times per step. Reject by plain distance.
    const reach=(r+.31)**2,people=this.people
    for(let i=0,n=people.length;i<n;i++){
      const w=people[i],dx=w.x-x,dx2=dx*dx
      if(dx2>=reach)continue
      const dz=w.z-z
      if(dx2+dz*dz<reach&&w.ride?.phase!=='aboard'&&
        (y===undefined?!w.edge.crossing||this.world.height(x,z)-w.y<1.85:Math.abs(y-w.y)<1.85))return true
    }
    return false
  }
  private near(x:number,z:number,y?:number){
    if(nearPlayer(this.observer,x,z,y))return true
    const guests=this.guests
    for(let i=0;i<guests.length;i++)if(nearPlayer(guests[i],x,z,y))return true
    return false
  }
  private unblocked(x:number,z:number){
    return !this.blocked(x,z,.31)&&!this.world.wall(x,z,.31)&&!this.world.wet(x,z)
  }
  private landingImpl(x:number,z:number,w:Person){
    if(!this.unblocked(x,z))return false
    const people=this.people
    for(let i=0;i<people.length;i++){
      const o=people[i]
      if(o!==w&&(o.x-x)**2+(o.z-z)**2<.72**2)return false
    }
    return true
  }
  private occupied?:(x:number,z:number)=>boolean
  private landing?:(x:number,z:number,w:Person)=>boolean
  private free?:(x:number,z:number,w:Person)=>boolean
  private alight?:(id:number,door:Point,car:Motorist,w:Person)=>ReturnType<typeof exitPath>
  private alightImpl(id:number,door:Point,car:Motorist,w:Person){
    const stop=this.platforms.get(id)
    if(!stop)return
    const clear=(x:number,z:number)=>!this.near(x,z)&&!this.blocked(x,z,.35)&&clearFootway(this.world,x,z)
    const paths=footPaths(this.world,door,18),sign=w.seed%2?1:-1
    // Keep the doorstep clear. Further along, a moving pedestrian
    // can be followed once the rider reaches the pavement.
    const footway=(x:number,z:number)=>{
      if(!clear(x,z))return false
      const people=this.people
      for(let i=0;i<people.length;i++){
        const o=people[i]
        if(o.speed<.1&&(o.x-x)**2+(o.z-z)**2<.83**2)return false
      }
      return true
    }
    const step=exitPath(this.world,stop,paths,door,car,(x,z)=>this.free!(x,z,w),footway,sign)
    if(step)return step
    // A queue can plug the only way past a narrow shelter. If the way
    // is open without it, whoever stands there walks on, and the rider
    // tries again.
    const plug=this.people.filter(o=>o.stop===id&&o.waiting&&!o.seated&&!o.ride)
    const others=this.people.filter(o=>o!==w&&!plug.includes(o))
    const around=(r:number)=>(x:number,z:number)=>!others.some(o=>(o.x-x)**2+(o.z-z)**2<r*r)
    const past=around(.72),wide=around(.83)
    if(plug.length&&exitPath(this.world,stop,paths,door,car,
      (x,z)=>!this.near(x,z)&&this.unblocked(x,z)&&past(x,z),(x,z)=>clear(x,z)&&wide(x,z),sign)){
      plug.sort((a,b)=>Math.hypot(a.x-door[0],a.z-door[1])-Math.hypot(b.x-door[0],b.z-door[1]))
      // The driver allows for the delay. Each queuer moves only once.
      if(plug[0].waiting!>.01){plug[0].waiting=.01;car.service!.remaining+=2}
    }
  }
  // Somebody at the kerb of a painted crossing looks both ways and waits for
  // the light, or for the drivers to stop. After a few seconds they show that
  // they mean to cross, and drivers who can stop easily do.
  private atKerb(w:Person,cars:readonly Motorist[],dt:number){
    const e=w.edge,gate=e.gate!
    if(w.kerb===undefined)w.kerb=0
    w.kerb+=dt
    const patience=1.4+(w.seed>>>9)%5*.7
    if(w.kerb>.5+(w.seed%7)*.1&&mayCross(this.world,gate,cars,this.others)){
      w.kerb=undefined
      return false
    }
    w.speed=0
    w.blend=Math.max(0,w.blend-dt*4)
    const glance=Math.sin(w.kerb*1.7+w.seed%6)
    w.lead=(w.lead??0)+Math.sign(glance)*Math.min(.75,Math.abs(glance)*1.6)*(1-Math.exp(-dt*8))
    if(!gate.lights.length&&w.kerb>patience)this.crossers.push({x:w.x,z:w.z,
      u:(e.b[0]-e.a[0])/e.len,v:(e.b[1]-e.a[1])/e.len,left:e.len,waiting:true})
    // Nobody lets them through: walk on along the street instead.
    if(w.kerb>70&&e.back){
      Object.assign(w,e.back)
      w.kerb=undefined
    }
    return true
  }
  // Leave the pavement for a crossing met on the way.
  private takeCrossing(w:Person,before:number,offset:number){
    if(Math.abs(offset)>.6||w.edge.access||w.metres<(w.crossed??-15)+15)return
    const exits=this.zebras.at(w.edge)
    if(!exits)return
    for(const exit of exits){
      const {at,first,id}=exit
      if((at-before)*(at-w.at)>0)continue
      if((Math.imul(w.seed^id^Math.floor(w.metres/40),0x2c1b3c6d)>>>0)/2**32>.8||!this.zebras.open(exit))continue
      // Set off from where they are, which is seldom the middle of the path.
      const {b}=first.edge,a:Point=[w.x,w.z],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(len<.05)return
      w.edge={...first.edge,a,len,total:len}
      w.at=0;w.sign=1
      return
    }
  }
  frame(p:Observer,dt:number,wet=false){
    if(dt<=0)return
    if(!this.free){
      this.tick??=0
      this.occupied=(x,z)=>this.near(x,z)
      this.landing=(x,z,w)=>this.landingImpl(x,z,w)
      this.free=(x,z,w)=>!this.near(x,z)&&this.landingImpl(x,z,w)
      this.alight=(id,door,car,w)=>this.alightImpl(id,door,car,w)
    }
    this.seconds+=dt
    this.observer=p
    // One sample per frame. The player object mutates in place between
    // frames, so retain a number and discard it on arrival or leaving a car.
    const speedNow=p.drive?Math.hypot(p.speed??0,p.side??0):undefined
    const vehicle=approach(p,speedNow,this.previousSpeed,dt)
    this.previousSpeed=speedNow
    const cars=this.cars()
    this.crossers.length=this.others.length=0
    if(speedNow!==undefined&&!p.belowStreet){
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw),f=p.speed??0,k=p.side??0,v=speedNow||1
      this.others.push({x:p.x,z:p.z,u:(f*s+k*c)/v,v:(k*s-f*c)/v,speed:speedNow,reach:2.3})
    }
    // The wire carries no speed for other players, so assume they are moving.
    for(const g of this.guests)if(g.drive)this.others.push({x:g.x,z:g.z,u:Math.sin(g.yaw),v:-Math.cos(g.yaw),speed:8,reach:2.3})
    this.zebras.plan()
    // Passengers still inside stream out with the vehicle.
    // Never reinsert that actor at the old platform as the camera moves.
    let staleRide=false
    for(let i=0;i<this.people.length;i++){
      const w=this.people[i]
      if(w.ride&&!cars.includes(w.ride.car)){staleRide=true;break}
    }
    if(staleRide){
      this.people=this.people.filter(w=>{
        const {ride}=w
        if(!ride||cars.includes(ride.car))return true
        if(ride.phase!=='approach')return false
        // Their bus left without them. Whoever was still outside waits on.
        w.ride=undefined;w.stop=ride.stop;w.look=ride.look;w.waiting=Math.max(8,ride.waiting);w.speed=w.blend=0
        return true
      })
    }
    // Refill at the edge of the walking area. Let people behind the
    // player retire sooner so a long drive cannot empty the next block.
    if((p.x-this.last[0])**2+(p.z-this.last[1])**2>225){
      this.people=this.people.filter(w=>{
        if(w.ride)return true
        const lim=ahead(p,w.x,w.z)?retireAt:retireAside
        return (w.x-p.x)**2+(w.z-p.z)**2<lim*lim
      })
      this.populate(p,false)
    }
    // During impact the pedestrian begins inside the car's clearance.
    // Only the return and the normal boarding approach require a free gap.
    // Remote players block walkers like the local one, on foot or driving.
    if(Math.floor(this.seconds*2)!==Math.floor((this.seconds-dt)*2)){
      for(const w of this.people)this.joinQueue(w)
    }
    invite(cars,this.people,this.world,this.free!,dt,this.alight!)
    const step=dt,even=this.tick++&1,people=this.people
    for(let pi=0;pi<people.length;pi++){
      const w=people[pi]
      dt=step
      // Beyond 45 m a walker moves on every other frame by twice as much.
      // Long frames keep single steps, so nobody jumps past an obstacle.
      if(step<.045&&!w.ride&&!w.reaction&&(w.x-p.x)**2+(w.z-p.z)**2>45**2){
        if((w.seed&1)===even)continue
        dt=step*2
      }
      // The walk is driven by distance. Advance weight shifts separately
      // in simulation time so pausing and reference shots remain exact.
      if(w.blend<1)w.rest=(w.rest+dt/(5.7+(w.seed%24)*.112))%1
      // Let the shoulders catch up with the head. Ease back to neutral
      // before mounting a vehicle instead of snapping to the boarding pose.
      if(w.lead)w.lead*=Math.exp(-dt*8)
      if(vehicle)leap(w,p,vehicle,this.landing!)
      const look=trafficLook(w,p,this.seconds)
      if(w.chat){
        const {partner,end,turn}=w.chat
        let chatting=false
        if(!w.reaction&&this.seconds<end){
          for(let j=0;j<people.length;j++){
            const o=people[j]
            if(o.seed===partner&&!o.reaction&&(w.x-o.x)**2+(w.z-o.z)**2<3.0625){chatting=true;break}
          }
        }
        if(chatting){
          const aside=(this.seconds+(w.seed%37)*.13)%5.3<.85
          w.lead=(w.lead??0)+(look??(aside?-turn:turn))*(1-Math.exp(-dt*8))
          continue
        }
        w.chat=undefined
      }
      if(w.reaction){recover(w,this.world,dt,this.landing!,this.occupied!);continue}
      if(w.ride){board(w,this.world,dt,this.free!);continue}
      if(w.post){
        // Face the counter again after a bump. Greet whoever walks up.
        const a=w.post.heading-w.heading,dx=p.x-w.x,dz=p.z-w.z
        w.heading+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*4))
        w.blend=Math.max(0,w.blend-dt*4)
        const side=Math.atan2(dx,dz)-w.heading,turn=Math.atan2(Math.sin(side),Math.cos(side))
        const greet=!p.drive&&dx*dx+dz*dz<20&&Math.abs(turn)<1.4?turn*.6:look??0
        w.lead=(w.lead??0)+greet*(1-Math.exp(-dt*8))
        continue
      }
      if(w.waiting!==undefined){
        w.waiting-=dt
        if(w.waiting>0){
          if(w.seated){
            if(look!==undefined)w.lead=(w.lead??0)+look*(1-Math.exp(-dt*8))
            continue
          }
          const stop=this.platforms.get(w.stop!)!
          const open=doors(stop,cars)
          const target=faceService(stop,w.x,w.z,open,w.look!)
          const diff=target-w.heading
          const angle=Math.atan2(Math.sin(diff),Math.cos(diff))
          // Once a vehicle is at this stop, watch its doors even while
          // they close. Only scan upstream when the berth is empty.
          let served=open.length>0
          if(!served)for(let j=0;j<cars.length;j++){
            if(cars[j].service?.atStop===stop.id){served=true;break}
          }
          const head=served||Math.abs(angle)>.08?Math.max(-.46,Math.min(.46,angle*.71)):look??checkApproach(w)
          w.lead=(w.lead??0)+head*(1-Math.exp(-dt*8))
          w.heading+=angle*(1-Math.exp(-dt*2.5))
          continue
        }
        if(w.seated){w.seated=false;w.rest=0}
        w.waited=true;w.waiting=undefined;w.stop=undefined;w.look=undefined
      }
      const a=heading(w)-w.heading
      const angle=Math.atan2(Math.sin(a),Math.cos(a))
      if(pivotStep(w,angle,dt))continue
      const turn=Math.sign(angle)*Math.min(Math.abs(angle)*(1-Math.exp(-dt*8)),dt*3.4)
      if(look!==undefined&&Math.abs(angle)<.35){
        w.lead=(w.lead??0)+look*(1-Math.exp(-dt*8))
      }else if(w.pause<=0&&Math.abs(angle)>.025){
        w.lead=(w.lead??0)+Math.max(-.41,Math.min(.41,angle*.57))*(1-Math.exp(-dt*8))
      }
      w.heading+=turn
      if(w.pause>0){
        w.pause-=dt
        if(w.pause>4&&!w.edge.crossing&&!w.edge.access)this.standAside(w,dt)
        if(w.pause>4)w.lead=(w.lead??0)+(look??checkApproach({waiting:w.pause,seed:w.seed}))*(1-Math.exp(-dt*8))
        // Carry on when the way has cleared. Turn back only if it has not.
        if(w.pause<=0&&!w.edge.crossing&&!w.edge.zebra){
          const on=advance(this.world,w,.45)
          if(w.metres-(w.halted??-9)<.6||!on||on.edge.zebra||this.near(...sample(on))||!this.clear(...sample(on),w))w.sign*=-1
          w.halted=w.metres
        }
      }else if(Math.cos(a)<=.76){
        // Pivot with short steps, without adding distance to the path.
        w.speed=0
        w.starting=false
        w.phase+=Math.abs(turn)*.24
        w.blend=Math.min(.45,w.blend+dt*3)
        continue
      }else{
        const gate=w.edge.gate
        if(gate){
          if(w.at===0&&w.sign===1){
            if(this.atKerb(w,cars,dt))continue
          }
          const e=w.edge
          this.crossers.push({x:w.x,z:w.z,u:(e.b[0]-e.a[0])/e.len*w.sign,v:(e.b[1]-e.a[1])/e.len*w.sign,
            left:w.sign===1?e.len-w.at:w.at,waiting:false})
        }
        const crossing=w.edge.crossing
        const run=crossing?.run(w.x,w.z)
        const pace=run?run.f.tread*(1.6+w.cruise*.44):(w.hurryUntil??0)>this.seconds?3.3:(gate?Math.max(1.25,w.cruise):w.cruise)*(wet?1.22:1)
        const desired=Math.min(pace,w.speed+dt*2.1)
        const steer=passing(w,people,p,desired,dt,vehicle,(w.squeeze??0)>this.seconds?.63:1.02)
        const speed=steer?.speed??desired
        const next=advance(this.world,w,steer?.forward??speed*dt)
        const back=w.sign===-1?w.edge.back:undefined
        if(back&&!back.edge.access&&next?.edge===back.edge){
          // Back on the pavement they left, wherever across it that was.
          w.edge=back.edge;w.at=back.at;w.sign=back.sign
          continue
        }
        let x=w.x,z=w.z
        if(next){
          // Stop exactly at the kerb.
          if(next.edge.gate&&next.edge!==w.edge&&next.sign===1)next.at=0
          const e=next.edge
          x=e.a[0]+(e.b[0]-e.a[0])*next.at/e.len
          z=e.a[1]+(e.b[1]-e.a[1])*next.at/e.len
        }
        if(steer&&next?.edge===w.edge){
          x+=steer.offset*steer.fz
          z-=steer.offset*steer.fx
        }
        const level=crossing?.sample(x,z)
        // An overhead car must not stop the walker after it was correctly
        // excluded from the near-miss prediction.
        const height=crossing?level?.y??w.y:p.drive&&!p.belowStreet?w.y:undefined
        if(next&&!this.near(x,z,height)&&this.clear(x,z,w,next.edge.zebra?next.edge:w.edge)){
          const y=level?.y??this.world.ground(x,z)
          if(Math.abs(y-w.y)<.19){
            // The right ankle rests 3 cm behind the origin. Match that
            // point before advancing the next walking cycle, even after
            // a long pause that interrupted the previous swing.
            if(!w.blend&&!crossing){
              w.phase=firstStepPhase(w.stride.length)*w.stride.length
              w.starting=true
            }
            // A larger evasive turn replaces the path correction. Adding
            // both can trip the pivot threshold and freeze a moving walker.
            if(steer?.evading)w.heading+=(angle+steer.turn)*(1-Math.exp(-dt*17))-turn
            else if(steer)w.heading+=steer.turn*(1-Math.exp(-dt*8))
            const same=next.edge===w.edge,before=w.at
            if(w.edge.zebra){
              w.held=0
              if(!next.edge.zebra)w.crossed=w.metres
            }
            w.edge=next.edge;w.at=next.at;w.sign=next.sign
            w.x=x;w.y=y;w.z=z;w.speed=speed
            w.metres+=speed*dt
            w.phase+=speed*dt/w.scale
            if(w.starting&&(w.phase>=.75*w.stride.length||crossing))w.starting=false
            w.blend=Math.min(1,w.blend+dt*4)
            if(same)this.takeCrossing(w,before,steer?.offset??0)
            continue
          }
        }
        if(w.edge.zebra){
          // Wait for whoever is in the way. Go back after a while.
          // A queue at the light is no reason to leave.
          if(w.edge.gate&&w.at>0||!this.queued(w))w.held=(w.held??0)+dt
          if(w.held!>5+w.seed%4){
            w.held=0;w.sign*=-1
            if(this.blocked(x,z,.31)&&!cars.some(c=>Math.abs(c.x-x)<7&&Math.abs(c.z-z)<7))this.zebras.again(w.edge)
          }
          w.speed=0
          w.blend=Math.max(0,w.blend-dt*4)
          continue
        }
        // Round the corner onto the next pavement rather than back again.
        if(!w.edge.access&&!crossing&&!w.edge.fromDoor&&w.metres>(w.turned??-9)+9&&(!next||!clearFootway(this.world,x,z))){
          const on=carryOn(this.world,w)
          if(on){
            w.turned=w.metres
            w.edge=on.edge;w.at=on.at;w.sign=on.sign
            continue
          }
        }
        // Give a waiting passenger ahead time to leave the queue. A
        // normal obstacle pause reverses direction, sending both back
        // through the shelter instead of following each other out.
        let queue=false
        if(w.edge.access&&w.sign===1&&next){
          const aw=heading(w),sw=Math.sin(aw),cw=Math.cos(aw)
          for(let j=0;j<people.length;j++){
            const o=people[j]
            if(o===w||!o.edge.access||o.sign!==1||Math.abs(o.y-w.y)>=1.85||
              (o.x-x)**2+(o.z-z)**2>=.83**2)continue
            // Project onto the same bisector for both walkers. Only the
            // one behind can yield, even when two approaches converge.
            const b=heading(o)
            if(Math.cos(b-aw)>.5&&(o.x-w.x)*(sw+Math.sin(b))+(o.z-w.z)*(cw+Math.cos(b))>0){queue=true;break}
          }
        }
        // The first time somebody is in the way, stop short and slip past.
        if(!queue&&!w.edge.fromDoor&&!steer?.evading&&!crossing&&(w.squeeze??-9)+6<this.seconds&&next&&this.crowded(x,z,w)){
          w.squeeze=this.seconds+3.5+(w.seed%8)*.1
          w.speed*=.5
          continue
        }
        if(!queue&&!w.edge.fromDoor&&!steer?.evading){
          w.pause=crossing ? .18 : .5+(w.seed%32)*.04
          // Nobody paces a short stretch of pavement up and down. After two
          // short legs they stay and look around for a while.
          if(!crossing){
            w.pacing=w.metres-(w.halted??-99)<22?(w.pacing??0)+1:0
            if(w.pacing>1&&!this.people.some(o=>o!==w&&o.speed<.1&&Math.abs(o.x-w.x)<4&&Math.abs(o.z-w.z)<4)){w.pacing=0;w.pause+=11+w.seed%19}
          }
        }
      }
      w.speed=0
      w.blend=Math.max(0,w.blend-dt*4)
    }
  }
}
