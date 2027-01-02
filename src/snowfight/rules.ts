import {step} from '../modes/wire.ts'

// The snow fight: four against four behind walls of snow. Three hits freeze a man,
// a team mate who stands beside him thaws him, and a side that is all frozen loses
// the round. No DOM and no Three.js: the relay and the page run the same rules, and
// the same seed and inputs give the same match.
//
// Directions as in five-a-side: u across to the east, v along to the south, h up.
// Team 0 starts at -v and team 1 at +v.

export const arena={half:19,side:12},side=4
/** First to this many rounds, and never more rounds than `most`. */
export const winning=5,most=11
export const roundSeconds=75
export const frozenAt=3
/** Seconds beside a frozen man, and how near. He comes back with one hit to go. */
export const thawTime=1.8
const thawReach=1.7
export const reload=.55
const pace=4.9,body=.36,radius=.1,gravity=9.81,speed=17,hand=1.5,chest=1.15,tall=1.75
/** What a throw looks for: this far and this wide round the way he faces. */
const reach=26,wide=Math.cos(1.05)

/** Walls of snow: middle, half sizes, height. The same on both halves, turned round. */
export type Block={u:number,v:number,a:number,b:number,h:number}
const half:Block[]=[{u:-7.5,v:-12,a:1.7,b:.45,h:1.35},{u:1,v:-13,a:2,b:.45,h:1.35},{u:8.5,v:-10,a:.45,b:1.7,h:1.35},
  {u:-3.5,v:-6.5,a:2,b:.45,h:1.7},{u:5,v:-5,a:1.7,b:.45,h:1.35},{u:-9.5,v:-3.5,a:.45,b:1.8,h:1.7}]
export const blocks:readonly Block[]=[...half,...half.map(b=>({...b,u:-b.u,v:-b.v})),{u:0,v:0,a:1.5,b:1.5,h:1.9}]

export type Input={u:number,v:number,throw:boolean}
export type Tally={hits:number,froze:number,thawed:number}
export type Man={team:0|1,place:number,u:number,v:number,vu:number,vv:number,
  /** Where he faces, a unit vector. */
  fu:number,fv:number,
  hits:number,
  /** From 0 to 1 while somebody thaws him. */
  thaw:number,
  /** Moment of the last throw, and of a press that waits for the hand. */
  thrown:number,asked:number,
  person:boolean,idle:number,tally:Tally,
  /** Bot memory. */
  next:number,turn:number}
export type Ball={id:number,by:number,u:number,v:number,h:number,vu:number,vv:number,vh:number,age:number}
export type Phase='ready'|'play'|'round'|'full'
export type Happening={kind:'throw'|'hit'|'freeze'|'thaw'|'wall'|'start'|'round'|'end',man?:number,by?:number}

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export const frozen=(m:{hits:number})=>m.hits>=frozenAt
export const toward=(team:0|1)=>team?-1:1
const starts=[[-7.5,-16],[-2.5,-16.5],[2.5,-16.5],[7.5,-16]] as const

/** One step of a man's own movement. The relay runs it, and so does the page that
 * shows a person their next steps before the relay has answered. */
