import {mostSteps,type InputRow} from './ask.ts'
import {bot} from './bots.ts'
import {Match,radius,step,stride,type Happening,type Input} from './rules.ts'
import type {Sight} from './show.ts'
import {inputRow,phases,readHappened,readTally,states,type Tick} from './wire.ts'

// The relay's match on this page. Everybody else is shown a moment ago, between
// two known states. The person at this screen is shown now: the steps the relay
// has not answered yet are run here with the same rules, so the stick acts at once.

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x)),mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** How far in the past the others are, in seconds: a little over one state, so that a late one is no stop. */
const behind={play:.085,watch:.16}
/** Steps in one message. */
const group=3
/** A gap this large is a new place, not a mistake to hide. */
const jump=2.5
type Row=[u:number,v:number,angle:number,state:number,kick:number]

export function mirror(mine?:number){
  // Only the shape of a man is taken from it. It never advances.
  const body=new Match({seed:1,bots:bot}).men[mine??4]
  const snaps:{t:number,tick:Tick}[]=[]
  let last:Tick|undefined,lead=-Infinity,happenings:Happening[]=[],lastGoal:Sight['lastGoal'],cheers=0
  // Mine: messages without an answer, and the group that is being filled.
  let seq=0,open:{seq:number,steps:number,input:Input,at:number}[]=[],filling:{steps:number,input:Input}|undefined,spare=0,kicked=-9
  const off={u:0,v:0},ballOff={u:0,v:0,h:0},ballWas={u:0,v:0,h:radius,mode:''}
  let fresh=true
  const meter={rtt:0,answers:0,gap:0,fix:0,fixes:0,seen:0}
  const delay=mine===undefined?behind.watch:behind.play
  const row=(t:Tick,i:number)=>t.m.slice(i*5,i*5+5) as Row
  const plays=()=>mine!==undefined&&!!last?.a?.[7]&&last.p!==4

  function predict(){
    const t=last!,a=t.a!,[u,v,angle,state]=row(t,mine!)
    const m=Object.assign(body,{u:u/100,v:v/100,fu:Math.sin(angle/100),fv:Math.cos(angle/100),state:states[state&3],vu:a[2]/100,vv:a[3]/100,left:a[4]/100,stamina:a[5]/1000,
      lastTackle:(t.t-a[6])/60})
    const play=t.p===1,still=t.p===0||t.p===2&&(t.g?.[1]??m.team)!==m.team
    let time=t.t/60
    const ground={time,mine:t.o===mine,play,still,ball:{u:t.b[0]/100,v:t.b[1]/100}}
    const run=(input:Input,from:number,to:number)=>{
      for(let i=from;i<to;i++){
        ground.time=time+=step
        stride(m,i?{...input,tackle:false}:input,ground)
      }
    }
    for(const o of open)run(o.input,o.seq===a[0]?a[1]:0,o.steps)
    if(filling)run(filling.input,0,filling.steps)
    return m
  }
  return {
    meter,
    get last(){return last},
    get ready(){return !!last},
    get tally(){return readTally(last?.y??[0,0,0,0,0])},
    get stamina(){return last?.a?body.stamina:1},
    /** The relay has given my place to a bot for now. */
    get resting(){return mine!==undefined&&!!last?.a&&!last.a[7]},
    take(t:Tick,now:number){
      if(last&&t.t<last.t)return
      const before=plays()&&{...predict()}
      if(last)meter.gap=Math.max(meter.gap,now-meter.seen)
      meter.seen=now
      last=t
      const time=t.t/60
      // The quickest message so far tells best how the clocks stand. Forget it slowly: lines change.
      lead=Math.max(lead-.002,time-now/1000)
      if(time-now/1000<lead-1.5)lead=time-now/1000
      snaps.push({t:time,tick:t})
      while(snaps.length>24)snaps.shift()
      if(t.g)lastGoal={man:t.g[0],team:t.g[1] as 0|1,own:!!t.g[2]}
      for(const h of t.h??[])happenings.push(readHappened(h))
      cheers+=t.r??0
      if(!t.a)return
      for(const o of open)if(o.seq===t.a[0]&&o.at){meter.rtt+=now-o.at;meter.answers++;o.at=0}
      open=open.filter(o=>o.seq>t.a![0]||o.seq===t.a![0]&&o.steps>t.a![1])
      if(!before||!plays())return
      const after=predict(),du=before.u-after.u,dv=before.v-after.v,d=Math.hypot(du,dv)
      if(d>jump){off.u=off.v=0;return}
      meter.fix+=d;meter.fixes++
      off.u+=du;off.v+=dv
    },
    /** Runs my own steps and returns the messages to send. */
    steer(c:Input,dt:number,now:number):InputRow[]{
      const out:InputRow[]=[]
      const close=()=>{
        if(!filling)return
        open.push({seq:++seq,...filling,at:now})
        out.push(inputRow(seq,filling.steps,filling.input))
        filling=undefined
        // Without answers there is nothing left to guess from.
        if(open.length>40)open.shift()
      }
      const press=c.pass||c.tackle||c.shoot>0
      // A press begins a group of its own and leaves with this frame.
      if(press)close()
      if(c.pass||c.shoot){if(last?.o===mine)kicked=now/1000}
      spare=Math.min(spare+dt,.2)
      let first=press
      while(spare>=step||first){
        // A press between two steps borrows the next one.
        spare-=step
        filling??={steps:0,input:{...c,pass:false,tackle:false,shoot:0}}
        // The whole group goes one way, here and at the relay: the newest.
        if(first)filling.input={...c};else Object.assign(filling.input,{u:c.u,v:c.v,sprint:c.sprint})
        filling.steps++
        if(filling.steps>=(first?1:group)||filling.steps>=mostSteps)close()
        first=false
      }
      return out
    },
    happenings(){const list=happenings;happenings=[];return list},
    cheers(){const n=cheers;cheers=0;return n},
    /** The match as it looks at this moment. */
    sight(now:number,dt:number):Sight|undefined{
      if(!last)return
      const at=now/1000+lead,then=at-delay
      let i=snaps.length-1
      while(i>0&&snaps[i].t>then)i--
      const a=snaps[i],b=snaps[i+1]??a,k=b===a?0:clamp((then-a.t)/(b.t-a.t),0,1)
      const men:Sight['men'][number][]=Array.from({length:10},(_,j)=>{
        const p=row(a.tick,j),q=row(b.tick,j),moved=Math.hypot(q[0]-p[0],q[1]-p[1])>300,f=moved?1:k
        const x=mix(Math.sin(p[2]/100),Math.sin(q[2]/100),f),y=mix(Math.cos(p[2]/100),Math.cos(q[2]/100),f),l=Math.hypot(x,y)||1,s=k<.5?p:q
        return {u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,vu:s[3]&8?-1:1,fu:x/l,fv:y/l,team:j<5?0:1,place:j%5,state:states[s[3]&3],
          kick:Math.max(0,s[4]/60+then-(k<.5?a:b).t),passed:!!(s[3]&4)}
      })
      const tick=last,fade=Math.exp(-dt*11)
      off.u*=fade;off.v*=fade
      if(plays()){
        const m=predict(),part=Math.max(0,spare)
        Object.assign(men[mine!],{u:m.u+m.vu*part+off.u,v:m.v+m.vv*part+off.v,vu:m.vu,fu:m.fu,fv:m.fv,state:m.state,
          kick:Math.min(men[mine!].kick,now/1000-kicked)})
      }
      // The ball: at my feet now, at another's feet when he is, and on its own as far as it has flown by now.
      let ball:{u:number,v:number,h:number},mode:string
      if(plays()&&tick.o===mine){
        const me=men[mine!],ahead=.5+.05*Math.hypot(body.vu,body.vv)
        ball={u:me.u+me.fu*ahead,v:me.v+me.fv*ahead,h:radius};mode='me'
      }else if(plays()&&tick.o<0){
        const t=clamp(at-tick.t/60,0,.15),[u,v,h,vu,vv,vh]=tick.b.map(x=>x/100)
        ball={u:u+vu*t,v:v+vv*t,h:Math.max(radius,h+(h>radius+.02?vh*t-4.9*t*t:0))};mode='free'
      }else{
        const p=a.tick.b,q=b.tick.b,f=Math.hypot(q[0]-p[0],q[1]-p[1])>400?1:k
        ball={u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,h:mix(p[2],q[2],f)/100};mode='then'
      }
      // A new way to know the ball must not make it hop.
      if(!fresh&&mode!==ballWas.mode){
        ballOff.u=ballWas.u-ball.u;ballOff.v=ballWas.v-ball.v;ballOff.h=ballWas.h-ball.h
        if(Math.hypot(ballOff.u,ballOff.v)>jump)ballOff.u=ballOff.v=ballOff.h=0
      }
      const calm=Math.exp(-dt*14)
      ballOff.u*=calm;ballOff.v*=calm;ballOff.h*=calm
      ball.u+=ballOff.u;ball.v+=ballOff.v;ball.h=Math.max(radius,ball.h+ballOff.h)
      Object.assign(ballWas,ball,{mode});fresh=false
      return {men,ball,owner:tick.o<0?undefined:tick.o,last:tick.l as 0|1,phase:phases[tick.p],clock:tick.c,score:tick.s,lastGoal}
    },
    /** The numbers of a broken connection start over. */
    reset(){seq=0;open=[];filling=undefined;lead=-Infinity;snaps.length=0;last=undefined;fresh=true}
  }
}
export type Mirror=ReturnType<typeof mirror>
