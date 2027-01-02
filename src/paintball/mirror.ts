import {mostSteps,type InputRow} from './ask.ts'
import {act,Match,most,muzzleHeight,seats,step,muzzle,quiet,type Happening,type Input,type Man,type Shot} from './rules.ts'
import type {Sight} from './show.ts'
import {inputRow,phases,readFired,readHappened,readInput,readTally,states,type Tick} from './wire.ts'

// The relay's match on this page. Everybody else is shown a moment ago, between
// two known states. The person at this screen is shown now: the steps the relay
// has not answered yet are run here with the same rules, so the stick and the
// trigger act at once. Paint on a player appears only when the relay says so.

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x)),mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** How far in the past the others are, in seconds: a little over one state, so that a late one is no stop. */
const behind={play:.085,watch:.16}
/** Steps in one message. */
const group=3
/** A gap this large is a new place, not a mistake to hide. */
const jump=2.5

export function mirror(mine?:number){
  // Only the shape of a man is taken from it. It never advances.
  const body:Man=new Match({seed:1,bots:()=>quiet}).men[mine??0]
  const snaps:{t:number,tick:Tick}[]=[]
  let last:Tick|undefined,lead=-Infinity,happenings:{at:number,what:Happening}[]=[],shots:{at:number,shot:Shot}[]=[]
  // Mine: messages without an answer, and the group that is being filled.
  let seq=0,open:{seq:number,steps:number,input:Input,at:number}[]=[],filling:{steps:number,input:Input,row:InputRow}|undefined,spare=0,was=false
  /** Balls of mine that are on the screen already. */
  let shown=0
  const off={u:0,v:0}
  const meter={rtt:0,answers:0,gap:0,fix:0,fixes:0,seen:0}
  const delay=mine===undefined?behind.watch:behind.play
  const plays=()=>mine!==undefined&&!!last?.a?.[9]&&last.p!==4
  const ground=()=>({play:last!.p===1,still:last!.p===0,holds:last!.f[2]===mine})

  /** From the relay's last word through all steps it has not seen. */
  function rebase(){
    const t=last!,a=t.a!,k=mine!*5
    Object.assign(body,{u:t.m[k]/100,v:t.m[k+1]/100,yaw:t.m[k+2]/1000,pitch:t.m[k+3]/1000,state:states[t.m[k+4]],
      vu:a[2]/100,vv:a[3]/100,left:a[4],cool:a[5],ammo:a[6],refill:a[7],shots:a[8]})
    const g=ground()
    const run=(input:Input,from:number,to:number)=>{for(let i=from;i<to;i++)act(body,mine!,input,g)}
    for(const o of open)run(o.input,o.seq===a[0]?a[1]:0,o.steps)
    if(filling)run(filling.input,0,filling.steps)
  }
  return {
    meter,body,
    get last(){return last},
    get ready(){return !!last},
    get tally(){return readTally(last?.y??[0,0,0,0])},
    /** The relay has given my place to a bot for now. */
    get resting(){return mine!==undefined&&!!last?.a&&!last.a[9]},
    take(t:Tick,now:number){
      if(last&&t.t<last.t)return
      const before=plays()?{u:body.u,v:body.v}:undefined
      if(last)meter.gap=Math.max(meter.gap,now-meter.seen)
      meter.seen=now
      if(!last&&t.a)shown=t.a[8]
      last=t
      const time=t.t/60
      // The quickest message so far tells best how the clocks stand. Forget it slowly: lines change.
      lead=Math.max(lead-.002,time-now/1000)
      if(time-now/1000<lead-1.5)lead=time-now/1000
      snaps.push({t:time,tick:t})
      while(snaps.length>24)snaps.shift()
      for(const row of t.h??[]){
        const what=readHappened(row)
        // What happens to others waits until they are shown there. My own hits and paint are news at once.
        happenings.push({at:what.kind==='hit'&&(what.man===mine||what.who===mine)?-Infinity:time,what})
      }
      for(const row of t.b??[]){
        const shot=readFired(row,muzzleHeight)
        if(shot.man!==mine)shots.push({at:shot.tick/60,shot})
        else if(shot.n>shown){shown=shot.n;shots.push({at:-Infinity,shot})}
      }
      if(!t.a)return
      for(const o of open)if(o.seq===t.a[0]&&o.at){meter.rtt+=now-o.at;meter.answers++;o.at=0}
      open=open.filter(o=>o.seq>t.a![0]||o.seq===t.a![0]&&o.steps>t.a![1])
      rebase()
      if(!before||!plays())return
      const du=before.u-body.u,dv=before.v-body.v,d=Math.hypot(du,dv)
      if(d>jump){off.u=off.v=0;return}
      meter.fix+=d;meter.fixes++
      off.u+=du;off.v+=dv
    },
    /** Runs my own steps and returns the messages to send. */
    steer(c:Input,dt:number,now:number):InputRow[]{
      const out:InputRow[]=[]
      if(!last)return out
      const close=()=>{
        if(!filling)return
        filling.row[1]=filling.steps
        open.push({seq,steps:filling.steps,input:filling.input,at:now})
        out.push(filling.row)
        filling=undefined
        // Without answers there is nothing left to guess from.
        if(open.length>40)open.shift()
      }
      // The trigger begins a group of its own.
      if(c.fire!==was||c.refill){close();was=c.fire}
      spare=Math.min(spare+dt,.2)
      const g=ground(),able=plays()
      while(spare>=step){
        spare-=step
        if(!filling){
          // One input for the whole group, rounded as the relay will read it: the same ball leaves both barrels.
          const row=inputRow(++seq,1,c,(now/1000+lead-delay)*60)
          filling={steps:0,input:readInput(row),row}
        }
        filling.steps++
        if(able){
          const aim=act(body,mine!,filling.input,g)
          if(aim&&body.shots>shown){
            shown=body.shots
            const [u,v]=muzzle(body,body.yaw)
            shots.push({at:-Infinity,shot:{man:mine!,n:shown,tick:last.t,lead:0,u,v,h:muzzleHeight,yaw:aim[0],pitch:aim[1]}})
          }
        }
        if(filling.steps>=group||filling.steps>=mostSteps)close()
      }
      return out
    },
    /** What the eye reaches by now: balls that leave a barrel, hits and the flag. */
    due(now:number){
      const then=now/1000+lead-delay,ready=<T extends {at:number}>(list:T[])=>list.filter(x=>x.at<=then)
      const list=ready(happenings).map(x=>x.what),balls=ready(shots).map(x=>x.shot)
      happenings=happenings.filter(x=>x.at>then);shots=shots.filter(x=>x.at>then)
      return {happenings:list,shots:balls}
    },
    /** The match as it looks at this moment. */
    sight(now:number,dt:number):Sight|undefined{
      if(!last)return
      const then=now/1000+lead-delay
      let i=snaps.length-1
      while(i>0&&snaps[i].t>then)i--
      const a=snaps[i],b=snaps[i+1]??a,k=b===a?0:clamp((then-a.t)/(b.t-a.t),0,1),span=Math.max(step,b.t-a.t)
      const men:Sight['men'][number][]=Array.from({length:seats},(_,j)=>{
        const p=a.tick.m.slice(j*5,j*5+5),q=b.tick.m.slice(j*5,j*5+5),moved=Math.hypot(q[0]-p[0],q[1]-p[1])>300,f=moved?1:k
        const x=mix(Math.cos(p[2]/1000),Math.cos(q[2]/1000),f),y=mix(Math.sin(p[2]/1000),Math.sin(q[2]/1000),f),s=k<.5&&!moved?p:q
        return {u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,vu:moved||b===a?0:(q[0]-p[0])/100/span,vv:moved||b===a?0:(q[1]-p[1])/100/span,
          yaw:Math.atan2(y,x),pitch:mix(p[3],q[3],f)/1000,team:(j<most?0:1) as 0|1,place:j%most,state:states[s[4]]}
      })
      const tick=last,fade=Math.exp(-dt*11)
      off.u*=fade;off.v*=fade
      if(plays()){
        const part=Math.max(0,spare)
        Object.assign(men[mine!],{u:body.u+body.vu*part+off.u,v:body.v+body.vv*part+off.v,vu:body.vu,vv:body.vv,yaw:body.yaw,pitch:body.pitch,state:body.state})
      }
      const s=k<.5?a.tick:b.tick,holder=s.f[2],carrier=men[holder]
      return {men,flag:{u:carrier?.u??s.f[0]/100,v:carrier?.v??s.f[1]/100,holder},phase:phases[tick.p],clock:tick.c,round:tick.d/60,score:tick.s}
    },
    /** The numbers of a broken connection start over. */
    reset(){seq=0;open=[];filling=undefined;lead=-Infinity;snaps.length=0;last=undefined;happenings=[];shots=[]}
  }
}
export type Mirror=ReturnType<typeof mirror>
