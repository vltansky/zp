// Drives the real player physics on one simulated screen and shows it on
// another through a delayed, jittery link and the relay's batches. Returns how
// far the shown car is from where the driver really is at that moment.
import {Player} from '../src/motion.ts'

export const routes={
  // [until s, throttle, steering, handbrake]
  city:[[3,1,0],[4.2,-1,0],[5.5,1,1],[7,1,0],[8,.6,-1],[10,1,0],[11.2,-1,0],[13,1,.6],[15,1,-.5]],
  slide:[[3,1,0],[3.6,1,1,true],[5,1,1],[6,1,-.6],[8,1,0],[8.7,.5,-1,true],[10,1,-1],[12,1,0]],
  stop:[[4,1,0],[7,-1,0,true],[9,0,0]]
}

export function driver(route,hz=60){
  const world={crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false}
  const p=new Player(world)
  p.drive=true;p.speed=14
  const samples=[],end=route.at(-1)[0]
  for(let i=0;i<=end*hz;i++){
    const t=i/hz,[,gas,turn,brake=false]=route.find(r=>t<r[0])??route.at(-1)
    const n=Math.ceil(100/hz)
    for(let k=0;k<n;k++)p.tick(1/hz/n,gas,turn,false,brake,false)
    samples.push({t:t*1000,x:p.x,y:0,z:p.z,yaw:Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)),
      speed:p.speed,side:p.side,steer:p.steer,braking:p.braking})
  }
  return samples
}

function random(seed){return ()=>(seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0,(seed>>>0)/2**32)}
export function trueAt(samples,t){
  const f=Math.max(0,Math.min(samples.length-1.001,t/(samples[1].t))),i=Math.floor(f),k=f-i,a=samples[i],b=samples[i+1]
  return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,yaw:a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*k,speed:a.speed+(b.speed-a.speed)*k}
}

// `send(sample,previous,dt)` decides what to report, `show` owns the receiver.
export function watch(samples,{up,down,jitter=8,loss=0,seed=7,hz=60},send,show){
  const rnd=random(seed),mail=[]
  let ready=0,seq=0
  for(let i=1;i<samples.length;i++){
    const s=samples[i],pose=send(s,samples[i-1],(s.t-samples[i-1].t)/1000)
    if(!pose)continue
    // TCP keeps order: a retransmission holds back everything behind it.
    const relay=Math.max(ready,s.t+up+rnd()*jitter+(rnd()<loss?up*2+200:0))
    ready=relay
    const tick=Math.ceil((relay+3)/25)*25-3
    mail.push({at:tick+down+rnd()*jitter,pose:{...pose,seq:++seq}})
  }
  for(let i=1;i<mail.length;i++)mail[i].at=Math.max(mail[i].at,mail[i-1].at)
  const errors=[],yaw=[],steps=[],slips=[]
  let shown,last
  for(let f=0;f<samples.at(-1).t/1000*hz;f++){
    const now=f*1000/hz+4
    while(mail.length&&mail[0].at<=now){const m=mail.shift();show.receive(m.pose,m.at)}
    const next=show.frame(1/hz,now)
    if(!next)continue
    if(now>1500){
      const real=trueAt(samples,now)
      errors.push(Math.hypot(next.x-real.x,next.z-real.z))
      yaw.push(Math.abs(Math.atan2(Math.sin(next.yaw-real.yaw),Math.cos(next.yaw-real.yaw)))*180/Math.PI)
      if(shown){
        const v=[(next.x-shown.x)*hz,(next.z-shown.z)*hz]
        // Change of the shown velocity in one frame: visible jerks.
        if(last)steps.push(Math.hypot(v[0]-last[0],v[1]-last[1]))
        last=v
        // Sideways speed the driver does not have reads as skating.
        const a=trueAt(samples,now-1000/hz),across=(from,to,h)=>((to.x-from.x)*Math.cos(h)+(to.z-from.z)*Math.sin(h))*hz
        slips.push(Math.abs(across(shown,next,(shown.yaw+next.yaw)/2)-across(a,real,(a.yaw+real.yaw)/2)))
      }
    }
    shown={x:next.x,z:next.z,yaw:next.yaw}
  }
  const q=(a,p)=>a.toSorted((x,y)=>x-y)[Math.floor(a.length*p)]
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
  return {mean:mean(errors),p95:q(errors,.95),max:Math.max(...errors),yaw:mean(yaw),yaw95:q(yaw,.95),slip95:q(slips,.95),jerk95:q(steps,.95),jerk:Math.max(...steps)}
}
