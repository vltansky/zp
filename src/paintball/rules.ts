import {step} from '../modes/wire.ts'

// Paintball: four against four between inflatable bunkers. One ball and you are out
// until the next round. A round goes to the side that is left, or that carries the
// flag from the middle to the other side's base. Everybody aims for themselves:
// the relay flies every ball and decides what it meets. No DOM and no Three.js: the
// relay and the page run the same rules.
//
// Directions as in five-a-side: u across to the east, v along to the south, h up.
// Team 0 starts at -v and team 1 at +v. Yaw 0 looks along +v, and grows towards +u.

export const arena={half:22,side:13},side=4
/** First to this many rounds, and never more rounds than `most`. */
export const winning=4,most=7
export const roundSeconds=80
/** Balls in the hopper, spare pods for a round, seconds to pour one in and between two balls. */
export const hopper=30,pods=2,loadTime=1.7,rate=.17
export const speed=55
const gravity=9.81
const pace=5.1,firing=3.3,low=1.9,body=.36,wide=.3,ballSize=.04
/** How tall a man is for a ball, and where his own leaves, standing and crouching. */
const tall=1.78,small=1.2
export const muzzle=1.42,lowMuzzle=.9
/** Where those who are out wait for the next round, beside the field. */
const bench=arena.side+1.9
/** How near the flag is picked up, and the other side's base it has to reach. */
const flagReach=.95
export const base={v:arena.half-2.4,u:3.4}
const spread=.008,moving=.022

/** Bunkers: middle, half sizes, height. A round one has `a` for its radius. */
export type Block={u:number,v:number,a:number,b:number,h:number,round?:true}
const half:Block[]=[
  {u:-5.5,v:-17,a:1.1,b:.4,h:1.75},{u:5,v:-17.4,a:1.1,b:.4,h:1.75},
  {u:0,v:-14.4,a:.65,b:.65,h:1.75,round:true},{u:-9.6,v:-13.2,a:.65,b:.65,h:1.75,round:true},{u:9.8,v:-12.4,a:.65,b:.65,h:1.75,round:true},
  {u:-4.6,v:-10.8,a:1.2,b:.38,h:1.15},{u:4.8,v:-10.2,a:1.2,b:.38,h:1.15},
  {u:.3,v:-7.4,a:.65,b:.65,h:1.75,round:true},{u:10.9,v:-6.4,a:.65,b:.65,h:1.75,round:true},
  {u:-5.6,v:-5.2,a:.42,b:1.05,h:1.75},{u:5.4,v:-4.6,a:1.1,b:.38,h:1.15},
  // The snake: long and low, along the edge.
  {u:-10.9,v:-3.6,a:.42,b:2.5,h:1.1},
  {u:-2.1,v:-2.3,a:.9,b:.36,h:1.15}]
export const blocks:readonly Block[]=[...half,...half.map(b=>({...b,u:-b.u,v:-b.v}))]

export type Input={u:number,v:number,fire:boolean,crouch:boolean,load:boolean,
  /** Where the ball goes. Without a yaw it stays where it was. */
  yaw?:number,pitch:number}
export type Tally={outs:number,flags:number,shots:number}
export type Gun={paint:number,pods:number,/** Seconds until the hopper is full, or until the next ball. */loading:number,wait:number,shots:number}
export type Man=Gun&{team:0|1,place:number,u:number,v:number,vu:number,vv:number,yaw:number,pitch:number,
  crouch:boolean,out:boolean,/** Carries the flag. */flag:boolean,
  person:boolean,idle:number,tally:Tally,mind:Mind}
/** What a bot remembers. */
type Mind={look:number,foe:number,since:number,near:number,u:number,v:number,post:number,until:number,step:'go'|'hide'|'peek',peeks:number,side:number,miss:number,rise:number,patience:number}
export type Ball={by:number,u:number,v:number,h:number,vu:number,vv:number,vh:number,age:number}
export type Phase='ready'|'play'|'round'|'full'
export type Happening={kind:'shot',man:number,yaw:number,pitch:number,u:number,v:number,h:number}
  |{kind:'out',man:number,by:number,h:number}|{kind:'flag'|'drop'|'hung',man:number}|{kind:'start'|'end'}|{kind:'round',man?:number}

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export const toward=(team:0|1)=>team?-1:1
export const mostly=(m:{crouch:boolean})=>m.crouch?small:tall
const starts=[[-7.5,-20],[-2.4,-20.4],[2.4,-20.4],[7.5,-20]] as const