export function stride(m:Man,c:Input,still:boolean){
  const wish=Math.hypot(c.u,c.v),k=wish>1?1/wish:1,stop=still||frozen(m),top=stop?0:pace
  const grip=1-Math.exp(-step*(wish?10:13))
  m.vu+=(c.u*k*top-m.vu)*grip;m.vv+=(c.v*k*top-m.vv)*grip
  if(wish>.1&&!stop){
    const t=1-Math.exp(-step*14),fu=m.fu+(c.u/wish-m.fu)*t,fv=m.fv+(c.v/wish-m.fv)*t,f=Math.hypot(fu,fv)
    // A half turn goes through the side, not through zero.
    if(f>.15){m.fu=fu/f;m.fv=fv/f}else{const u=m.fu;m.fu=-m.fv;m.fv=u}
  }
  m.u+=m.vu*step;m.v+=m.vv*step
  keepIn(m)
}
function keepIn(m:{u:number,v:number}){
  m.u=clamp(m.u,-arena.side+body,arena.side-body);m.v=clamp(m.v,-arena.half+body,arena.half-body)
  for(const b of blocks){
    const du=m.u-b.u,dv=m.v-b.v,a=b.a+body-Math.abs(du),c=b.b+body-Math.abs(dv)
    if(a<=0||c<=0)continue
    // Out by the shorter way.
    if(a<c)m.u+=(du<0?-a:a);else m.v+=(dv<0?-c:c)
  }
}
/** Whether the line between two points crosses this wall, with `grow` metres of room round it. */
export function crosses(b:Block,u:number,v:number,tu:number,tv:number,grow=0){
  const du=tu-u,dv=tv-v,a=b.a+grow,c=b.b+grow
  let from=0,to=1
  if(Math.abs(du)>1e-9){const x=(b.u-a-u)/du,y=(b.u+a-u)/du;from=Math.max(from,Math.min(x,y));to=Math.min(to,Math.max(x,y))}
  else if(Math.abs(u-b.u)>=a)return false
  if(Math.abs(dv)>1e-9){const x=(b.v-c-v)/dv,y=(b.v+c-v)/dv;from=Math.max(from,Math.min(x,y));to=Math.min(to,Math.max(x,y))}
  else if(Math.abs(v-b.v)>=c)return false
  return from<to
}
/** Whether a wall at least this high stands between two points. */
export function covered(u:number,v:number,tu:number,tv:number,h=0){
  for(const b of blocks)if(b.h>=h&&crosses(b,u,v,tu,tv))return true
  return false
}
/** Who a throw is for: the nearest to the way he faces, and nobody behind him. -1 when there is none. */
export function targetOf(men:readonly Pick<Man,'team'|'u'|'v'|'hits'>[],m:Pick<Man,'team'|'u'|'v'|'fu'|'fv'>){
  let best=-1,top=Infinity
  men.forEach((o,i)=>{
    if(o.team===m.team||frozen(o))return
    const du=o.u-m.u,dv=o.v-m.v,d=Math.hypot(du,dv)||1,along=(du*m.fu+dv*m.fv)/d
    if(d>reach||along<wide)return
    const score=d+(1-along)*14+(covered(m.u,m.v,o.u,o.v,chest)?6:0)
    if(score<top){top=score;best=i}
  })
  return best
}
function dice(seed:number){
  let s=seed>>>0
  return ()=>{
    s=s+0x6d2b79f5>>>0
    let t=Math.imul(s^s>>>15,s|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}

export class Fight{
  readonly men:Man[]
  balls:Ball[]=[]
  phase:Phase='ready'
  /** Seconds left of a phase that is not play. */
  wait=3
  time=0
  /** Seconds played of this round. */
  clock=0
  round=1
  readonly score:[number,number]=[0,0]
  /** The side that won the last round, if one did. */
  won?:0|1
  happenings:Happening[]=[]
  readonly random:()=>number
  private serial=0
  private readonly think:(m:Fight,i:number)=>Input
  constructor(o:{seed:number,bots:(m:Fight,i:number)=>Input}){
    this.random=dice(o.seed)
    this.think=o.bots
    this.men=Array.from({length:side*2},(_,i)=>({team:(i<side?0:1) as 0|1,place:i%side,u:0,v:0,vu:0,vv:0,fu:0,fv:1,hits:0,thaw:0,thrown:-9,asked:-9,
      person:false,idle:0,tally:{hits:0,froze:0,thawed:0},next:0,turn:1}))
    this.lineUp()
  }
  /** A person takes the place from a bot, or gives it back. Nothing else changes. */
  seat(i:number,person:boolean){const m=this.men[i];m.person=person;m.idle=0;m.asked=-9}
  private say(kind:Happening['kind'],man?:number,by?:number){this.happenings.push({kind,man,by})}
  private lineUp(){
    for(const m of this.men){
      const d=toward(m.team),[u,v]=starts[m.place]
      Object.assign(m,{u:u*d,v:v*d,vu:0,vv:0,fu:0,fv:d,hits:0,thaw:0,asked:-9,next:this.time+.5+this.random()})
    }
    this.balls=[];this.clock=0
  }
  /** One fixed step. People's inputs by their place in `men`. */
  advance(inputs:readonly(Input|undefined)[],idleLimit=10){
    if(this.phase==='full')return
    this.time+=step
    if(this.phase==='play')this.clock+=step
    else if((this.wait-=step)<=0){
      if(this.phase==='ready'){this.phase='play';this.say('start')}
      else if(Math.max(...this.score)>=winning||this.round>=most){this.phase='full';this.say('end');return}
      else{this.round++;this.lineUp();this.phase='ready';this.wait=2.5}
    }
    const still=this.phase!=='play'
    this.men.forEach((m,i)=>{
      const input=inputs[i]
      if(m.person)m.idle=input&&(Math.hypot(input.u,input.v)>.1||input.throw)?0:m.idle+step
      const c=m.person&&m.idle<idleLimit?input??quiet:this.think(this,i)
      stride(m,c,still)
      if(c.throw)m.asked=this.time
      // A press a moment too early waits for the hand.
      if(!still&&!frozen(m)&&this.time-m.asked<.3&&this.time-m.thrown>=reload)this.toss(m,i)
    })
    this.separate()
    for(const b of this.balls)this.fly(b)
    this.balls=this.balls.filter(b=>b.age<9)
    if(this.phase!=='play')return
    this.care()
    const cold=[0,1].map(t=>this.men.filter(m=>m.team===t&&frozen(m)).length)
    if(cold[0]===side||cold[1]===side||this.clock>=roundSeconds)this.end(cold)
  }
  private end(cold:number[]){
    // Out of time: fewer frozen, then fewer hits. Otherwise nobody gets the round.
    const hits=[0,1].map(t=>this.men.filter(m=>m.team===t).reduce((n,m)=>n+m.hits,0))
    const d=cold[0]-cold[1]||hits[0]-hits[1]
    this.won=d?d<0?0:1:undefined
    if(this.won!==undefined)this.score[this.won]++
    this.phase='round';this.wait=4
    this.say('round',this.won)
  }
  private toss(m:Man,i:number){
    const t=this.men[targetOf(this.men,m)],miss=m.person?.02:.075
    let u=m.u+m.fu*14,v=m.v+m.fv*14
    if(t){
      // Ahead of his run, but never all of it: whoever dodges gets away.
      const d=Math.hypot(t.u-m.u,t.v-m.v)/speed*.6
      u=t.u+t.vu*d;v=t.v+t.vv*d
    }
    const du=u-m.u,dv=v-m.v,d=Math.hypot(du,dv)||1,turn=(this.random()+this.random()-1)*miss,c=Math.cos(turn),s=Math.sin(turn),x=(du*c-dv*s)/d,y=(du*s+dv*c)/d,air=d/speed
    if(t){m.fu=du/d;m.fv=dv/d}
    m.thrown=this.time;m.asked=-9
    this.serial=this.serial%999+1
    this.balls.push({id:this.serial,by:i,u:m.u+x*.4,v:m.v+y*.4,h:hand,vu:x*speed,vv:y*speed,vh:(chest-hand)/air+gravity*air/2,age:0})
    this.say('throw',i)
  }
  private fly(b:Ball){
    b.age+=step
    const u=b.u,v=b.v
    b.vh-=gravity*step
    b.u+=b.vu*step;b.v+=b.vv*step;b.h+=b.vh*step
    if(b.h<radius||Math.abs(b.u)>arena.side+6||Math.abs(b.v)>arena.half+6){b.age=9;return}
    if(covered(u,v,b.u,b.v,b.h)){b.age=9;this.say('wall',undefined,b.by);return}
    const by=this.men[b.by]
    this.men.forEach((m,i)=>{
      if(b.age>=9||m.team===by.team||b.h>tall)return
      if(Math.hypot(m.u-b.u,m.v-b.v)>body+radius)return
      b.age=9
      if(frozen(m)||this.phase!=='play')return
      m.hits++;m.thaw=0;by.tally.hits++
      if(frozen(m))by.tally.froze++
      this.say(frozen(m)?'freeze':'hit',i,b.by)
    })
  }
  /** A team mate who stands beside a frozen man. */
  private care(){
    this.men.forEach((m,i)=>{
      if(!frozen(m))return
      const by=this.men.findIndex(o=>o.team===m.team&&!frozen(o)&&Math.hypot(o.u-m.u,o.v-m.v)<thawReach)
      m.thaw=clamp(m.thaw+(by<0?-.5:1/thawTime)*step,0,1)
      if(by<0||m.thaw<1)return
      m.hits=frozenAt-1;m.thaw=0
      this.men[by].tally.thawed++
      this.say('thaw',i,by)
    })
  }
  private separate(){
    for(let i=0;i<this.men.length;i++)for(let j=i+1;j<this.men.length;j++){
      const a=this.men[i],b=this.men[j],du=b.u-a.u,dv=b.v-a.v,d=Math.hypot(du,dv)
      if(d>=.72)continue
      const push=(.72-d)/2,x=d>1e-4?du/d:1,y=d>1e-4?dv/d:0
      a.u-=x*push;a.v-=y*push;b.u+=x*push;b.v+=y*push
      keepIn(a);keepIn(b)
    }
  }
}
export const quiet:Input={u:0,v:0,throw:false}
