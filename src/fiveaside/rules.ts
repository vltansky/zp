// Five-a-side: the rules and the physics, without DOM or Three.js, so that the
// page and later the relay can run the same match. Every footballer is either a
// person or a bot (bots.ts). The same seed and inputs give the same match.
//
// Arena directions: u across the pitch to the east, v along it to the south, h up.
// Team 0 attacks to +v, team 1 to -v. Place 0 of a team is its keeper.

export const pitch={half:21,side:13,goal:2,bar:2.1,board:1.1}
export const step=1/60,side=5,radius=.11
export const matchSeconds=300
/** A person who does nothing for this long is played by a bot until they move. */
const idleLimit=10

export type Input={u:number,v:number,sprint:boolean,
  /** Presses. They wait a moment for the ball to arrive. */
  pass:boolean,tackle:boolean,
  /** Strength of a released shot, 0 for none. */
  shoot:number}
export type Tally={goals:number,assists:number,tackles:number,saves:number,passes:number}
export type State='free'|'tackle'|'down'|'dive'
export type Man={team:0|1,place:number,u:number,v:number,vu:number,vv:number,
  /** Where he faces, a unit vector. */
  fu:number,fv:number,
  state:State,left:number,
  /** The ball does not stick to him until this moment. */
  lock:number,
  /** Moment of the last kick, for the picture. */
  kicked:number,
  /** It was a pass. */
  passed:boolean,
  stamina:number,person:boolean,idle:number,
  /** He asks for the ball until this moment. */
  calls:number,
  waiting?:{kind:'pass'|'shoot',power:number,until:number},
  lastTackle:number,held:number,tally:Tally,
  /** Bot memory. */
  next:number,drift:number}
export type Phase='kickoff'|'play'|'goal'|'out'|'full'
export type Happening={kind:'kick'|'pass'|'shot'|'post'|'board'|'tackle'|'save'|'goal'|'out'|'kickoff'|'whistle',power:number,man?:number,team?:0|1}

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export const toward=(team:0|1)=>team?-1:1
/** Starting places: along the attack from the middle, and across. */
const places=[[-19.6,0],[-12,0],[-6,-7],[-6,7],[-2.2,0]] as const

function keepIn(m:Man){
  m.u=clamp(m.u,-pitch.side+.35,pitch.side-.35)
  m.v=clamp(m.v,-pitch.half+.35,pitch.half-.35)
  if(!m.place){
    const home=-toward(m.team)*pitch.half
    m.v=clamp(m.v,Math.min(home,home+toward(m.team)*7),Math.max(home,home+toward(m.team)*7))
  }
}
/** One step of a man's own movement. The match runs it, and so does the page that
 * shows a person their next steps before the server has answered (mirror.ts). */
