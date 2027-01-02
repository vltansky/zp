import {mostSteps,type InputRow} from './list.ts'
import {step,type BaseTick} from './wire.ts'

// The line between the relay's match and this page, the same for every mode.
// Everybody else is shown a moment ago, between two known states. The person at
// this screen is shown now: the steps the relay has not answered yet are run here
// with the mode's own rules (`replay`), so the stick acts at once.

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
/** How far in the past the others are, in seconds: a little over one state, so that a late one is no stop. */
const behind={play:.085,watch:.16}
/** Steps in one message. */
const group=3
/** A gap this large is a new place, not a mistake to hide. */
export const jump=2.5

export interface LineMode<I>{
  /** Somebody at this screen plays, and does not only watch. */
  plays:boolean
  /** A press goes out at once and counts for one step only. */
  press(c:I):boolean
  /** The same input without its presses. */
  held(c:I):I
  row(seq:number,steps:number,c:I):InputRow
}
export function line<T extends BaseTick,I>(mode:LineMode<I>){
  const snaps:{t:number,tick:T}[]=[]
  let last:T|undefined,lead=-Infinity,cheers=0
  // Mine: messages without an answer, and the group that is being filled.
  let seq=0,open:{seq:number,steps:number,input:I,at:number}[]=[],filling:{steps:number,input:I}|undefined,spare=0
  const off={u:0,v:0},meter={rtt:0,answers:0,gap:0,fix:0,fixes:0,seen:0}
  return {
    meter,off,
    get last(){return last},
    /** Part of a step that has not been run yet, in seconds. */
    get spare(){return Math.max(0,spare)},
    /** `predict` tells where my man is with everything I have pressed, or nothing while a bot plays for me. */
    take(t:T,now:number,predict:()=>{u:number,v:number}|undefined){
      if(last&&t.t<last.t)return false
      const mine=predict(),before=mine&&{u:mine.u,v:mine.v}
      if(last)meter.gap=Math.max(meter.gap,now-meter.seen)
      meter.seen=now
      last=t
      const time=t.t*step
      // The quickest message so far tells best how the clocks stand. Forget it slowly: lines change.
      lead=Math.max(lead-.002,time-now/1000)
      if(time-now/1000<lead-1.5)lead=time-now/1000
      snaps.push({t:time,tick:t})
      while(snaps.length>24)snaps.shift()
      cheers+=t.r??0
      const a=t.a
      if(!a)return true
      for(const o of open)if(o.seq===a[0]&&o.at){meter.rtt+=now-o.at;meter.answers++;o.at=0}
      open=open.filter(o=>o.seq>a[0]||o.seq===a[0]&&o.steps>a[1])
      const after=before&&predict()
      if(!before||!after)return true
      const du=before.u-after.u,dv=before.v-after.v,d=Math.hypot(du,dv)
      if(d>jump){off.u=off.v=0;return true}
      meter.fix+=d;meter.fixes++
      off.u+=du;off.v+=dv
      return true
    },
    /** Runs every step the relay has not answered: `run(input,first)`, where `first` is a step that holds the presses. */
    replay(run:(input:I,first:boolean)=>void){
      const [answered,used]=last?.a??[0,0]
      for(const o of open)for(let i=o.seq===answered?used:0;i<o.steps;i++)run(o.input,!i)
      if(filling)for(let i=0;i<filling.steps;i++)run(filling.input,!i)
    },
    /** Counts my own steps and returns the messages to send. */
    steer(c:I,dt:number,now:number):InputRow[]{
      const out:InputRow[]=[]
      const close=()=>{
        if(!filling)return
        open.push({seq:++seq,...filling,at:now})
        out.push(mode.row(seq,filling.steps,filling.input))
        filling=undefined
        // Without answers there is nothing left to guess from.
        if(open.length>40)open.shift()
      }
      let first=mode.press(c)
      // A press begins a group of its own and leaves with this frame.
      if(first)close()
      spare=Math.min(spare+dt,.2)
      while(spare>=step||first){
        // A press between two steps borrows the next one.
        spare-=step
        // The whole group goes one way, here and at the relay: the newest.
        filling={steps:(filling?.steps??0)+1,input:first?c:mode.held(c)}
        if(filling.steps>=(first?1:group)||filling.steps>=mostSteps)close()
        first=false
      }
      return out
    },
    cheers(){const n=cheers;cheers=0;return n},
    /** The two states around the moment the others are shown at, and how far it is from one to the next. */
    between(now:number){
      const at=now/1000+lead,then=at-(mode.plays?behind.play:behind.watch)
      let i=snaps.length-1
      while(i>0&&snaps[i].t>then)i--
      const a=snaps[i],b=snaps[i+1]??a
      return {a,b,k:b===a?0:clamp((then-a.t)/(b.t-a.t),0,1),then,at}
    },
    /** What is left of my corrections fades within a few frames. */
    fade(dt:number){const k=Math.exp(-dt*11);off.u*=k;off.v*=k},
    /** The numbers of a broken connection start over. */
    reset(){seq=0;open=[];filling=undefined;lead=-Infinity;snaps.length=0;last=undefined}
  }
}
