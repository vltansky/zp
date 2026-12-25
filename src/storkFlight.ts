import {ceiling,type Airspace,type Landing,type Stick} from './flight.ts'
import {clamp,distance,isDrive,isRail,nearest,type World} from './geography.ts'

// The white stork the player turns into. Arcade rules around the way the bird
// flies: it glides forward by itself, flaps to climb, trades height for speed
// in a dive and back again, and circles in rising warm air for free height.
// Pure state, tested in qa/stork.spec.ts.
const g=9.81,body=.75,tall=1.1
const pace={brake:4.5,glide:12,flap:22,dive:31}
// Lower than this with the stick released the bird flaps to keep its height.
const low=14
// Seconds ahead at which the way is checked.
const soon=[0,.3,.7,1.2,1.8]
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Rising warm air. Columns stand on a fixed grid over dry land. Their places
// and strength are invented; the daily rhythm follows the sun.
const cell=430,columnTop=ceiling-50
export type Thermal={x:number;z:number;r:number;power:number}
const dice=(i:number,j:number,k:number)=>{
  let n=Math.imul(i*374761393+j*668265263+k*2147483647,1274126177)
  n=Math.imul(n^n>>>13,1103515245)
  return ((n^n>>>16)>>>0)/4294967296
}
function column(w:World,i:number,j:number):Thermal|undefined{
  if(dice(i,j,1)>.72)return
  const x=(i+.25+.5*dice(i,j,2))*cell,z=(j+.25+.5*dice(i,j,3))*cell
  return w.wet(x,z)?undefined:{x,z,r:48+34*dice(i,j,4),power:2.6+1.7*dice(i,j,5)}
}
// Share of the full updraught: none at night, in rain and fog.
export const warmth=(hour:number,weather:string)=>
  (weather==='Clear'?1:weather==='Overcast'?.55:0)*smooth((hour-8.5)/2.5)*smooth((19.5-hour)/3)
export function thermalsAround(w:World,x:number,z:number,reach=1){
  const list:Thermal[]=[],ci=Math.floor(x/cell),cj=Math.floor(z/cell)
  for(let i=ci-reach;i<=ci+reach;i++)for(let j=cj-reach;j<=cj+reach;j++){
    const c=column(w,i,j)
    if(c)list.push(c)
  }
  return list
}
export function updraught(list:readonly Thermal[],x:number,z:number,above:number,y:number){
  let lift=0
  for(const c of list){
    const d=((x-c.x)**2+(z-c.z)**2)/c.r**2
    if(d<5)lift=Math.max(lift,c.power*Math.exp(-d*1.1))
  }
  return lift*smooth((above-12)/30)*(1-smooth((y-columnTop+60)/60))
}

