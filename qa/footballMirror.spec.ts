import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bot} from '../src/fiveaside/bots.ts'
import {mirror} from '../src/fiveaside/mirror.ts'
import {Match,pitch,step,type Input} from '../src/fiveaside/rules.ts'
import {happened,ownOf,readInput,tickOf,type Tick} from '../src/fiveaside/wire.ts'
import type {InputRow} from '../src/fiveaside/ask.ts'

const none:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
/** A page at 60 frames a second and a relay, `line` ms apart each way with up to `shake` more. */
function online(line:number,shake:number,steer:(t:number,m:Match)=>Input,seconds=20,mine=4){
  const m=new Match({seed:9,bots:bot}),page=mirror(mine),up:{at:number,i:InputRow}[]=[],down:{at:number,raw:string}[]=[]
  let seed=1,lastUp=0,lastDown=0,now=5000,spare=0,answered=0,used=0,hold:Input=none,left=0
  const late=()=>line+(seed=seed*16807%2147483647)/2147483647*shake,queue:InputRow[]=[]
  m.seat(mine,true)
  const frames:{u:number,v:number,ball:{u:number,v:number,h:number},tu:number,tv:number,phase:string}[]=[]
  for(let f=0;f<seconds*60;f++){
    now+=1000/60
    while(up.length&&up[0].at<=now)queue.push(up.shift()!.i)
    for(spare+=1/60;spare>=step;spare-=step){
      let c=hold
      if(!left&&queue.length){const i=queue.shift()!;hold=readInput(i);c=hold;[answered,left]=i;used=0}else c={...hold,pass:false,tackle:false,shoot:0}
      if(left){left--;used++}
      const inputs:Input[]=[];inputs[mine]=c;m.advance(inputs)
    }
    // Messages of one socket never overtake each other.
    if(f%3===0)down.push({at:lastDown=Math.max(lastDown,now+late()),raw:JSON.stringify({...tickOf(m,1),h:happened(m.happenings.splice(0)),...ownOf(m,mine,answered,used,true)})})
    while(down.length&&down[0].at<=now)page.take(JSON.parse(down.shift()!.raw) as Tick,now)
    if(page.ready)for(const i of page.steer(steer(f/60,m),1/60,now))up.push({at:lastUp=Math.max(lastUp,now+late()),i})
    const s=page.sight(now,1/60)
    if(s)frames.push({u:s.men[mine].u,v:s.men[mine].v,ball:s.ball,tu:m.men[mine].u,tv:m.men[mine].v,phase:s.phase})
  }
  return {frames,page,m}
}
const circle=(t:number):Input=>({...none,u:Math.cos(t),v:Math.sin(t),sprint:t%4<2})

test('a good line and a shaky phone line: my man moves smoothly and stays where the relay has him',()=>{
  for(const [line,shake,fix] of [[20,5,.12],[70,60,.3]]){
    const {frames,page}=online(line,shake,circle)
    let worst=0
    for(let i=1;i<frames.length;i++){
      const a=frames[i-1],b=frames[i]
      if(a.phase===b.phase&&b.phase==='play')worst=Math.max(worst,Math.hypot(b.u-a.u,b.v-a.v))
    }
    // A sprint is 0.13 m a frame.
    assert.ok(worst<.42,`hop of ${worst.toFixed(2)} m at ${line} ms`)
    const mean=page.meter.fix/page.meter.fixes
    assert.ok(mean<fix,`corrections of ${mean.toFixed(3)} m at ${line} ms`)
    assert.ok(page.meter.rtt/page.meter.answers<2*line+2*shake+130,'round trip '+page.meter.rtt/page.meter.answers)
  }
})
test('the stick acts on the next frame, long before the relay can answer',()=>{
  const still=online(150,0,t=>t>6?{...none,u:1}:none,6.5),at=still.frames.length-30
  // 100 ms after the press: the answer needs 300.
  assert.ok(Math.abs(still.frames[at+7].u-still.frames[at-2].u)>.05,String(still.frames[at+7].u-still.frames[at-2].u))
})
test('the ball never hops between my feet, the air and the others',()=>{
  const {frames}=online(60,30,(t,m)=>({...bot(m,4)}),60)
  let hops=0
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i]
    assert.ok(Number.isFinite(b.ball.u+b.ball.v+b.ball.h)&&Math.abs(b.ball.u)<pitch.side+6&&Math.abs(b.ball.v)<pitch.half+6)
    // The hardest shot flies 0.45 m a frame.
    if(a.phase===b.phase&&b.phase==='play'&&Math.hypot(b.ball.u-a.ball.u,b.ball.v-a.ball.v)>1)hops++
  }
  assert.ok(hops<frames.length/600,hops+' hops in '+frames.length+' frames')
})