/** One step of a man's own movement. The page runs it too, before the relay has answered. */
export function stride(m:Pick<Man,'u'|'v'|'vu'|'vv'|'yaw'|'pitch'|'crouch'|'flag'>,c:Input,still:boolean){
  const wish=Math.hypot(c.u,c.v),k=wish>1?1/wish:1
  m.crouch=c.crouch
  if(c.yaw!==undefined){m.yaw=c.yaw;m.pitch=c.pitch}
  const top=still?0:(c.crouch?low:c.fire?firing:pace)*(m.flag?.9:1),grip=1-Math.exp(-step*(wish?11:14))
  m.vu+=(c.u*k*top-m.vu)*grip;m.vv+=(c.v*k*top-m.vv)*grip
  m.u+=m.vu*step;m.v+=m.vv*step
  keepIn(m)
}
function keepIn(m:{u:number,v:number}){
  m.u=clamp(m.u,-arena.side+body,arena.side-body);m.v=clamp(m.v,-arena.half+body,arena.half-body)
  for(const b of blocks){
    const du=m.u-b.u,dv=m.v-b.v
    if(b.round){
      const d=Math.hypot(du,dv),r=b.a+body
      if(d<r){const k=d>1e-4?r/d:0;m.u=b.u+(k?du*k:r);m.v=b.v+dv*k}
      continue
    }
    const a=b.a+body-Math.abs(du),c=b.b+body-Math.abs(dv)
    if(a<=0||c<=0)continue
    // Out by the shorter way.
    if(a<c)m.u+=du<0?-a:a;else m.v+=dv<0?-c:c
  }
}
/** One step of the marker: true when a ball leaves it. The page runs it too. */
export function work(g:Gun,c:Pick<Input,'fire'|'load'>){
  g.wait=Math.max(0,g.wait-step)
  if(g.loading>0){
    if((g.loading-=step)>0)return false
    g.loading=0;g.paint=hopper
  }
  if((c.load&&g.paint<hopper||!g.paint)&&g.pods>0){g.pods--;g.loading=loadTime;return false}
  if(!c.fire||g.wait>0||!g.paint)return false
  g.paint--;g.shots++;g.wait+=rate
  return true
}
const noise=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
/** Where a ball really goes. It depends only on who and which ball, so the page sees the same. */
export function scatter(i:number,g:Gun,m:{vu:number,vv:number,yaw:number,pitch:number}){
  const k=spread+moving*Math.min(1,Math.hypot(m.vu,m.vv)/pace),n=i*977+g.shots
  return {yaw:Math.round((m.yaw+(noise(n)+noise(n+.37)-1)*k)*1000)/1000,pitch:Math.round((m.pitch+(noise(n+.61)+noise(n+.83)-1)*k*.7)*1000)/1000}
}
export function ballOf(s:Extract<Happening,{kind:'shot'}>):Ball{
  const flat=Math.cos(s.pitch)*speed
  return {by:s.man,u:s.u,v:s.v,h:s.h,vu:Math.sin(s.yaw)*flat,vv:Math.cos(s.yaw)*flat,vh:Math.sin(s.pitch)*speed,age:0}
}
/** The pitch that brings a ball to a height at a distance. */
export function pitchTo(flat:number,rise:number){
  const t=Math.max(flat,.5)/speed
  return Math.atan2(rise+gravity*t*t/2,Math.max(flat,.5))
}
export type Mark={t:number,nu:number,nv:number,nh:number}
/** Where a straight way first meets this bunker, as a part of the way, and the side it meets. */
export function meets(b:Block,u:number,v:number,h:number,du:number,dv:number,dh:number):Mark|undefined{
  let from=-Infinity,to=Infinity,nu=0,nv=0,nh=0
  const slab=(p:number,d:number,r:number,set:(s:number)=>void)=>{
    if(Math.abs(d)<1e-9)return Math.abs(p)<r
    const a=(-Math.sign(d)*r-p)/d,z=(Math.sign(d)*r-p)/d
    if(a>from){from=a;nu=nv=nh=0;set(-Math.sign(d))}
    to=Math.min(to,z)
    return from<to
  }
  if(!slab(h-b.h/2,dh,b.h/2,s=>{nh=s}))return
  if(b.round){
    const pu=u-b.u,pv=v-b.v,a=du*du+dv*dv,q=pu*du+pv*dv,c=pu*pu+pv*pv-b.a*b.a,w=q*q-a*c
    if(a<1e-12){if(c>0)return}
    else{
      if(w<=0)return
      const r=Math.sqrt(w),near=(-q-r)/a
      if(near>from){from=near;nh=0;nu=(pu+du*near)/b.a;nv=(pv+dv*near)/b.a}
      to=Math.min(to,(-q+r)/a)
    }
  }else if(!slab(u-b.u,du,b.a,s=>{nu=s})||!slab(v-b.v,dv,b.b,s=>{nv=s}))return
  return from<to&&from>=0&&from<=1?{t:from,nu,nv,nh}:undefined
}
/** The first bunker on a straight way. */
export function cover(u:number,v:number,h:number,du:number,dv:number,dh:number){
  let first:Mark|undefined
  const reach=Math.hypot(du,dv)
  for(const b of blocks){
    // Most are far from the way: a quick look first.
    const pu=b.u-u,pv=b.v-v,r=Math.hypot(b.a,b.b)
    if(Math.hypot(pu,pv)>reach+r||reach>1e-9&&Math.abs(pu*dv-pv*du)/reach>r)continue
    const m=meets(b,u,v,h,du,dv,dh)
    if(m&&(!first||m.t<first.t))first=m
  }
  return first
}
/** Where a straight way enters a man, as a part of it. */
export function strikes(m:{u:number,v:number,crouch:boolean},u:number,v:number,h:number,du:number,dv:number,dh:number){
  const pu=u-m.u,pv=v-m.v,r=wide+ballSize,a=du*du+dv*dv,q=pu*du+pv*dv,c=pu*pu+pv*pv-r*r,w=q*q-a*c
  if(w<=0||a<1e-12)return
  const t=Math.max(0,(-q-Math.sqrt(w))/a),z=(-q+Math.sqrt(w))/a
  if(t>1||z<0)return
  // The head is narrower than the shoulders, and the legs are not a wall: only the height counts.
  const at=h+dh*t
  return at>.1&&at<mostly(m)?t:undefined
}
/** One step of a ball between the bunkers. What it met, if it ends here. */
export function travel(b:Ball):Mark&{u:number,v:number,h:number}|undefined{
  b.age+=step
  b.vh-=gravity*step
  const {u,v,h}=b,du=b.vu*step,dv=b.vv*step,dh=b.vh*step
  let m=cover(u,v,h,du,dv,dh)
  if(h+dh<0&&(!m||h/-dh<m.t))m={t:h/-dh,nu:0,nv:0,nh:1}
  const t=m?.t??1
  b.u+=du*t;b.v+=dv*t;b.h+=dh*t
  return m&&{...m,u:b.u,v:b.v,h:b.h}
}
export const flown=(b:Ball)=>b.age>1.6||Math.abs(b.u)>arena.side+14||Math.abs(b.v)>arena.half+14