export function stride(m:Man,c:Input,g:{time:number,mine:boolean,play:boolean,still:boolean,ball:{u:number,v:number}},reach?:()=>void){
  let du=c.u,dv=c.v
  const wish=Math.hypot(du,dv)
  if(wish>1){du/=wish;dv/=wish}
  if(m.state!=='free'){
    m.left-=step
    const slow=m.state==='tackle'?1.2:m.state==='dive'?2.5:7
    m.vu*=1-slow*step;m.vv*=1-slow*step
    if(m.state==='tackle')reach?.()
    if(m.left<=0){
      // A tackle that found nothing leaves him on the ground for a moment.
      if(m.state==='tackle'){m.state='down';m.left=.3}else m.state='free'
    }
  }else{
    const length=Math.min(1,wish),run=c.sprint&&m.stamina>.04&&length>.5
    m.stamina=clamp(m.stamina+(run?-.14:.1)*step,0,1)
    let top=(run?7.7:5.5)*(g.mine?.9:1)*(m.place?1:.85)
    if(g.still)top=0
    const grip=1-Math.exp(-step*(length?9:12)*(run?.75:1))
    m.vu+=(du*top-m.vu)*grip;m.vv+=(dv*top-m.vv)*grip
    if(length>.1&&!g.still){
      const k=1-Math.exp(-step*14),fu=m.fu+(du/length-m.fu)*k,fv=m.fv+(dv/length-m.fv)*k,f=Math.hypot(fu,fv)
      // A half turn goes through the side, not through zero.
      if(f>.15){m.fu=fu/f;m.fv=fv/f}else{const t=m.fu;m.fu=-m.fv;m.fv=t}
    }
    if(c.tackle&&!g.mine&&g.play&&g.time-m.lastTackle>.9){
      m.state='tackle';m.left=.36;m.lastTackle=g.time
      const at=g.ball,d=Math.hypot(at.u-m.u,at.v-m.v)
      // He goes for the ball when it is near, and the way he faces otherwise.
      if(d<2.6&&d>.05){m.fu=(at.u-m.u)/d;m.fv=(at.v-m.v)/d}
      const pace=Math.max(6.4,Math.hypot(m.vu,m.vv))
      m.vu=m.fu*pace;m.vv=m.fv*pace
    }
  }
  m.u+=m.vu*step;m.v+=m.vv*step
  keepIn(m)
  return {wish,du,dv}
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

export class Match{
  readonly men:Man[]
  readonly ball={u:0,v:0,h:radius,vu:0,vv:0,vh:0}
  owner?:number
  /** The bot or person a pass is meant for. */
  meant?:number
  phase:Phase='kickoff'
  /** Seconds left of a phase that is not play. */
  wait=3
  time=0
  clock=0
  readonly length:number
  readonly score:[number,number]=[0,0]
  happenings:Happening[]=[]
  lastGoal?:{man:number,team:0|1,own:boolean,at:number}
  /** The keeper has the ball in his hands. */
  hands=false
  last:0|1=0
  private shooter?:number
  private passer?:number
  private begins:0|1
  readonly random:()=>number
  private readonly think:(m:Match,i:number)=>Input
  constructor(o:{seed:number,bots:(m:Match,i:number)=>Input,seconds?:number}){
    this.random=dice(o.seed)
    this.think=o.bots
    this.length=o.seconds??matchSeconds
    this.men=Array.from({length:side*2},(_,i)=>({team:(i<side?0:1) as 0|1,place:i%side,u:0,v:0,vu:0,vv:0,fu:0,fv:1,state:'free',left:0,lock:0,kicked:-9,passed:false,
      stamina:1,person:false,idle:0,calls:0,lastTackle:-9,held:0,next:0,drift:this.random()*6,tally:{goals:0,assists:0,tackles:0,saves:0,passes:0}}))
    this.begins=this.random()<.5?0:1
    this.lineUp(this.begins,3)
  }
  /** A person takes the place from a bot, or gives it back. Nothing else changes. */
  seat(i:number,person:boolean){
    const m=this.men[i]
    m.person=person;m.idle=0;m.waiting=undefined
  }
  private say(kind:Happening['kind'],power=1,man?:number,team?:0|1){this.happenings.push({kind,power,man,team})}
  private lineUp(team:0|1,wait:number){
    this.begins=team
    for(const m of this.men){
      const d=toward(m.team),[a,s]=places[m.place]
      m.v=a*d;m.u=s;m.vu=m.vv=0;m.fu=0;m.fv=d;m.state='free';m.left=m.lock=0;m.waiting=undefined;m.calls=0
    }
    const taker=this.men[team*side+4]
    taker.v=-.7*toward(team)
    this.owner=team*side+4;this.meant=this.passer=this.shooter=undefined;this.hands=false;this.last=team
    Object.assign(this.ball,{u:0,v:0,h:radius,vu:0,vv:0,vh:0})
    // The other side keeps its distance until the ball is played.
    this.men[(1-team)*side+4].v=-4*toward((1-team) as 0|1)
    this.phase='kickoff';this.wait=wait
  }
  /** One fixed step. People's inputs by their place in `men`. */
  advance(inputs:readonly(Input|undefined)[]){
    if(this.phase==='full')return
    this.time+=step
    if(this.phase!=='play'){
      this.wait-=step
      if(this.wait<=0){
        if(this.phase==='goal')this.lineUp((1-this.lastGoal!.team) as 0|1,1.8)
        else{
          if(this.phase==='kickoff')this.say('kickoff')
          this.phase='play'
        }
      }
    }else{
      this.clock+=step
      if(this.clock>=this.length){
        this.clock=this.length;this.phase='full';this.say('whistle')
        return
      }
    }
    this.men.forEach((m,i)=>this.act(m,i,inputs[i]))
    this.separate()
    if(this.phase==='goal')this.rest()
    else if(this.owner!==undefined)this.carry()
    else{
      this.fly()
      if(this.phase==='play')this.meet()
    }
  }
  private act(m:Man,i:number,input:Input|undefined){
    if(m.person){
      const busy=input&&(Math.hypot(input.u,input.v)>.1||input.pass||input.tackle||input.shoot)
      m.idle=busy?0:m.idle+step
    }
    const person=m.person&&m.idle<idleLimit
    const c=person?input??still:this.think(this,i),mine=this.owner===i,now=this.time
    const still_=this.phase==='kickoff'||this.phase==='goal'&&m.team!==this.lastGoal!.team
    if(c.pass){
      if(this.owner!==undefined&&!mine&&this.men[this.owner].team===m.team)m.calls=now+1.6
      else m.waiting={kind:'pass',power:0,until:now+.35}
    }
    if(c.shoot)m.waiting={kind:'shoot',power:clamp(c.shoot,.05,1),until:now+.35}
    const {wish,du,dv}=stride(m,person&&this.comes(m,i,c)||c,{time:now,mine,play:this.phase==='play',still:still_,ball:this.ball},()=>this.reach(m,i))
    if(m.state==='free'&&mine&&m.waiting&&this.phase==='play'){
      const w=m.waiting
      m.waiting=undefined
      const au=wish>.25?du:m.fu,av=wish>.25?dv:m.fv
      if(w.until>=now)if(w.kind==='pass')this.pass(i,au,av);else this.shoot(i,w.power,wish>.25?du:0,au,av)
    }
    if(m.waiting&&m.waiting.until<now)m.waiting=undefined
  }
  /** A pass rolls to somebody who stands and waits: he comes to meet it. */
  private comes(m:Man,i:number,c:Input):Input|undefined{
    if(m.state!=='free'||Math.hypot(c.u,c.v)>=.1||this.meant!==i||this.owner!==undefined||this.phase!=='play')return
    const b=this.ball,d=Math.hypot(b.u-m.u,b.v-m.v)
    return d>.5?{...c,u:(b.u+b.vu*.25-m.u)/d,v:(b.v+b.vv*.25-m.v)/d}:undefined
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
  /** The ball at the feet of whoever has it. */
  private carry(){
    const i=this.owner!,m=this.men[i],b=this.ball
    m.held+=step
    const pace=Math.hypot(m.vu,m.vv),ahead=this.hands?.32:.5+.05*pace+.1*Math.sin(this.time*11)*Math.min(1,pace/4)
    const k=1-Math.exp(-step*20),u=m.u+m.fu*ahead,v=m.v+m.fv*ahead
    const pu=b.u,pv=b.v
    b.u+=(u-b.u)*k;b.v+=(v-b.v)*k;b.h+=((this.hands?1.05:radius)-b.h)*k
    b.u=clamp(b.u,-pitch.side+radius,pitch.side-radius);b.v=clamp(b.v,-pitch.half+radius,pitch.half-radius)
    b.vu=(b.u-pu)/step;b.vv=(b.v-pv)/step;b.vh=0
    if(this.phase!=='play'||this.hands)return
    // An opponent who simply stands in the way may get a foot to it.
    this.men.forEach((o,j)=>{
      if(this.owner!==i||o.team===m.team||o.state!=='free'||o.lock>this.time)return
      if(Math.hypot(o.u-b.u,o.v-b.v)<.5&&this.random()<1.3*step)this.win(j,i)
    })
  }
  private win(j:number,from:number){
    const o=this.men[j],m=this.men[from]
    m.lock=this.time+.7
    o.tally.tackles++
    this.take(j)
    this.say('tackle',1,j,o.team)
  }
  private take(i:number,hands=false){
    const m=this.men[i]
    // A pass that reached a team mate. A later goal counts it as the assist.
    if(this.passer!==undefined&&this.passer!==i){
      const p=this.men[this.passer]
      if(p.team===m.team)p.tally.passes++
      else this.passer=undefined
    }
    this.owner=i;this.meant=undefined;this.shooter=undefined;this.hands=hands
    this.last=m.team;m.held=0;m.calls=0
  }
  private reach(m:Man,i:number){
    const b=this.ball,d=Math.hypot(b.u-m.u,b.v-m.v)
    if(d>.95||b.h>.9||this.phase!=='play')return
    if(this.owner===undefined){if(m.lock<=this.time){this.take(i);m.state='free'}return}
    const o=this.men[this.owner]
    if(o.team===m.team||this.hands)return
    // From behind it mostly fails.
    const behind=m.fu*o.fu+m.fv*o.fv>.55
    if(this.random()<(behind?.4:.85)){
      const from=this.owner
      o.state='down';o.left=.42
      this.win(i,from);m.state='free'
    }else{m.state='down';m.left=.45}
  }
  private kick(i:number,vu:number,vv:number,vh:number,passed=true){
    const m=this.men[i],b=this.ball
    this.owner=undefined;this.hands=false
    b.vu=vu;b.vv=vv;b.vh=vh;b.h=Math.max(b.h,radius)
    m.lock=this.time+.4;m.kicked=this.time;m.passed=passed;this.last=m.team
  }
  /** To the team mate nearest to the aimed direction, ahead of his run. */
  pass(i:number,au:number,av:number){
    const m=this.men[i]
    let best=-1,top=.2
    this.men.forEach((o,j)=>{
      if(j===i||o.team!==m.team)return
      const du=o.u-m.u,dv=o.v-m.v,d=Math.hypot(du,dv)||1,along=(du*au+dv*av)/d
      const score=along-d*.008+(o.calls>this.time?.25:0)-(o.place?0:.25)
      if(along>.35&&score>top){top=score;best=j}
    })
    if(best<0){
      const f=Math.hypot(au,av)||1
      this.kick(i,au/f*13,av/f*13,0);this.passer=i;this.meant=undefined
    }else this.passTo(i,best)
  }
  passTo(i:number,j:number){
    const m=this.men[i],o=this.men[j],b=this.ball
    let u=o.u,v=o.v,pace=12
    for(let k=0;k<3;k++){
      const d=Math.hypot(u-b.u,v-b.v)
      // Rolling drag takes its share, and he still wants it at a fair pace.
      pace=clamp(6.5+d*.62,8,19)
      const t=Math.min(1.1,d/(pace*.82))
      u=clamp(o.u+o.vu*t*.85,-pitch.side+.8,pitch.side-.8);v=clamp(o.v+o.vv*t*.85,-pitch.half+.8,pitch.half-.8)
    }
    const d=Math.hypot(u-b.u,v-b.v)||1,miss=(this.random()-.5)*(m.person?.03:.1),c=Math.cos(miss),s=Math.sin(miss)
    const x=(u-b.u)/d,y=(v-b.v)/d
    // Long balls leave the ground a little.
    this.kick(i,(x*c-y*s)*pace,(x*s+y*c)*pace,d>17?2.6:0)
    this.passer=i;this.meant=j
    this.say('pass',pace/19,i,m.team)
  }
  shoot(i:number,power:number,across:number,au:number,av:number){
    const m=this.men[i],b=this.ball,d=toward(m.team),goal=d*pitch.half
    const gu=-b.u,gv=goal-b.v,far=Math.hypot(gu,gv)||1,facing=(au*gu+av*gv)/far
    const pace=12+15*power
    let x:number,y:number
    if(facing>-.2){
      // At the goal. The stick across it picks the corner.
      const aim=clamp(across,-1,1)*(pitch.goal-.35),u=aim-b.u
      const l=Math.hypot(u,gv)||1
      x=u/l;y=gv/l
    }else{const l=Math.hypot(au,av)||1;x=au/l;y=av/l}
    // Strength and distance cost accuracy, pressure too.
    const close=this.nearest(m.team,m.u,m.v),miss=(this.random()+this.random()-1)*(.035+.07*power**2+(close<1.3?.05:0)),c=Math.cos(miss),s=Math.sin(miss)
    const rise=(.3+power*3.4+(power>.92?2.2:0))*(.75+.5*this.random())
    this.kick(i,(x*c-y*s)*pace,(x*s+y*c)*pace,rise,false)
    this.shooter=i;this.meant=undefined
    this.say('shot',power,i,m.team)
  }
  /** Distance from a point to the closest man of the other team. */
  nearest(team:0|1,u:number,v:number){
    let d=Infinity
    for(const o of this.men)if(o.team!==team)d=Math.min(d,Math.hypot(o.u-u,o.v-v))
    return d
  }
  /** In the net, or slowing down after a goal. */
  private rest(){
    const b=this.ball,out=Math.sign(b.v)*(pitch.half+1.1)
    b.vu*=1-3*step;b.vv*=1-3*step;b.vh-=9.81*step
    b.u=clamp(b.u+b.vu*step,-pitch.goal+.15,pitch.goal-.15);b.v+=b.vv*step;b.h+=b.vh*step
    if(Math.abs(b.v)>Math.abs(out)){b.v=out;b.vv*=-.15}
    if(b.h<radius){b.h=radius;b.vh=Math.abs(b.vh)*.4}
  }
  private fly(){
    const b=this.ball,pace=Math.hypot(b.vu,b.vv),ground=b.h<=radius+.01&&Math.abs(b.vh)<.6
    const drag=pace>0?Math.min(pace,((ground?1.5:0)+.012*pace**2+(ground?.16*pace:0))*step)/pace:0
    b.vu*=1-drag;b.vv*=1-drag
    b.vh-=9.81*step
    b.u+=b.vu*step;b.v+=b.vv*step;b.h+=b.vh*step
    if(b.h<radius){b.h=radius;b.vh=b.vh< -1?-b.vh*.52:0}
    if(this.phase!=='play')return
    const end=pitch.half-radius,wall=pitch.side-radius
    if(Math.abs(b.v)>end){
      const s=Math.sign(b.v) as 1|-1,across=Math.abs(b.u),into=across<pitch.goal+.1&&b.h<pitch.bar+.1
      if(into&&(across>pitch.goal-.08||b.h>pitch.bar-.08)){
        b.v=s*end;b.vv=-b.vv*.6;b.vu+=(this.random()-.5)*5;this.say('post',Math.min(1,pace/20))
      }else if(into){
        // Over the line with its whole size.
        if(Math.abs(b.v)>pitch.half+radius){this.goal(s>0?0:1);return}
      }else if(b.h<pitch.board){b.v=s*end;b.vv=-b.vv*.62;this.say('board',Math.min(1,pace/20))}
      else if(Math.abs(b.v)>pitch.half+.3){this.out();return}
    }
    if(Math.abs(b.u)>wall){
      if(b.h<pitch.board){b.u=Math.sign(b.u)*wall;b.vu=-b.vu*.66;this.say('board',Math.min(1,pace/20))}
      else if(Math.abs(b.u)>pitch.side+.3)this.out()
    }
  }
  private goal(team:0|1){
    const by=this.shooter??this.passer,man=by??team*side+4,own=by===undefined?this.last!==team:this.men[by].team!==team
    this.score[team]++
    if(!own){
      this.men[man].tally.goals++
      const p=this.passer
      if(p!==undefined&&p!==man&&this.men[p].team===team)this.men[p].tally.assists++
    }
    this.lastGoal={man,team,own,at:this.time}
    this.phase='goal';this.wait=4.2
    this.say('goal',1,man,team)
  }
  /** Over the boards: the other side plays it in from there. */
  private out(){
    const b=this.ball,team=(1-this.last) as 0|1,d=toward(team),end=Math.abs(b.v)>pitch.half
    let taker=team*side
    // Behind the goal he defends it is the keeper's ball, at the other end a corner.
    if(!end||Math.sign(b.v)===d){
      const u=Math.sign(b.u||1)*(pitch.side-.9),v=end?d*(pitch.half-.9):clamp(b.v,-pitch.half+1,pitch.half-1)
      let best=Infinity
      this.men.forEach((o,i)=>{
        if(o.team!==team||!o.place)return
        const far=Math.hypot(o.u-u,o.v-v)
        if(far<best){best=far;taker=i}
      })
      const m=this.men[taker]
      m.u=u;m.v=v;m.fu=-Math.sign(u);m.fv=0;m.state='free'
    }
    const m=this.men[taker]
    m.vu=m.vv=0
    this.passer=undefined
    this.take(taker,!m.place)
    Object.assign(b,{u:m.u+m.fu*.5,v:m.v+m.fv*.5,h:radius,vu:0,vv:0,vh:0})
    for(const o of this.men)if(o.team!==team){
      const du=o.u-m.u,dv=o.v-m.v,far=Math.hypot(du,dv)||1
      if(far<3.5){o.u=m.u+du/far*3.5;o.v=m.v+dv/far*3.5;keepIn(o)}
    }
    this.phase='out';this.wait=.9
    this.say('out',1,taker,team)
  }
  /** Who gets to a loose ball. */
  private meet(){
    const b=this.ball,pace=Math.hypot(b.vu,b.vv)
    let best=-1,near=Infinity
    this.men.forEach((m,i)=>{
      if(m.lock>this.time||m.state==='down')return
      const d=Math.hypot(b.u-m.u,b.v-m.v)
      if(!m.place){if(this.stop(m,d,pace)&&d<near){near=d;best=i}return}
      const grip=this.meant===i?1.05:.8
      if(m.state==='free'&&b.h<1.35&&d<grip&&d<near){near=d;best=i}
    })
    if(best<0)return
    const m=this.men[best]
    if(!m.place){
      const shot=this.shooter!==undefined&&this.men[this.shooter].team!==m.team
      if(shot){m.tally.saves++;this.say('save',Math.min(1,pace/24),best,m.team)}
      // A hard shot is only pushed away.
      if(pace>17&&this.random()<.65){
        const d=toward(m.team)
        m.lock=this.time+.35;this.last=m.team;this.shooter=this.passer=undefined
        b.vv=d*(3+4*this.random());b.vu=(b.u>m.u?1:-1)*(3+5*this.random());b.vh=1+2*this.random()
      }else{this.take(best,true);if(m.state==='dive'){m.left=Math.max(m.left,.5)}}
      return
    }
    // A hard ball into the legs is blocked, not controlled.
    if(pace>17&&this.meant!==best){
      m.lock=this.time+.25;this.last=m.team
      const turn=(this.random()-.5)*2.4,c=Math.cos(turn),s=Math.sin(turn),u=-b.vu*.3,v=-b.vv*.3
      b.vu=u*c-v*s;b.vv=u*s+v*c;b.vh=1.5*this.random()
      this.say('board',.4,best,m.team)
      return
    }
    this.take(best)
  }
  private stop(m:Man,d:number,pace:number){
    const b=this.ball
    if(b.h>2.15)return false
    const across=Math.abs(b.u-m.u),along=Math.abs(b.v-m.v)
    if(pace<7)return d<1
    const dive=m.state==='dive',width=dive?1.25:.62
    if(along>.45||across>width||b.h>1.5&&across>.9)return false
    // One chance for each shot: a hard one may slip through.
    if(this.random()<clamp((pace-13)/40,0,.4)){m.lock=this.time+.5;return false}
    return true
  }
}
const still:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
