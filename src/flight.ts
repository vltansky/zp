import {openYard} from './khortytsia/plans/horseTheatre.ts'
import {clamp,distance,inside,isDrive,isRail,nearest,onDeck,type Cell,type Deck,type World} from './geography.ts'
import {damGap,solidGap,type Waterway} from './waterway.ts'
import {roofDeck,roofTop} from './roofTops.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {patches} from './woodland.ts'
import type {Building} from './types.ts'

// The player's helicopter and the air it moves in. Arcade rules: it holds its
// height with the stick released, slides out of turns and never enters a
// building, a bridge or a mast. Pure state, tested in qa/flight.spec.ts.
export type Stick={f:number;s:number;up:number}
// The main disc reaches 7.25 m. Walls stop the body with most of it clear,
// and the tail has a contact of its own.
const reach=6,tailAt=-7.2,tailReach=1.7,tailUp=1.4,tall=4.2
// Room the standing machine needs: distance ahead of the mast and radius.
// The widest disc holds the main wheels, the last ones the tail boom.
export const hull=[[2.4,.6],[1.1,1.2],[-.55,1.8],[-2.2,1],[-3.8,.5],[-5.4,.5],[-7,.6],[-8.2,.6]] as const
// Nose wheel and main wheels of helicopterModel.ts, ahead of and beside the mast.
const wheels=[[2.42,0],[-.55,-1.5],[-.55,1.5]] as const
// Steepest ground the wheels hold on, about 15 degrees.
const steepest=.27
// How far a descent with the stick released may drift to a free place.
const drift=18
export type Landing={y:number;pitch:number;roll:number;roof?:Deck}
// Powerhouse, gate piers and the portal cranes on the crest of the dam.
const damTop=84
// Hovering room over water, trees, roofs and uneven ground.
const hover=2.4
// A woodland sample marks a 4 m square with trees somewhere inside it, not a
// trunk. Half its diagonal covers the whole square. With the disc added it
// stays under the 10 m that clearing() looks across cell borders.
const patchReach=2*Math.SQRT2
export const ceiling=400

