import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bot} from '../src/paintball/bots.ts'
import {mirror} from '../src/paintball/mirror.ts'
import {Match,quiet,step,type Input} from '../src/paintball/rules.ts'
import {fired,happened,ownOf,readInput,tickOf,type Tick} from '../src/paintball/wire.ts'
import type {InputRow} from '../src/paintball/ask.ts'

/** A page at 60 frames a second and a relay, `line` ms apart each way with up to `shake` more. */
function online(line:number,shake:number,steer:(t:number)=>Input,seconds=20,mine=0){
  const m=new Match({seed:9,bots:bot}),page=mirror(mine),up:{at:number,i:InputRow}[]=[],down:{at:number,raw:string}[]=[]
  let seed=1,lastUp=0,lastDown=0,now=5000,spare=0,answered=0,used=0,hold:Input=quiet,left=0
  const late=()=>line+(seed=seed*16807%2147483647)/2147483647*shake,queue:InputRow[]=[]
  m.seat(mine,true)
  const frames:{u:number,v:number,state:string,phase:string}[]=[],seen:string[]=[],real:string[]=[]
  for(let f=0;f<seconds*60;f++){
    now+=1000/60
    while(up.length&&up[0].at<=now)queue.push(up.shift()!.i)
    for(spare+=1/60;spare>=step;spare-=step){
      let c:Input={...hold,fire:false,refill:false}
      if(!left&&queue.length){const i=queue.shift()!;hold=readInput(i);[answered,left]=i;used=0;m.men[mine].lag=m.tick-i[7]}
      if(left){left--;used++;c=hold}
      const inputs:Input[]=[];inputs[mine]=c;m.advance(inputs)
    }
    for(const s of m.shots)if(s.man===mine)real.push(s.n+' '+s.yaw.toFixed(2)+' '+s.pitch.toFixed(2))
    // Messages of one socket never overtake each other.
    if(f%3===0)down.push({at:lastDown=Math.max(lastDown,now+late()),raw:JSON.stringify({...tickOf(m,1),h:happened(m.happenings.splice(0)),b:fired(m.shots.splice(0)),...ownOf(m.men[mine],answered,used,true)})})
    while(down.length&&down[0].at<=now)page.take(JSON.parse(down.shift()!.raw) as Tick,now)
    if(page.ready)for(const i of page.steer(steer(f/60),1/60,now))up.push({at:lastUp=Math.max(lastUp,now+late()),i})
    for(const s of page.due(now).shots)if(s.man===mine)seen.push(s.n+' '+s.yaw.toFixed(2)+' '+s.pitch.toFixed(2))
    const s=page.sight(now,1/60)
    if(s)frames.push({u:s.men[mine].u,v:s.men[mine].v,state:s.men[mine].state,phase:s.phase})
  }
  return {frames,page,m,seen,real}
}
const circle=(t:number):Input=>({...quiet,u:Math.cos(t),v:Math.sin(t),yaw:t%6-3,fire:t%3<1})

test('a good line and a shaky phone line: I move smoothly and stay where the relay has me',()=>{
  for(const [line,shake,fix] of [[20,5,.1],[70,60,.3],[130,20,.25]]){
    const {frames,page}=online(line,shake,circle)
    let worst=0
    for(let i=1;i<frames.length;i++){
      const a=frames[i-1],b=frames[i]
      // A run is 0.09 m a frame. A new start is another matter.
      if(a.phase===b.phase&&b.phase==='play'&&a.state===b.state&&b.state==='in')worst=Math.max(worst,Math.hypot(b.u-a.u,b.v-a.v))
    }
    assert.ok(worst<.4,`hop of ${worst.toFixed(2)} m at ${line} ms`)
    const mean=page.meter.fix/page.meter.fixes
    assert.ok(mean<fix,`corrections of ${mean.toFixed(3)} m at ${line} ms`)
  }
})
test('the stick and the trigger act on the next frame, long before the relay can answer',()=>{
  const r=online(130,0,t=>t>6?{...quiet,u:1,fire:true}:quiet,6.14),at=r.frames.length-8
  assert.ok(Math.abs(r.frames.at(-1)!.u-r.frames[at-2].u)>.05)
  assert.ok(r.seen.length>=1&&r.real.length===0,'my ball is on the screen: '+r.seen.length+', at the relay: '+r.real.length)
})
test('the ball on my screen is the ball of the relay, and no ball is shown twice',()=>{
  const {seen,real}=online(40,10,t=>({...quiet,yaw:Math.sin(t)*.5,fire:t%2<1.2}),24)
  assert.ok(real.length>20,String(real.length))
  assert.equal(new Set(seen.map(s=>s.split(' ')[0])).size,seen.length)
  const same=seen.filter(s=>real.includes(s)).length
  assert.ok(same/seen.length>.8,`${same} of ${seen.length} are the same`)
})
