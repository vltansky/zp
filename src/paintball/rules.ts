// «Прапорець»: the rules of the paintball match, without DOM or Three.js, so that
// the relay and the page run the same ones. One flag in the middle; carry it to
// the mat of the other side. One hit paints you and sends you back to your start.
// The same seed and inputs give the same match. docs/paintball.md.
import {field,firstBunker,onMat,pushOut,spawn,throughCan} from './field.ts'

export const step=1/60,most=5,seats=most*2
const steps=(seconds:number)=>Math.round(seconds*60)
export const matchSeconds=240,roundSeconds=75,goalFlags=3
const pace={run:5.2,flag:4.4}
export const gun={speed:28,drop:7,life:steps(1.2),gap:steps(.25),load:12,refill:steps(1.5),
  /** Radians: standing and at a full run. */
  spread:[1.2*Math.PI/180,3*Math.PI/180]}
export const body={r:.35,h:1.8}
const ballRadius=.05
/** A painted player stands aside, then begins at the own start, safe for a moment. */
export const outSteps=steps(5),safeSteps=steps(1.5)
/** A flag on the grass goes home after this. */
const flagWait=steps(6),reach=1
/** A ball is helped on its way by what its shooter sees late, never by more than this. */
const mostLead=9
const idleLimit=steps(10)

export type Input={u:number,v:number,
  /** Where the barrel looks: 0 is along u, a quarter turn is along v; up is positive. */
  yaw:number,pitch:number,fire:boolean,refill:boolean}
export type Tally={hits:number,painted:number,flags:number,shots:number}
export type State='in'|'out'|'safe'|'bench'
export type Man={team:0|1,place:number,u:number,v:number,vu:number,vv:number,yaw:number,pitch:number,
  state:State,
  /** Steps left of being out or safe. */
  left:number,
  /** Steps until the next ball, balls left, steps left of a refill. */
  cool:number,ammo:number,refill:number,
  /** Balls since the match began. Names a ball together with the man, and sets its spread. */
  shots:number,
  person:boolean,idle:number,
  /** Where the last input looked: who neither walks, fires nor looks round is idle. */
  look:number,
  /** Steps this man's screen is behind the match. */
  lag:number,
  tally:Tally,mind:Mind}
/** What a bot remembers. */
type Mind={think:number,goal?:[number,number],target:number,react:number,burst:number,rest:number,
  missYaw:number,missPitch:number,dodge:number,dodgeU:number,dodgeV:number,stepU:number,stepV:number}
export type Ball={man:number,n:number,team:0|1,u:number,v:number,h:number,du:number,dv:number,dh:number,left:number}
export type Shot={man:number,n:number,tick:number,lead:number,u:number,v:number,h:number,yaw:number,pitch:number}
export type Phase='ready'|'play'|'flag'|'time'|'full'
export type Happening={kind:'hit',man:number,n:number,who:number,u:number,v:number,h:number}|
  {kind:'take'|'drop'|'home'|'score',man:number}|{kind:'go'|'time'|'full',man:-1}