export class Airspace{
  readonly world:World
  private water:Waterway
  private tops=new Map<Building,{top:number;deck?:number}>()
  private crowns=new WeakMap<Cell,Float32Array>()
  // Street furniture and trunks of the streamed pages, supplied by the game.
  obstacle:(x:number,z:number,r:number)=>boolean
  // Cars, trams and people that are below right now.
  busy:(x:number,z:number,r:number)=>boolean=()=>false
  constructor(water:Waterway,obstacle:(x:number,z:number,r:number)=>boolean=()=>false){
    this.world=water.world;this.water=water;this.obstacle=obstacle
  }
  private top(b:Building){
    let t=this.tops.get(b)
    if(!t){
      const roof=roofTop(this.world,b),deck=roofDeck(b,roof)
      // A plain slab has nothing above it, so the machine may stand on it.
      this.tops.set(b,t={top:deck??roof.top,deck})
    }
    return t
  }
  // Highest roof within r of a point, or -Infinity. Walls are indexed by every
  // cell they cross with a small margin, so look at the cells under the disc.
  private roof(x:number,z:number,r:number){
    let top=-Infinity,last:Cell|undefined
    for(const dx of [-r,r])for(const dz of [-r,r]){
      const cell=this.world.near(x+dx,z+dz)
      if(cell===last)continue
      last=cell
      for(const b of cell.walls){
        if(openYard(b.id))continue
        const [a,c]=b.p[0]
        if(Math.abs(a-x)>260||Math.abs(c-z)>260)continue
        const y=this.top(b).top
        if(y>top&&touches(b,x,z,r))top=y
      }
    }
    return top
  }
  // The tallest thing under a body at height y that it could rest above, and
  // whether something at its own height is in the way.
  probe(x:number,y:number,z:number,r:number,high=tall){
    let floor=this.world.height(x,z),blocked=false
    const roof=this.roof(x,z,r)
    if(roof>y+.5)blocked=true
    else floor=Math.max(floor,roof)
    for(const s of this.water.nearSolids(x,z)){
      if(s.high<=floor||s.low>=y+high||solidGap(s,x,z)>=r)continue
      if(s.high>y+.5)blocked=true
      else floor=Math.max(floor,s.high)
    }
    if(damGap(x,z)<r+4){
      if(y<damTop-.5)blocked=true
      else floor=Math.max(floor,damTop)
    }
    return {floor,blocked}
  }
  // Position and clearance radius of every tree in a streamed page: measured
  // crowns by their width, woodland by the square it was sampled on.
  private trees(cell:Cell){
    let list=this.crowns.get(cell)
    if(!list){
      const rows:number[]=[]
      if(cell.crowns)for(const [x,z,,d] of decodeCrowns(cell.i,cell.j,cell.crowns))rows.push(x,z,d/2)
      if(cell.woodland)for(const [x,z] of patches(cell.i,cell.j,cell.woodland))rows.push(x,z,patchReach)
      this.crowns.set(cell,list=Float32Array.from(rows))
    }
    return list
  }
  // Whether and how the machine can stand here with this heading, coming down
  // from height y: a street, a yard between the trees, a slope or a flat roof.
  landing(x:number,z:number,yaw:number,y:number):Landing|undefined{
    const w=this.world,[l,t,r,b]=w.city.bounds,sin=Math.sin(yaw),cos=Math.cos(yaw)
    if(x<l+60||x>r-60||z<t+60||z>b-60||damGap(x,z)<14)return
    const {floor,blocked}=this.probe(x,y,z,reach)
    if(blocked)return
    const at=(ahead:number,side:number):[number,number]=>[x+sin*ahead+cos*side,z-cos*ahead+sin*side]
    const boom=(level:number)=>!this.probe(...tailOver(x,level,z,yaw),tailReach).blocked
    const host=w.near(x,z).walls.find(o=>inside(x,z,o.p)&&!openYard(o.id))
    if(host){
      const deck=this.top(host).deck
      if(deck===undefined||Math.abs(floor-deck)>.01||!boom(deck)||!wheels.every(([a,s])=>onDeck(host,...at(a,s),.8)))return
      return {y:deck,pitch:0,roll:0,roof:{b:host,y:deck}}
    }
    const ground=(a:number,s:number)=>w.ground(...at(a,s),y)
    const [nose,left,right]=wheels.map(([a,s])=>ground(a,s)),main=(left+right)/2
    const rise=(nose-main)/2.97,bank=(left-right)/3,level=main+rise*.55
    if(Math.abs(rise)>steepest||Math.abs(bank)>steepest||floor>level+.35||!boom(level))return
    // No kerb wall, stair or hump may reach into the belly.
    for(const [a,s] of [[0,0],[1.2,1],[1.2,-1],[-2.4,0]])if(Math.abs(ground(a,s)-level-a*rise+s*bank)>.35)return
    for(const [a,r] of hull){
      const p=at(a,0)
      if(w.wet(...p)||w.wall(...p,r,level+.3)||this.obstacle(...p,r)||this.busy(...p,r))return
    }
    if(wheels.some(([a,s])=>w.wet(...at(a,s)))||this.obstacle(x,z,3.2))return
    // Trunks keep clear of the mast and the body. The blades pass under or
    // through the outer twigs of a crown.
    for(const dx of [-10,10])for(const dz of [-10,10]){
      const trees=this.trees(w.near(x+dx,z+dz))
      for(let k=0;k<trees.length;k+=3){
        const u=trees[k]-x,v=trees[k+1]-z,d=Math.hypot(u,v)
        if(d>10)continue
        if(d<4.5)return
        const a=u*sin-v*cos,s=u*cos+v*sin
        if(hull.some(([h,r])=>Math.hypot(a-h,s)<r+.5))return
      }
    }
    return {y:level,pitch:Math.atan(rise),roll:Math.atan(bank)}
  }
  // Where a bird can stand: dry ground clear of furniture and trunks, a bridge
  // deck or a flat roof, a step away from its edge.
  foothold(x:number,z:number,y:number):Landing|undefined{
    const w=this.world,[l,t,r,b]=w.city.bounds
    if(x<l+60||x>r-60||z<t+60||z>b-60||damGap(x,z)<8)return
    const {floor,blocked}=this.probe(x,y,z,.6,1.2)
    if(blocked)return
    const host=w.near(x,z).walls.find(o=>inside(x,z,o.p)&&!openYard(o.id))
    if(host){
      const deck=this.top(host).deck
      if(deck===undefined||Math.abs(floor-deck)>.01||!onDeck(host,x,z,.7))return
      return {y:deck,pitch:0,roll:0,roof:{b:host,y:deck}}
    }
    const level=w.ground(x,z,y)
    if(floor>level+.35||w.wet(x,z,y)||w.wall(x,z,.45,level+.3)||this.obstacle(x,z,.45)||this.busy(x,z,.5))return
    return {y:level,pitch:0,roll:0}
  }
  // A stricter rule for the places where helicopters wait at the start: open,
  // level, dry ground with room for the whole disc, away from traffic.
  clearing(x:number,z:number){
    const w=this.world,y=w.height(x,z),[l,t,r,b]=w.city.bounds
    if(x<l+60||x>r-60||z<t+60||z>b-60||damGap(x,z)<30)return false
    for(let i=0;i<8;i++){
      const u=Math.cos(i*Math.PI/4),v=Math.sin(i*Math.PI/4)
      if(Math.abs(w.height(x+u*2.8,z+v*2.8)-y)>.42||w.wet(x+u*4,z+v*4)||w.wet(x+u*8,z+v*8))return false
      if(Math.abs(w.ground(x+u*2.8,z+v*2.8)-w.height(x+u*2.8,z+v*2.8))>.35)return false
    }
    if(this.probe(x,y,z,8.6).blocked||this.roof(x,z,8.6)>y||w.wall(x,z,7.6)||this.obstacle(x,z,6.4))return false
    for(const dx of [-10,10])for(const dz of [-10,10]){
      const cell=w.near(x+dx,z+dz),trees=this.trees(cell)
      for(let k=0;k<trees.length;k+=3)if(Math.hypot(trees[k]-x,trees[k+1]-z)<trees[k+2]+5.6)return false
    }
    for(const e of w.near(x,z).edges)if((isDrive(e.r)||isRail(e.r))&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+5.5)return false
    return true
  }
}
// The contact point of the tail for a machine at x, y, z.
function tailOver(x:number,y:number,z:number,yaw:number):[number,number,number]{
  return [x+Math.sin(yaw)*tailAt,y+tailUp,z-Math.cos(yaw)*tailAt]
}
function touches(b:Building,x:number,z:number,r:number){
  if(inside(x,z,b.p))return true
  for(let i=0,j=b.p.length-1;i<b.p.length;j=i++)if(distance([x,z],nearest(x,z,b.p[i],b.p[j]))<r)return true
  return false
}

