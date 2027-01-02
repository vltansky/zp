import type {InputRow} from '../modes/list.ts'
import {jump,line} from '../modes/netcode.ts'
import {step} from '../modes/wire.ts'
import {bot} from './bots.ts'
import {Match,radius,stride,type Happening,type Input} from './rules.ts'
import type {Sight} from './show.ts'
import {inputRow,phases,readHappened,readTally,states,type Tick} from './wire.ts'

// The relay's football match on this page. What every mode does about the line is
// in src/modes/netcode.ts, this is the football: the men, the ball at their feet.

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x)),mix=(a:number,b:number,k:number)=>a+(b-a)*k
type Row=[u:number,v:number,angle:number,state:number,kick:number]

export function mirror(mine?:number){
  // Only the shape of a man is taken from it. It never advances.
  const body=new Match({seed:1,bots:bot}).men[mine??4]
  const wire=line<Tick,Input>({plays:mine!==undefined,press:c=>c.pass||c.tackle||c.shoot>0,held:c=>({...c,pass:false,tackle:false,shoot:0}),row:inputRow})
  let happenings:Happening[]=[],lastGoal:Sight['lastGoal'],kicked=-9
  const ballOff={u:0,v:0,h:0},ballWas={u:0,v:0,h:radius,mode:''}
  let fresh=true
  const row=(t:Tick,i:number)=>t.m.slice(i*5,i*5+5) as Row
  const plays=()=>mine!==undefined&&!!wire.last?.a?.[7]&&wire.last.p!==4

  function predict(){
    const t=wire.last!,a=t.a!,[u,v,angle,state]=row(t,mine!)
    const m=Object.assign(body,{u:u/100,v:v/100,fu:Math.sin(angle/100),fv:Math.cos(angle/100),state:states[state&3],vu:a[2]/100,vv:a[3]/100,left:a[4]/100,stamina:a[5]/1000,
      lastTackle:(t.t-a[6])/60})
    const play=t.p===1,still=t.p===0||t.p===2&&(t.g?.[1]??m.team)!==m.team
    let time=t.t/60
    const ground={time,mine:t.o===mine,play,still,ball:{u:t.b[0]/100,v:t.b[1]/100}}
    wire.replay((input,first)=>{
      ground.time=time+=step
      stride(m,first?input:{...input,tackle:false},ground)
    })
    return m
  }
  return {
    meter:wire.meter,
    get last(){return wire.last},
    get ready(){return !!wire.last},
    get over(){return wire.last?.p===4},
    get tally(){return readTally(wire.last?.y??[0,0,0,0,0])},
    get stamina(){return wire.last?.a?body.stamina:1},
    /** The relay has given my place to a bot for now. */
    get resting(){return mine!==undefined&&!!wire.last?.a&&!wire.last.a[7]},
    take(t:Tick,now:number){
      if(!wire.take(t,now,()=>plays()?predict():undefined))return
      if(t.g)lastGoal={man:t.g[0],team:t.g[1] as 0|1,own:!!t.g[2]}
      for(const h of t.h??[])happenings.push(readHappened(h))
    },
    /** Runs my own steps and returns the messages to send. */
    steer(c:Input,dt:number,now:number):InputRow[]{
      if((c.pass||c.shoot)&&wire.last?.o===mine)kicked=now/1000
      return wire.steer(c,dt,now)
    },
    happenings(){const list=happenings;happenings=[];return list},
    cheers:wire.cheers,
    /** The match as it looks at this moment. */
    sight(now:number,dt:number):Sight|undefined{
      const tick=wire.last
      if(!tick)return
      const {a,b,k,then,at}=wire.between(now),{off}=wire
      const men:Sight['men'][number][]=Array.from({length:10},(_,j)=>{
        const p=row(a.tick,j),q=row(b.tick,j),moved=Math.hypot(q[0]-p[0],q[1]-p[1])>300,f=moved?1:k
        const x=mix(Math.sin(p[2]/100),Math.sin(q[2]/100),f),y=mix(Math.cos(p[2]/100),Math.cos(q[2]/100),f),l=Math.hypot(x,y)||1,s=k<.5?p:q
        return {u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,vu:s[3]&8?-1:1,fu:x/l,fv:y/l,team:j<5?0:1,place:j%5,state:states[s[3]&3],
          kick:Math.max(0,s[4]/60+then-(k<.5?a:b).t),passed:!!(s[3]&4)}
      })
      wire.fade(dt)
      if(plays()){
        const m=predict(),part=wire.spare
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
    reset(){wire.reset();fresh=true}
  }
}
export type Mirror=ReturnType<typeof mirror>
