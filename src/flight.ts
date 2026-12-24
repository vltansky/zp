import {clamp,distance,inside,isDrive,isRail,nearest,type Cell,type World} from './geography.ts'
import {damGap,solidGap,type Waterway} from './waterway.ts'
import {roofTop} from './roofTops.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {patches} from './woodland.ts'
import type {Building} from './types.ts'

// The player's helicopter and the air it moves in. Arcade rules: it holds its
// height with the stick released, slides out of turns and never enters a
// building, a bridge or a mast. Pure state, tested in qa/flight.spec.ts.
export type Stick={f:number;s:number;up:number}
// The main disc reaches 7.25 m. Walls stop the body with most of it clear,
// and the tail has a contact of its own.
const reach=6,tailAt=-7.2,tailReach=1.7,tall=4.2
// Powerhouse, gate piers and the portal cranes on the crest of the dam.
const damTop=84
// Hovering room over water, trees, roofs and uneven ground.
const hover=2.4
// A woodland sample marks a 4 m square with trees somewhere inside it, not a
// trunk. Half its diagonal covers the whole square. With the disc added it
// stays under the 10 m that landable() looks across cell borders.
const patchReach=2*Math.SQRT2
export const ceiling=400

export class Airspace{
  readonly world:World
  private water:Waterway
  private tops=new Map<Building,number>()
  private crowns=new WeakMap<Cell,Float32Array>()
  // Street furniture and trunks of the streamed pages, supplied by the game.
  obstacle:(x:number,z:number,r:number)=>boolean
  constructor(water:Waterway,obstacle:(x:number,z:number,r:number)=>boolean=()=>false){
    this.world=water.world;this.water=water;this.obstacle=obstacle
  }
  private top(b:Building){
    let y=this.tops.get(b)
    if(y===undefined)this.tops.set(b,y=roofTop(this.world,b).top)
    return y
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
        const [a,c]=b.p[0]
        if(Math.abs(a-x)>260||Math.abs(c-z)>260)continue
        const y=this.top(b)
        if(y>top&&touches(b,x,z,r))top=y
      }
    }
    return top
  }
  // The tallest thing under a body at height y that it could rest above, and
  // whether something at its own height is in the way.
  probe(x:number,y:number,z:number,r:number){
    let floor=this.world.height(x,z),blocked=false
    const roof=this.roof(x,z,r)
    if(roof>y+.5)blocked=true
    else floor=Math.max(floor,roof)
    for(const s of this.water.nearSolids(x,z)){
      if(s.high<=floor||s.low>=y+tall||solidGap(s,x,z)>=r)continue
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
  // Open, level, dry ground with room for the disc, away from traffic.
  landable(x:number,z:number){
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
  // Whether the ground straight below would take a landing.
  open=true
  hit=0
  // Height above whatever is below.
  height=0
  private air:Airspace
  private rest=0
  private seconds=0
  private seen={x:NaN,z:NaN}
  constructor(air:Airspace){this.air=air}
  place(x:number,z:number,yaw:number){
    this.x=x;this.z=z;this.yaw=yaw;this.y=this.air.world.height(x,z)
    this.speed=this.side=this.climb=this.turn=this.pitch=this.roll=this.rotor=this.hit=this.height=this.rest=0
    this.landed=true;this.running=false;this.open=true;this.seen.x=NaN
  }
  get kmh(){return Math.hypot(this.speed,this.side)*3.6}
  tick(dt:number,stick:Stick,rain=false){
    this.rest=Math.min(this.rest+dt,.25)
    while(this.rest>=step-1e-9){this.rest-=step;this.advance(stick,rain)}
  }
  private free(x:number,y:number,z:number,yaw:number){
    return !this.air.probe(x,y,z,reach).blocked&&
      !this.air.probe(x+Math.sin(yaw)*tailAt,y+1.4,z-Math.cos(yaw)*tailAt,tailReach).blocked
  }
  private advance({f,s,up}:Stick,rain:boolean){
    const ease=(rate:number)=>1-Math.exp(-step*rate)
    this.seconds+=step
    this.rotor=clamp(this.rotor+step*(this.running?.24:-.16),0,1)
    f=clamp(f,-1,1);s=clamp(s,-1,1);up=clamp(up,-1,1)
    if(this.landed){
      this.pitch*=1-ease(4);this.roll*=1-ease(4);this.turn=this.climb=this.speed=this.side=this.height=0
      if(up<=.05||this.rotor<.94)return
      this.landed=false
    }
    const before=this.speed
    // Released, the nose levels and the machine slows into a hover.
    const target=f*(f<0?15:52)
    this.speed+=clamp((target-this.speed)*.6,-6.2,5.4)*step
    this.side*=Math.exp(-step*1.05)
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
      this.hit=Math.max(this.hit,was-Math.hypot(this.speed,this.side)*.9)
    }
    this.lift(up)
    // The body leans with the acceleration, plus a slow tremble in rain.
    const gust=rain?.018:.004,t=this.seconds
    const lean=-clamp((this.speed-before)/step*.035+this.speed*.0032,-.3,.36)
    this.pitch+=(lean+gust*Math.sin(t*2.3)-this.pitch)*ease(2.6)
    this.roll+=(clamp(this.turn*this.speed*.021+this.turn*.06,-.5,.5)+gust*Math.sin(t*1.7+2)-this.roll)*ease(2.8)
  }
  private lift(up:number){
    const {floor}=this.air.probe(this.x,this.y,this.z,reach),ground=this.air.world.height(this.x,this.z)
    // Look for a landing place only when low, and only after some travel.
    const low=this.y-ground<16
    if(!low){this.open=false;this.seen.x=NaN}
    else if(!(Math.hypot(this.x-this.seen.x,this.z-this.seen.z)<.4)){
      this.seen.x=this.x;this.seen.z=this.z
      this.open=floor<=ground+.01&&this.air.landable(this.x,this.z)
    }
    const slow=Math.hypot(this.speed,this.side)<4
    const base=this.open&&slow?ground:floor+(floor>ground+.01?1.2:hover)
    const above=this.y-base
    this.height=Math.max(0,this.y-ground)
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
      if(base===ground&&up<0&&Math.hypot(this.speed,this.side)<1.2)this.landed=true
    }
    // Rising terrain and roofs lift the machine instead of swallowing it.
    this.y=Math.max(y,floor,ground)
    if(this.landed)this.y=ground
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