const step=1/120
export class Helicopter{
  x=0;z=0;y=0;yaw=0
  // Ground speed along and across the nose, climb and yaw rates.
  speed=0;side=0;climb=0;turn=0
  pitch=0;roll=0
  // Share of full rotor speed. The blades must be up to speed to lift off.
  rotor=0
  landed=true;running=false
  // The surface under the wheels, or the one straight below that would take
  // a landing. A parked machine starts on level ground.
  spot?:Landing
  // Height above the highest thing below, a roof included.
  above=0
  hit=0
  // Height above whatever is below.
  height=0
  private air:Airspace
  private rest=0
  private seconds=0
  private seen={x:NaN,z:NaN,yaw:0,at:0}
  // Free place the descent drifts to, and the next one to try.
  private goal?:{x:number;z:number;best:number;still:number}
  private tried=0
  private pause=0
  constructor(air:Airspace){this.air=air}
  get open(){return !!this.spot}
  get seeking(){return !!this.goal}
  place(x:number,z:number,yaw:number,spot:Landing={y:this.air.world.height(x,z),pitch:0,roll:0}){
    this.x=x;this.z=z;this.yaw=yaw;this.y=spot.y
    this.speed=this.side=this.climb=this.turn=this.rotor=this.hit=this.height=this.above=this.rest=0
    this.pitch=spot.pitch;this.roll=spot.roll
    this.landed=true;this.running=false;this.spot=spot;this.seen.x=NaN;this.forget()
  }
  get kmh(){return Math.hypot(this.speed,this.side)*3.6}
  tick(dt:number,stick:Stick,rain=false){
    this.rest=Math.min(this.rest+dt,.25)
    while(this.rest>=step-1e-9){this.rest-=step;this.advance(stick,rain)}
  }
  private forget(){this.goal=undefined;this.tried=this.pause=0}
  private free(x:number,y:number,z:number,yaw:number){
    return !this.air.probe(x,y,z,reach).blocked&&
      !this.air.probe(...tailOver(x,y,z,yaw),tailReach).blocked
  }
  private advance({f,s,up}:Stick,rain:boolean){
    const ease=(rate:number)=>1-Math.exp(-step*rate)
    this.seconds+=step
    this.rotor=clamp(this.rotor+step*(this.running?.24:-.16),0,1)
    f=clamp(f,-1,1);s=clamp(s,-1,1);up=clamp(up,-1,1)
    if(this.landed){
      this.pitch+=((this.spot?.pitch??0)-this.pitch)*ease(4);this.roll+=((this.spot?.roll??0)-this.roll)*ease(4)
      this.turn=this.climb=this.speed=this.side=this.height=this.above=0
      if(up<=.05||this.rotor<.94)return
      this.landed=false
    }
    const before=this.speed
    if(up>-.05||Math.abs(f)>.08||Math.abs(s)>.08)this.forget()
    // Released, the nose levels and the machine slows into a hover.
    const target=f*(f<0?15:52)
    if(this.goal){
      // Drift to the free place and settle over it.
      const dx=this.goal.x-this.x,dz=this.goal.z-this.z,d=Math.hypot(dx,dz),k=Math.min(3.4,d*1.5)/Math.max(d,1e-6)
      const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
      this.speed+=((dx*sin-dz*cos)*k-this.speed)*ease(2.4)
      this.side+=((dx*cos+dz*sin)*k-this.side)*ease(2.4)
    }else{
      this.speed+=clamp((target-this.speed)*.6,-6.2,5.4)*step
      this.side*=Math.exp(-step*1.05)
    }
    this.turn+=(s*(1.05-.5*Math.min(1,Math.abs(this.speed)/45))-this.turn)*ease(3.2)
    const change=this.turn*step,yaw=this.yaw+change
    if(this.free(this.x,this.y,this.z,yaw)){
      const a=this.speed,b=this.side
      this.yaw=yaw
      this.speed=a*Math.cos(change)+b*Math.sin(change)
      this.side=b*Math.cos(change)-a*Math.sin(change)
    }else this.turn*=-.25
    this.limit()
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    const u=(this.speed*sin+this.side*cos)*step,w=(-this.speed*cos+this.side*sin)*step
    if(this.free(this.x+u,this.y,this.z+w,this.yaw)){this.x+=u;this.z+=w}
    else{
      const alongX=this.free(this.x+u,this.y,this.z,this.yaw),alongZ=!alongX&&this.free(this.x,this.y,this.z+w,this.yaw)
      const vx=alongX?u/step:-u/step*.2,vz=alongZ?w/step:-w/step*.2,was=Math.hypot(this.speed,this.side)
      if(alongX)this.x+=u
      if(alongZ)this.z+=w
      this.speed=vx*sin-vz*cos;this.side=vx*cos+vz*sin
      if(!this.goal)this.hit=Math.max(this.hit,was-Math.hypot(this.speed,this.side)*.9)
    }
    this.lift(up)
    // The body leans with the acceleration, plus a slow tremble in rain.
    const gust=rain?.018:.004,t=this.seconds
    const lean=-clamp((this.speed-before)/step*.035+this.speed*.0032,-.3,.36)
    this.pitch+=(lean+gust*Math.sin(t*2.3)-this.pitch)*ease(2.6)
    this.roll+=(clamp(this.turn*this.speed*.021+this.turn*.06,-.5,.5)+gust*Math.sin(t*1.7+2)-this.roll)*ease(2.8)
  }
  // Look for a landing place only when low. Repeat after some travel or a
  // turn, and a few times a second for the cars and people below.
  private look(low:boolean){
    const {seen,goal}=this
    if(!low){this.spot=undefined;this.seen.x=NaN;this.goal=undefined;return}
    if(Math.hypot(this.x-seen.x,this.z-seen.z)<.1&&Math.abs(this.yaw-seen.yaw)<.05&&this.seconds-seen.at<.25)return
    seen.x=this.x;seen.z=this.z;seen.yaw=this.yaw;seen.at=this.seconds
    this.spot=this.air.landing(this.x,this.z,this.yaw,this.y)
    if(!goal)return
    const there=this.air.landing(goal.x,goal.z,this.yaw,this.y)
    if(!there)this.goal=undefined
    else if(Math.hypot(goal.x-this.x,goal.z-this.z)<.06)this.spot??=there
  }
  // With the stick released a descent looks around for the nearest free place,
  // a few candidates a step, so the search never costs a visible frame.
  private seek(){
    const g=this.goal
    if(g){
      // No nearer for a while means a wall on the way: try the next place.
      const d=Math.hypot(g.x-this.x,g.z-this.z)
      if(d<g.best-.05||this.spot){g.best=d;g.still=0}
      else if((g.still+=step)>1.5)this.goal=undefined
      return
    }
    if(this.spot||this.pause>this.seconds||Math.hypot(this.speed,this.side)>6)return
    for(let n=0;n<2;n++){
      const r=1.3*Math.sqrt(++this.tried),a=this.tried*2.39996
      if(r>drift){this.tried=0;this.pause=this.seconds+2;return}
      const x=this.x+r*Math.cos(a),z=this.z+r*Math.sin(a)
      if(this.air.landing(x,z,this.yaw,this.y)){this.goal={x,z,best:Infinity,still:0};return}
    }
  }
  private lift(up:number){
    const ground=this.air.world.height(this.x,this.z)
    // The tail counts too: sinking beside a house with the boom over its roof
    // would leave the machine unable to move.
    const floor=Math.max(this.air.probe(this.x,this.y,this.z,reach).floor,
      this.air.probe(...tailOver(this.x,this.y,this.z,this.yaw),tailReach).floor-tailUp)
    const low=this.y-floor<16
    this.look(low)
    if(low&&up<-.05)this.seek()
    const slow=Math.hypot(this.speed,this.side)<4,spot=slow?this.spot:undefined
    const base=spot?spot.y:floor+(floor>ground+.01?1.2:hover)
    const above=this.y-base
    this.height=Math.max(0,this.y-ground);this.above=Math.max(0,this.y-floor)
    // The soft ceiling: climb fades out over the last 80 m.
    let want=up>0?up*7.5*clamp((ceiling-this.y)/80,0,1):up*6.5
    // The cushion near the surface turns any descent into a gentle touch.
    want=Math.max(want,-(.55+.75*Math.max(0,above)))
    if(above<0)want=Math.max(want,Math.min(5,-above*3))
    this.climb+=(want-this.climb)*(1-Math.exp(-step*2.8))
    let y=this.y+this.climb*step
    if(this.climb>0&&this.air.probe(this.x,y,this.z,reach).blocked){y=this.y;this.climb=0}
    if(y<=base&&above>=0&&this.climb<=0){
      y=base;this.climb=0
      if(spot&&up<0&&Math.hypot(this.speed,this.side)<1.2){this.landed=true;this.forget()}
    }
    // Rising terrain and roofs lift the machine instead of swallowing it.
    this.y=spot?Math.max(y,spot.y):Math.max(y,floor,ground)
  }
  // Ease to a stop before the map edge.
  private limit(){
    const [l,t,r,b]=this.air.world.city.bounds,inset=50,brake=5
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    let vx=this.speed*sin+this.side*cos,vz=-this.speed*cos+this.side*sin
    const cap=(room:number)=>Math.sqrt(2*brake*Math.max(0,room))
    vx=clamp(vx,-cap(this.x-l-inset),cap(r-inset-this.x));vz=clamp(vz,-cap(this.z-t-inset),cap(b-inset-this.z))
    this.speed=vx*sin-vz*cos;this.side=vx*cos+vz*sin
  }
}