function dice(seed:number){
  let s=seed>>>0
  return ()=>{
    s=s+0x6d2b79f5>>>0
    let t=Math.imul(s^s>>>15,s|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const freshGun=():Gun=>({paint:hopper,pods,loading:0,wait:0,shots:0})
const freshMind=():Mind=>({look:0,foe:-1,since:0,near:0,u:0,v:0,post:-1,until:0,step:'go',peeks:0,side:1,miss:0,rise:0,patience:0})

export class Game{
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
  /** Where the flag is, and who has it. */
  readonly flag={u:0,v:0,by:-1}
  happenings:Happening[]=[]
  readonly random:()=>number
  private readonly think:(g:Game,i:number)=>Input
  constructor(o:{seed:number,bots:(g:Game,i:number)=>Input}){
    this.random=dice(o.seed)
    this.think=o.bots
    this.men=Array.from({length:side*2},(_,i)=>({...freshGun(),team:(i<side?0:1) as 0|1,place:i%side,u:0,v:0,vu:0,vv:0,yaw:0,pitch:0,crouch:false,out:false,flag:false,
      person:false,idle:0,tally:{outs:0,flags:0,shots:0},mind:freshMind()}))
    this.lineUp()
  }
  /** A person takes the place from a bot, or gives it back. Nothing else changes. */
  seat(i:number,person:boolean){const m=this.men[i];m.person=person;m.idle=0;m.mind=freshMind()}
  alive(team:0|1){return this.men.reduce((n,m)=>n+Number(m.team===team&&!m.out),0)}
  private lineUp(){
    for(const m of this.men){
      const d=toward(m.team),[u,v]=starts[m.place]
      // The count of balls goes on: it is also what makes every ball different.
      Object.assign(m,freshGun(),{shots:m.shots,u:u*d,v:v*d,vu:0,vv:0,yaw:m.team?Math.PI:0,pitch:0,crouch:false,out:false,flag:false,mind:freshMind()})
    }
    this.balls=[];this.clock=0
    Object.assign(this.flag,{u:0,v:0,by:-1})
  }
  /** One fixed step. People's inputs by their place in `men`. */
  advance(inputs:readonly(Input|undefined)[],idleLimit=10){
    if(this.phase==='full')return
    this.time+=step
    if(this.phase==='play')this.clock+=step
    else if((this.wait-=step)<=0){
      if(this.phase==='ready'){this.phase='play';this.happenings.push({kind:'start'})}
      else if(Math.max(...this.score)>=winning||this.round>=most){this.phase='full';this.happenings.push({kind:'end'});return}
      else{this.round++;this.lineUp();this.phase='ready';this.wait=3}
    }
    const still=this.phase==='ready'
    this.men.forEach((m,i)=>{
      const input=inputs[i],turned=input?.yaw!==undefined&&Math.abs(Math.sin(input.yaw-m.yaw))+Math.abs(input.pitch-m.pitch)>.004
      // Who is out has nothing to press.
      if(m.person&&!m.out)m.idle=input&&(Math.hypot(input.u,input.v)>.1||input.fire||turned)?0:m.idle+step
      if(m.out)return this.leave(m)
      const c=m.person&&m.idle<idleLimit?input??quiet:this.think(this,i)
      stride(m,c,still)
      if(this.phase==='play'&&work(m,c))this.shoot(m,i)
    })
    this.separate()
    this.balls=this.balls.filter(b=>!this.fly(b))
    if(this.phase!=='play')return
    this.carry()
    if(this.phase!=='play')return
    const left=[this.alive(0),this.alive(1)]
    if(!left[0]||!left[1]||this.clock>=roundSeconds)this.end(left[0]===left[1]?undefined:left[0]>left[1]?0:1)
  }
  private end(won:0|1|undefined){
    this.won=won
    if(won!==undefined)this.score[won]++
    this.phase='round';this.wait=4.5
    this.happenings.push({kind:'round',man:won})
  }
  /** Hands up and off the field by the nearer side, past everybody else. */
  private leave(m:Man){
    const u=m.u<0?-bench:bench,v=clamp(m.v,-arena.half+3+m.place*1.1,arena.half-3-m.place*1.1),du=u-m.u,dv=v-m.v,d=Math.hypot(du,dv),k=d>.15?3.4/d:0
    m.vu=du*k;m.vv=dv*k;m.crouch=false
    m.u+=m.vu*step;m.v+=m.vv*step
    m.yaw=k?Math.atan2(du,dv):u<0?Math.PI/2:-Math.PI/2
  }
  private shoot(m:Man,i:number){
    const round=(x:number)=>Math.round(x*100)/100
    // Whole centimetres, as the pages get them: then both fly the same ball.
    const shot={kind:'shot' as const,man:i,...scatter(i,m,m),u:round(m.u),v:round(m.v),h:m.crouch?lowMuzzle:muzzle}
    m.tally.shots++
    this.balls.push(ballOf(shot));this.happenings.push(shot)
  }
  /** True when the ball is done. */
  private fly(b:Ball){
    const {u,v,h}=b,mark=travel(b),du=b.u-u,dv=b.v-v,dh=b.h-h,team=this.men[b.by].team
    let hit=-1,first=Infinity
    this.men.forEach((m,i)=>{
      if(m.out||m.team===team)return
      const t=strikes(m,u,v,h,du,dv,dh)
      if(t!==undefined&&t<first){first=t;hit=i}
    })
    if(hit<0)return !!mark||flown(b)
    if(this.phase==='play'){
      const m=this.men[hit]
      m.out=true;this.men[b.by].tally.outs++
      this.happenings.push({kind:'out',man:hit,by:b.by,h:h+dh*first})
      if(m.flag){m.flag=false;Object.assign(this.flag,{u:m.u,v:m.v,by:-1});this.happenings.push({kind:'drop',man:hit})}
    }
    return true
  }
  private carry(){
    const {flag}=this
    if(flag.by<0){
      let near=flagReach
      this.men.forEach((m,i)=>{const d=Math.hypot(m.u-flag.u,m.v-flag.v);if(!m.out&&d<near){near=d;flag.by=i}})
      if(flag.by<0)return
      this.men[flag.by].flag=true
      this.happenings.push({kind:'flag',man:flag.by})
    }
    const m=this.men[flag.by]
    flag.u=m.u;flag.v=m.v
    if(m.v*toward(m.team)<base.v||Math.abs(m.u)>base.u)return
    m.tally.flags++
    this.happenings.push({kind:'hung',man:flag.by})
    this.end(m.team)
  }
  private separate(){
    for(let i=0;i<this.men.length;i++)for(let j=i+1;j<this.men.length;j++){
      const a=this.men[i],b=this.men[j]
      if(a.out||b.out)continue
      const du=b.u-a.u,dv=b.v-a.v,d=Math.hypot(du,dv)
      if(d>=.7)continue
      const push=(.7-d)/2,x=d>1e-4?du/d:1,y=d>1e-4?dv/d:0
      a.u-=x*push;a.v-=y*push;b.u+=x*push;b.v+=y*push
      keepIn(a);keepIn(b)
    }
  }
}
export const quiet:Input={u:0,v:0,fire:false,crouch:false,load:false,pitch:0}