export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export const turnTo=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
function dice(seed:number){
  let s=seed>>>0
  return ()=>{
    s=s+0x6d2b79f5>>>0
    let t=Math.imul(s^s>>>15,s|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export const muzzleHeight=1.38
/** Where a ball leaves the barrel. */
export const muzzle=(m:{u:number,v:number},yaw:number):[number,number]=>[m.u+.42*Math.cos(yaw)-.14*Math.sin(yaw),m.v+.42*Math.sin(yaw)+.14*Math.cos(yaw)]

/** One step of a player's own movement and gun. The match runs it, and so does the
 * page that shows a person their next steps before the relay has answered. Returns
 * the aim of a ball that leaves the barrel, with its spread. */
export function act(m:Man,i:number,c:Input,g:{play:boolean,still:boolean,holds:boolean}):[yaw:number,pitch:number]|undefined{
  const wish=Math.hypot(c.u,c.v),k=wish>1?1/wish:1,here=m.state==='in'||m.state==='safe'
  m.yaw=c.yaw;m.pitch=clamp(c.pitch,-1.2,1.2)
  const top=g.still||!here?0:(g.holds?pace.flag:pace.run)*k,grip=1-Math.exp(-step*(wish>.05?11:14))
  m.vu+=(c.u*top-m.vu)*grip;m.vv+=(c.v*top-m.vv)*grip
  if(here){
    m.u+=m.vu*step;m.v+=m.vv*step
    pushOut(m,body.r)
  }else m.vu=m.vv=0
  if(m.left>0)m.left--
  if(m.state==='safe'&&!m.left)m.state='in'
  if(m.cool>0)m.cool--
  if(m.refill>0&&!--m.refill)m.ammo=gun.load
  if(!here||!g.play)return
  if(c.refill&&!m.refill&&m.ammo<gun.load)m.refill=gun.refill
  if(!c.fire||m.cool||m.refill||!m.ammo)return
  m.cool=gun.gap;m.ammo--;m.shots++
  if(!m.ammo)m.refill=gun.refill
  // The first ball gives up the protection.
  if(m.state==='safe'){m.state='in';m.left=0}
  const r=dice(i*7919+m.shots*104729),angle=r()*Math.PI*2,part=Math.min(1,Math.hypot(m.vu,m.vv)/pace.run)
  const wide=Math.sqrt(r())*(gun.spread[0]+(gun.spread[1]-gun.spread[0])*part)
  return [m.yaw+wide*Math.cos(angle),m.pitch+wide*Math.sin(angle)]
}

export function ballOf(s:Shot,team:0|1):Ball{
  const flat=gun.speed*Math.cos(s.pitch)
  return {man:s.man,n:s.n,team,u:s.u,v:s.v,h:s.h,du:flat*Math.cos(s.yaw),dv:flat*Math.sin(s.yaw),dh:gun.speed*Math.sin(s.pitch),left:gun.life}
}
export type Stop={u:number,v:number,h:number,what:'man'|'bunker'|'ground'|'net',who:number,top:boolean}
/** One step of a ball. What it meets first ends it. `men` are those it can paint. */
export function fly(b:Ball,men:readonly {u:number,v:number}[],can:(i:number)=>boolean):Stop|undefined{
  const p={u:b.u,v:b.v,h:b.h,du:b.du*step,dv:b.dv*step,dh:b.dh*step-gun.drop*step*step/2}
  b.dh-=gun.drop*step;b.left--
  let at=1,what:Stop['what']|undefined,who=-1,top=false
  if(p.h+p.dh<=ballRadius){at=clamp((p.h-ballRadius)/-p.dh,0,1);what='ground'}
  const k=firstBunker(p,ballRadius)
  if(k&&k.at<=at){at=k.at;what='bunker';who=k.bunker;top=k.top}
  for(let i=0;i<men.length;i++){
    if(!can(i))continue
    const m=men[i]
    if(Math.abs(m.u-b.u)>1.2||Math.abs(m.v-b.v)>1.2)continue
    const span=throughCan(p,m.u,m.v,body.r+ballRadius)
    if(!span)continue
    const t=Math.max(0,span[0]),h=p.h+p.dh*t
    if(t<=at&&h<body.h&&h>0){at=t;what='man';who=i;top=false}
  }
  b.u+=p.du*at;b.v+=p.dv*at;b.h+=p.dh*at
  if(!what&&(Math.abs(b.u)>field.half+.6||Math.abs(b.v)>field.side+.6))what='net'
  return what?{u:b.u,v:b.v,h:b.h,what,who,top}:undefined
}

const fresh=():Mind=>({think:0,target:-1,react:0,burst:0,rest:0,missYaw:0,missPitch:0,dodge:0,dodgeU:0,dodgeV:0,stepU:0,stepV:0})
export class Match{
  readonly men:Man[]
  balls:Ball[]=[]
  readonly flag={u:0,v:0,holder:-1,wait:0}
  phase:Phase='ready'
  /** Steps left of a phase that is not play. */
  wait=steps(3)
  tick=0
  /** Steps played, of the match and of this round. */
  clock=0;round=0
  /** Players on each side right now. */
  size=3
  readonly score:[number,number]=[0,0]
  happenings:Happening[]=[]
  /** Balls fired since the last look. */
  shots:Shot[]=[]
  readonly random:()=>number
  private readonly think:(m:Match,i:number)=>Input
  /** Where everybody stood lately, for balls that start a moment ago. */
  private past:Float32Array[]=[]
  constructor(o:{seed:number,bots:(m:Match,i:number)=>Input}){
    this.random=dice(o.seed);this.think=o.bots
    this.men=Array.from({length:seats},(_,i)=>({team:(i<most?0:1) as 0|1,place:i%most,u:0,v:0,vu:0,vv:0,yaw:0,pitch:0,state:'bench',left:0,
      cool:0,ammo:gun.load,refill:0,shots:0,person:false,idle:0,look:0,lag:0,tally:{hits:0,painted:0,flags:0,shots:0},mind:fresh()}))
    this.lineUp()
  }
  get left(){return matchSeconds-this.clock/60}
  /** A person takes the place from a bot, or gives it back. */
  seat(i:number,person:boolean){
    const m=this.men[i]
    m.person=person;m.idle=0;m.lag=0;m.mind=fresh()
    this.fit(false)
  }
  /** One more than the people of the fuller side: 3 to 5. It grows at once and shrinks between rounds. */
  private fit(shrink:boolean){
    const count=(t:number)=>this.men.filter(m=>m.team===t&&m.person).length
    // Nobody is left on the bench because others took the first places.
    const last=this.men.reduce((n,m)=>m.person?Math.max(n,m.place+1):n,0)
    const want=clamp(Math.max(count(0),count(1))+1,Math.max(3,last),most)
    if(want>this.size||shrink)this.size=want
    this.men.forEach((m,i)=>{
      if(m.place>=this.size){if(m.state!=='bench'){this.drop(i);m.state='bench'}}
      else if(m.state==='bench')this.enter(m)
    })
  }
  private enter(m:Man){
    ;[m.u,m.v]=spawn(m.team,m.place)
    m.vu=m.vv=0;m.state='safe';m.left=safeSteps;m.cool=m.refill=0;m.ammo=gun.load
    if(!m.person){m.yaw=m.team?Math.PI:0;m.pitch=0}
    m.mind=fresh()
  }
  private lineUp(){
    this.fit(true)
    for(const m of this.men)if(m.state!=='bench')this.enter(m)
    Object.assign(this.flag,{u:0,v:0,holder:-1,wait:0})
    this.balls=[];this.round=0;this.past=[]
    this.phase='ready';this.wait=steps(3)
  }
  private drop(i:number){
    const f=this.flag
    if(f.holder!==i)return
    const m=this.men[i]
    f.holder=-1;f.u=m.u;f.v=m.v;f.wait=flagWait
    this.happenings.push({kind:'drop',man:i})
  }
  /** One fixed step. People's inputs by their place in `men`. */
  advance(inputs:readonly(Input|undefined)[]){
    if(this.phase==='full')return
    this.tick++
    if(this.phase==='play'){
      this.clock++;this.round++
      if(this.clock>=matchSeconds*60)return this.finish()
    }else if(--this.wait<=0){
      if(this.phase==='ready'){this.phase='play';this.happenings.push({kind:'go',man:-1})}
      else if(this.score.some(n=>n>=goalFlags))return this.finish()
      else this.lineUp()
    }
    const play=this.phase==='play',still=this.phase==='ready'
    for(let k=0;k<seats;k++){
      // The sides take turns to go first.
      const i=this.tick&1?seats-1-k:k,m=this.men[i]
      if(m.state==='bench')continue
      const input=inputs[i]
      if(m.person){
        m.idle=input&&(Math.hypot(input.u,input.v)>.1||input.fire||input.refill||Math.abs(turnTo(m.look,input.yaw))>.002)?0:m.idle+1
        if(input)m.look=input.yaw
      }
      const c=m.person&&m.idle<idleLimit?input??{...quiet,yaw:m.yaw,pitch:m.pitch}:this.think(this,i)
      const aim=act(m,i,c,{play,still,holds:this.flag.holder===i})
      if(aim)this.shoot(m,i,aim)
      if(m.state==='out'&&!m.left)this.enter(m)
    }
    this.separate()
    const row=this.past.length>mostLead?this.past.pop()!:new Float32Array(seats*2)
    this.men.forEach((m,i)=>{row[i*2]=m.u;row[i*2+1]=m.v})
    this.past.unshift(row)
    this.balls=this.balls.filter(b=>this.move(b))
    if(play)this.carry()
  }
  private finish(){
    this.phase='full';this.balls=[]
    this.happenings.push({kind:'full',man:-1})
  }
  private shoot(m:Man,i:number,[yaw,pitch]:[number,number]){
    const [u,v]=muzzle(m,m.yaw),lead=m.person?clamp(Math.round(m.lag),0,mostLead):0
    const s:Shot={man:i,n:m.shots,tick:this.tick,lead,u,v,h:muzzleHeight,yaw,pitch}
    m.tally.shots++
    this.shots.push(s)
    // The barrel may reach over a bunker the shooter stands at, never through it.
    const wall=firstBunker({u:m.u,v:m.v,h:s.h,du:u-m.u,dv:v-m.v,dh:0},ballRadius)
    if(wall)return
    const b=ballOf(s,m.team)
    // What the shooter saw: the others where they stood then, for the first steps only.
    for(let k=lead;k>0;k--)if(!this.move(b,k))return
    this.balls.push(b)
  }
  /** False when the ball is gone. */
  private move(b:Ball,ago=0){
    const then=ago?this.past[Math.min(ago,this.past.length)-1]:undefined
    const at=then?this.men.map((_,i)=>({u:then[i*2],v:then[i*2+1]})):this.men
    const end=fly(b,at,i=>this.men[i].team!==b.team&&this.men[i].state==='in')
    if(end?.what==='man'&&this.phase==='play')this.paint(b,end)
    return !end&&b.left>0
  }
  private paint(b:Ball,end:Stop){
    const m=this.men[end.who],by=this.men[b.man]
    this.happenings.push({kind:'hit',man:b.man,n:b.n,who:end.who,u:end.u,v:end.v,h:end.h})
    by.tally.hits++;m.tally.painted++
    this.drop(end.who)
    m.state='out';m.left=outSteps;m.vu=m.vv=0
  }
  private separate(){
    for(let i=0;i<seats;i++)for(let j=i+1;j<seats;j++){
      const a=this.men[i],b=this.men[j]
      if(a.state==='bench'||b.state==='bench'||a.state==='out'||b.state==='out')continue
      const du=b.u-a.u,dv=b.v-a.v,d=Math.hypot(du,dv)
      if(d>=body.r*2)continue
      const push=(body.r*2-d)/2,x=d>1e-4?du/d:1,y=d>1e-4?dv/d:0
      a.u-=x*push;a.v-=y*push;b.u+=x*push;b.v+=y*push
      pushOut(a,body.r);pushOut(b,body.r)
    }
  }
  private carry(){
    const f=this.flag
    if(f.holder>=0){
      const m=this.men[f.holder]
      f.u=m.u;f.v=m.v
      if(onMat(m.team,m.u,m.v)){
        this.score[m.team]++;m.tally.flags++
        this.happenings.push({kind:'score',man:f.holder})
        this.phase='flag';this.wait=steps(3.5)
        return
      }
    }else{
      if(f.wait&&!--f.wait){f.u=f.v=0;this.happenings.push({kind:'home',man:-1})}
      let best=reach
      // From a random one on: both sides often arrive in the same step.
      const first=Math.floor(this.random()*seats)
      for(let k=0;k<seats;k++){
        const i=(first+k)%seats,m=this.men[i],d=Math.hypot(m.u-f.u,m.v-f.v)
        if((m.state==='in'||m.state==='safe')&&d<best-1e-6){best=d;f.holder=i}
      }
      if(f.holder>=0){f.wait=0;this.happenings.push({kind:'take',man:f.holder})}
    }
    if(this.round>=roundSeconds*60){
      this.phase='time';this.wait=steps(2.5)
      this.happenings.push({kind:'time',man:-1})
    }
  }
  /** Flags first, then hits. */
  get winner():0|1|undefined{
    const [a,b]=this.score,hits=(t:number)=>this.men.reduce((n,m)=>n+(m.team===t?m.tally.hits:0),0)
    const d=a-b||hits(0)-hits(1)
    return d?d>0?0:1:undefined
  }
}
export const quiet:Input={u:0,v:0,yaw:0,pitch:0,fire:false,refill:false}
/** The aim that carries a ball from the barrel to a point, with its drop. */
export function aimAt(m:{u:number,v:number},u:number,v:number,h:number,yaw=Math.atan2(v-m.v,u-m.u)):[yaw:number,pitch:number]{
  const [a,b]=muzzle(m,yaw),du=u-a,dv=v-b,d=Math.max(.3,Math.hypot(du,dv)),t=d/gun.speed
  return [Math.atan2(dv,du),Math.atan2(h-muzzleHeight+gun.drop*t*t/2,d)]
}