export class Stork{
  x=0;z=0;y=0;yaw=0
  speed=0;side=0;climb=0;turn=0
  pitch=0;roll=0
  landed=true
  spot?:Landing
  height=0;above=0;hit=0
  // Lift of the air at the bird, metres a second, and the sun's share of it.
  lift=0;sun=1
  // What the model shows: wing beat phase and strength, open wings, folded
  // wings of a dive, legs let down, walking phase and the bill clatter.
  beat=0;effort=0;open=0;tuck=0;gear=1;step=0;clatter=0
  // Coming down by itself to the nearest place to stand.
  descending=false
  private air:Airspace
  private taken:(x:number,z:number,r:number)=>boolean
  private goal?:{x:number;z:number;y:number;exact?:boolean}
  // Uses the relief: about to land, just up from a perch, or beside a roof
  // that the collision data knows only as a box.
  private feeling=false
  private waited=0
  private count=0
  private held=0
  private tried=0
  private stuck=0
  private nearest=Infinity
  private launch=0
  private seconds=0
  private columns:Thermal[]=[]
  private around=''
  constructor(air:Airspace,taken:(x:number,z:number,r:number)=>boolean=()=>false){this.air=air;this.taken=taken}
  get kmh(){return Math.abs(this.speed)*3.6}
  get soaring(){return !this.landed&&this.lift>.8}
  get thermals():readonly Thermal[]{return this.columns}
  // Starts in the air: a hop and a few strong strokes up over the lamp posts.
  place(x:number,y:number,z:number,yaw:number){
    this.x=x;this.y=y;this.z=z;this.yaw=yaw
    this.speed=4;this.climb=3.4;this.turn=this.pitch=this.roll=this.side=this.hit=this.height=this.above=this.lift=0
    this.open=this.effort=0;this.gear=1;this.tuck=this.clatter=this.beat=0
    this.landed=false;this.spot=undefined;this.launch=2.8;this.around='';this.feeling=true
    this.stay()
  }
  descend(){if(!this.landed){this.descending=true;this.launch=0;this.goal=undefined;this.tried=this.waited=0}}
  private stay(){this.descending=false;this.goal=undefined;this.tried=this.stuck=this.waited=0}
  chatter(){if(this.clatter<=0)this.clatter=1.9}
  tick(dt:number,stick:Stick,rain=false){
    const n=Math.max(1,Math.ceil(dt/.0125-1e-6))
    for(let i=0;i<n;i++)this.advance(dt/n,stick,rain)
  }
  private stand(x:number,z:number,y:number){
    if(this.taken(x,z,.5))return
    const floor=this.air.foothold(x,z,y),top=this.air.perch(x,z,y)
    return floor&&(!top||top.y<floor.y+.2)?floor:top
  }
  // The best place to stand within r. A lamp, a chimney or a kiosk close to
  // the point draws the bird, otherwise the nearest place wins.
  private pick(x:number,z:number,r:number){
    const {relief}=this.air,here=relief?.at(x,z)
    if(!relief||here===undefined)return
    let best:Stork['goal'],least=Infinity
    for(let u=-r;u<=r;u+=.12)for(let v=-r;v<=r;v+=.12){
      const d=Math.hypot(u,v),h=d<=r?relief.at(x+u,z+v):undefined
      if(h===undefined||h>this.y+.2)continue
      let score=d-.7*clamp(h-here,0,3),edges=0
      if(score>=least+.3)continue
      // Off the very edge, and not on a wire.
      for(const [i,j] of [[.16,0],[-.16,0],[0,.16],[0,-.16]])if((relief.at(x+u+i,z+v+j)??-99)<h-.8)edges++
      if(edges>1||(score+=edges*.07)>=least)continue
      const at=this.stand(x+u,z+v,this.y)
      if(at){least=score;best={x:x+u,z:z+v,y:at.y,exact:true}}
    }
    return best
  }
  private road(x:number,z:number){
    return this.air.world.near(x,z).edges.some(e=>(isDrive(e.r)||isRail(e.r))&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.8)
  }
  private free(x:number,y:number,z:number){return !this.probe(x,y,z).blocked}
  private probe(x:number,y:number,z:number){return this.feeling?this.air.feel(x,y,z,body,tall):this.air.probe(x,y,z,body,tall)}
  private look(x:number,z:number){this.air.survey?.(x,z,this.air.outlook(x,this.y,z),this.landed)}
  private advance(dt:number,{f,s,up}:Stick,rain:boolean){
    const ease=(rate:number)=>1-Math.exp(-dt*rate)
    this.seconds+=dt
    this.clatter=Math.max(0,this.clatter-dt)
    f=clamp(f,-1,1);s=clamp(s,-1,1);up=clamp(up,-1,1)
    if(this.landed){this.stroll(dt,f,s,up);return}
    this.warm()
    // Any wish to go up, on or sideways takes the controls back.
    if(this.descending&&(up>.05||Math.abs(f)>.3||Math.abs(s)>.3))this.stay()
    if(this.launch>0){
      this.launch-=dt
      if(up<-.05||this.above>15)this.launch=0
      else up=Math.max(up,1)
    }
    const down=up<-.05&&f<.3&&Math.abs(s)<.3
    this.feeling=this.descending||up<-.05||this.launch>0||this.air.boxed(this.x,this.y,this.z,body,tall)
    if(!this.descending){
      const lead=Math.min(3.5,this.speed*.45),x=this.x+Math.sin(this.yaw)*lead,z=this.z-Math.cos(this.yaw)*lead
      if(this.feeling&&this.above<25)this.look(this.goal?.x??x,this.goal?.z??z)
      // Held down close to something, the bird settles on it.
      if(!down)this.goal=undefined
      else if(!this.goal&&this.above<9&&this.speed<10&&(this.goal=this.pick(x,z,1.6))){this.nearest=Infinity;this.stuck=0}
    }
    if(this.descending||this.goal)this.approach(dt)
    else this.steer(dt,f,s,up)
    if(!(this.count=(this.count+1)%4)){
      const a=this.yaw+this.turn*.4
      this.air.scout(this.x,this.y,this.z,Math.sin(a)*this.speed,this.climb*.6,-Math.cos(a)*this.speed,this.yaw,body,tall,soon)
    }
    this.edge(dt)
    this.travel(dt)
    this.settle(dt,up)
    // The body: nose along the path, banked into the turn.
    const path=Math.atan2(this.climb-this.lift*.8,Math.max(5,this.speed)),flare=this.gear*.55
    this.pitch+=(clamp(path*.8,-.75,.4)+flare-this.pitch)*ease(4)
    const gust=rain?.05:.015
    this.roll+=(clamp(Math.atan(this.speed*this.turn/g)*.95,-.95,.95)+gust*Math.sin(this.seconds*1.9)-this.roll)*ease(4.5)
    this.open+=(1-this.open)*ease(7)
    this.beat+=dt*2*Math.PI*(1.9+.9*this.effort)
  }
  private stroll(dt:number,f:number,s:number,up:number){
    const ease=(rate:number)=>1-Math.exp(-dt*rate)
    this.effort=this.tuck=this.climb=this.lift=0
    this.above=0;this.gear=1
    this.height=Math.max(0,this.y-this.air.world.height(this.x,this.z))
    this.open+=(0-this.open)*ease(5)
    this.pitch+=(0-this.pitch)*ease(6);this.roll+=(0-this.roll)*ease(6)
    if(up>.05){
      this.landed=false;this.climb=3.6;this.speed=Math.max(this.speed,3.5);this.launch=1.2;this.feeling=true;this.stay()
      return
    }
    this.turn+=(s*1.9-this.turn)*ease(6)
    this.yaw+=this.turn*dt
    // A stork walks slowly and with long steps.
    this.speed+=((f>0?1.35:.5)*f-this.speed)*ease(5)
    this.look(this.x,this.z)
    const x=this.x+Math.sin(this.yaw)*this.speed*dt,z=this.z-Math.cos(this.yaw)*this.speed*dt
    if(Math.abs(this.speed)<.01)return
    const next=this.stand(x,z,this.y+.3)
    if(!next||Math.abs(next.y-this.y)>.45){this.speed=0;return}
    this.x=x;this.z=z;this.spot=next
    this.y+=(next.y-this.y)*ease(18)
    this.step+=this.speed*dt/.52*Math.PI
  }
  private warm(){
    const {x,z}=this,id=Math.floor(x/cell)+','+Math.floor(z/cell)
    if(id!==this.around){this.around=id;this.columns=thermalsAround(this.air.world,x,z)}
  }
  private steer(dt:number,f:number,s:number,up:number){
    const ease=(rate:number)=>1-Math.exp(-dt*rate),idle=Math.abs(up)<.05
    const rising=updraught(this.columns,this.x,this.z,this.above,this.y)*this.sun
    this.lift+=(rising-this.lift)*ease(1.4)
    let speed=f<0?pace.glide+(pace.glide-pace.brake)*f:pace.glide+(pace.flap-pace.glide)*f
    let want=0,effort=0,dive=0
    if(up>0&&!idle){
      const room=clamp((ceiling-this.y)/60,0,1)
      want=3.7*up*room;speed=Math.min(speed,13);effort=.35+.65*up*room
    }else if(!idle){
      // Near a surface a dive turns into a landing.
      const near=f<-.05?0:smooth((this.above-6)/14)
      dive=-up*near
      want=up*((f<-.05?3.2:1.1)+10*near);speed=pace.brake+(pace.dive-pace.brake)*near
    }else if(f>.05)effort=.25+.35*f
    else if(f<-.05)want=-.9
    else if(this.above<low&&this.lift<.8)effort=.3
    else want=-.62
    // Hands off, the bird rises over a house in its way.
    if(idle&&Math.abs(s)<.2&&f>-.05&&this.speed>6){
      const d=this.speed*1.7,x=this.x+Math.sin(this.yaw)*d,z=this.z-Math.cos(this.yaw)*d
      if(!this.free(x,this.y-1.5,z)){want=Math.max(want,3.7);effort=1}
    }
    // Speed left from a dive carries the bird back up.
    const spare=Math.max(0,this.speed-speed-2)
    if(!dive&&spare){
      const zoom=Math.min(8,spare*(up>0?1.1:f>.05?.1:.4))
      want+=zoom;this.speed-=g*zoom/Math.max(8,this.speed)*dt
      effort*=clamp(1-spare/5,0,1)
    }
    const push=clamp((speed-this.speed)*.7,-5,this.speed<8?7:4)
    this.speed+=(dive?clamp(push+g*dive*.7,-5,8.5)*(this.speed<speed?1:0)+Math.min(0,speed-this.speed)*.5:push)*dt
    // Above the soft ceiling the air stops carrying.
    want=Math.min(want+this.lift,(ceiling-this.y)*.4)
    this.climb+=(want-this.climb)*ease(up<0?3.2:2.2)
    this.turn+=(s*(1.75-.95*smooth((this.speed-6)/22))-this.turn)*ease(4.2)
    this.effort+=(Math.max(effort,this.speed<8&&up>=0?.9:0)-this.effort)*ease(5)
    this.tuck+=(dive*smooth((this.speed-10)/12)-this.tuck)*ease(3.5)
    const flare=up<0?smooth((9-this.above)/6):f<-.05?-f*.45:0
    if(up<0&&this.above<4)this.effort+=(.6-this.effort)*ease(5)
    this.gear+=(Math.max(flare,this.launch>1?.5:0)-this.gear)*ease(3)
  }
  // Fly down to the nearest foothold: a wide spiral first, then straight in.
  private approach(dt:number){
    const ease=(rate:number)=>1-Math.exp(-dt*rate)
    this.lift*=Math.exp(-dt*2);this.tuck*=Math.exp(-dt*3)
    // First of all, whatever is right below: a roof, a lamp post, a tree.
    if(this.air.survey&&!this.tried){
      const {goal}=this,x=goal?.x??this.x,z=goal?.z??this.z
      this.look(x,z)
      if(!goal?.exact&&this.air.relief?.covers(x,z)&&this.air.relief.ceil>=this.y){
        this.goal=this.pick(x,z,2.4)
        if(!this.goal||this.goal.y<this.air.world.ground(x,z,this.y)+.3&&this.road(this.goal.x,this.goal.z))this.goal=undefined
        this.tried=this.goal?0:1;this.nearest=Infinity;this.stuck=0
      }else if(!goal){
        // Streets far below are not loaded yet: circle down and look again.
        if(this.above>22&&!this.air.world.wet(x,z)){this.goal={x,z,y:this.y-this.above};this.nearest=Infinity;this.stuck=0}
        else if((this.waited+=dt)>.7)this.tried=1
      }else if(!goal.exact&&this.y-goal.y<16&&(this.waited+=dt)>.7){this.goal=undefined;this.tried=1}
    }else if(this.goal)this.look(this.goal.x,this.goal.z)
    if(!this.goal&&(this.tried||!this.air.survey))for(let n=0;n<4&&!this.goal;n++){
      // Dense nearby, then ever wider: the far bank may be a kilometre away.
      const r=1.5*Math.sqrt(this.tried)+(this.tried/60)**2.2,a=this.tried++*2.39996
      if(r>2200){this.tried=0;break}
      const x=this.x+r*Math.cos(a),z=this.z+r*Math.sin(a),at=this.stand(x,z,this.y)
      // Out of the traffic, unless there is nothing but road around.
      if(at&&(at.roof||this.tried>400||!this.road(x,z))){this.goal={x,z,y:at.y};this.nearest=Infinity;this.stuck=0}
    }
    const {goal}=this
    if(!goal){
      this.speed+=(pace.glide-this.speed)*ease(1);this.climb+=(0-this.climb)*ease(2)
      this.effort+=(.4-this.effort)*ease(4)
      return
    }
    const dx=goal.x-this.x,dz=goal.z-this.z,d=Math.hypot(dx,dz),h=this.y-goal.y
    const final=h<14||d>70,off=wrap(Math.atan2(dx,-dz)-this.yaw)
    // Higher up keep the goal at one side and circle down around it.
    const aim=final||d>28?off:wrap(off-1.35)
    this.turn+=(clamp(aim*2.2,-1.7,1.7)-this.turn)*ease(5)
    const straight=Math.max(.12,Math.cos(clamp(off,-1.5,1.5)))
    const speed=final?Math.min(pace.glide,.25+d*.75)*straight:10
    this.speed+=(speed-this.speed)*ease(final?2.6:1.2)
    // Come in over the place, not below its edge: a bridge deck has a side.
    const path=h-(goal.exact?Math.max(0,d-.3)*.55:Math.max(0,d-1.5)*.32)
    this.climb+=((final?clamp(-path*.9,-5,3):-6.5)-(d<(goal.exact?.35:1.5)?.5:0)-this.climb)*ease(3)
    const near=smooth((14-h)/8)
    this.effort+=(near*.75-this.effort)*ease(4);this.gear+=(near-this.gear)*ease(3)
    // Somebody took the place, or no way leads there: rise and look again.
    if(d<this.nearest-.3||!final){this.nearest=d;this.stuck=0}
    else this.stuck+=dt
    if(this.stuck>4){this.goal=undefined;this.climb=4;this.tried||=1}
    else if(h<10&&d<12&&(goal.exact||!this.air.survey||this.tried)&&!this.stand(goal.x,goal.z,this.y)){this.goal=undefined;this.tried=this.air.survey?1:0}
    else if(d<(goal.exact?1.1:.35)&&h<(goal.exact?2.5:1.2)){this.x+=dx*ease(6);this.z+=dz*ease(6)}
  }
  // The city ends before the map does: lean back towards it.
  private edge(dt:number){
    const [l,t,r,b]=this.air.world.city.bounds,inset=60,turn=260
    const px=smooth((l+inset+turn-this.x)/turn)-smooth((this.x-r+inset+turn)/turn),pz=smooth((t+inset+turn-this.z)/turn)-smooth((this.z-b+inset+turn)/turn)
    const out=-(px*Math.sin(this.yaw)-pz*Math.cos(this.yaw))
    if(out>0){
      const home=wrap(Math.atan2(px,-pz)-this.yaw)
      this.turn+=(Math.sign(home||1)*1.5-this.turn)*Math.min(1,Math.min(1,out*2)*dt*6)
    }
    this.x=clamp(this.x,l+inset,r-inset);this.z=clamp(this.z,t+inset,b-inset)
  }
  private travel(dt:number){
    this.yaw+=this.turn*dt
    const d=this.speed*dt
    const at=(a:number,k=1):[number,number]=>[this.x+Math.sin(a)*d*k,this.z-Math.cos(a)*d*k]
    const [x,z]=at(this.yaw)
    if(this.free(x,this.y,z)){this.x=x;this.z=z;return}
    // A low obstacle is flown over, a wall is followed along its face.
    if([.2,1.2,2.2].every(up=>this.free(this.x,this.y+up,this.z))&&this.free(x,this.y+2.2,z)){this.climb=Math.max(this.climb,4.5);return}
    for(let k=1;k<=11;k++)for(const side of this.turn<0?[-1,1]:[1,-1]){
      const a=this.yaw+side*k*.26,share=Math.max(.3,Math.cos(k*.26)),[u,v]=at(a,share)
      if(!this.free(u,this.y,v))continue
      if(k>2)this.hit=Math.max(this.hit,this.speed*(1-share))
      this.x=u;this.z=v
      this.yaw+=side*Math.min(k*.26,dt*5)
      this.speed*=Math.exp(-dt*(1-share)*4)
      return
    }
    // A dead end: rise if there is sky, and look around for another way.
    this.speed*=Math.exp(-dt*6);this.climb=Math.max(this.climb,3)
    this.yaw+=dt*2.2*(this.turn<0?-1:1)
  }
  private settle(dt:number,up:number){
    const w=this.air.world,{floor}=this.probe(this.x,this.y,this.z),{goal}=this
    this.height=Math.max(0,this.y-w.height(this.x,this.z));this.above=Math.max(0,this.y-floor)
    const down=up<-.05||this.descending
    // Over a post the exact point counts: a step aside there is only air.
    const over=goal?.exact&&Math.hypot(goal.x-this.x,goal.z-this.z)<.3?goal:this
    this.spot=this.above<6||over!==this?this.stand(over.x,over.z,this.y):undefined
    const base=this.spot?.y??floor+.9
    // The cushion of air turns the last metres into a gentle touch.
    if(this.climb<0)this.climb=Math.max(this.climb,-(.5+1.15*Math.max(0,this.y-base)))
    if(this.y<base)this.climb=Math.max(this.climb,Math.min(5,(base-this.y)*4))
    let y=this.y+this.climb*dt
    if((this.climb>0||this.air.open)&&!this.free(this.x,y,this.z)&&this.free(this.x,this.y,this.z)){
      // Held on every side for a while, it may leave through the box.
      this.held+=dt
      if(this.held<1.5||this.climb<0){y=this.y;this.climb=0}
    }else if(this.speed>2)this.held=0
    if(this.spot&&down&&y<=this.spot.y+.03&&this.speed<6){
      this.x=over.x;this.z=over.z
      this.y=this.spot.y;this.landed=true;this.climb=0;this.speed=Math.min(this.speed,1)
      const called=this.descending
      this.stay()
      if(!called)this.chatter()
      return
    }
    const least=this.spot?.y??floor
    // A surface found late lifts the bird gently, the ground at once.
    this.y=Math.max(y,this.feeling&&this.air.relief?Math.min(least,this.y+5*dt):least,w.height(this.x,this.z))
  }
}
