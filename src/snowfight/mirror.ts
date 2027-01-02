import {jump,line} from '../modes/netcode.ts'
import {bot} from './bots.ts'
import {Fight,frozen,reload,stride,type Happening,type Input,type Man,type Phase} from './rules.ts'
import {inputRow,phases,readHappened,readTally,type Tick} from './wire.ts'

// The relay's snow fight on this page, on the line that every mode shares.

const mix=(a:number,b:number,k:number)=>a+(b-a)*k
/** One moment of the fight as the eye sees it. */
export interface Sight{
  men:(Pick<Man,'u'|'v'|'fu'|'fv'|'team'|'place'|'hits'|'thaw'>&{/** Seconds since his last throw. */ swing:number})[]
  balls:{id:number,u:number,v:number,h:number}[]
  phase:Phase,clock:number,round:number,score:[number,number],won?:0|1
}
export function mirror(mine?:number){
  // Only the shape of a man is taken from it. It never advances.
  const body=new Fight({seed:1,bots:bot}).men[mine??0]
  const wire=line<Tick,Input>({plays:mine!==undefined,press:c=>c.throw,held:c=>({...c,throw:false}),row:inputRow})
  let happenings:Happening[]=[],thrown=-9
  const row=(t:Tick,i:number)=>t.m.slice(i*6,i*6+6)
  const plays=()=>mine!==undefined&&!!wire.last?.a?.[4]&&wire.last.p!==3
  function predict(){
    const t=wire.last!,a=t.a!,[u,v,angle,hits]=row(t,mine!)
    Object.assign(body,{u:u/100,v:v/100,fu:Math.sin(angle/100),fv:Math.cos(angle/100),hits,vu:a[2]/100,vv:a[3]/100})
    wire.replay(input=>{stride(body,input,t.p!==1)})
    return body
  }
  return {
    meter:wire.meter,
    get last(){return wire.last},
    get ready(){return !!wire.last},
    get over(){return wire.last?.p===3},
    get tally(){return readTally(wire.last?.y??[0,0,0])},
    take(t:Tick,now:number){
      if(!wire.take(t,now,()=>plays()?predict():undefined))return
      for(const h of t.h??[])happenings.push(readHappened(h))
    },
    steer(c:Input,dt:number,now:number){
      // The arm swings at once; the ball itself comes from the relay.
      if(c.throw&&plays()&&wire.last!.p===1&&!frozen(body)&&now/1000-thrown>reload)thrown=now/1000
      return wire.steer(c,dt,now)
    },
    happenings(){const list=happenings;happenings=[];return list},
    cheers:wire.cheers,
    /** The fight as it looks at this moment. */
    sight(now:number,dt:number):Sight|undefined{
      const tick=wire.last
      if(!tick)return
      const {a,b,k,then}=wire.between(now),near=k<.5?a:b
      const men=Array.from({length:tick.m.length/6},(_,i):Sight['men'][number]=>{
        const p=row(a.tick,i),q=row(b.tick,i),f=Math.hypot(q[0]-p[0],q[1]-p[1])>jump*100?1:k,s=row(near.tick,i)
        const x=mix(Math.sin(p[2]/100),Math.sin(q[2]/100),f),y=mix(Math.cos(p[2]/100),Math.cos(q[2]/100),f),l=Math.hypot(x,y)||1,half=tick.m.length/12
        return {u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,fu:x/l,fv:y/l,team:i<half?0:1,place:i%half,hits:s[3],thaw:s[4]/100,swing:Math.max(0,s[5]/60+then-near.t)}
      })
      wire.fade(dt)
      if(plays()){
        const m=predict(),part=wire.spare
        Object.assign(men[mine!],{u:m.u+m.vu*part+wire.off.u,v:m.v+m.vv*part+wire.off.v,fu:m.fu,fv:m.fv,hits:m.hits,swing:Math.min(men[mine!].swing,now/1000-thrown)})
      }
      // A ball is drawn while both states know it: it appears at the hand and ends at what it hit.
      const balls:Sight['balls']=[]
      for(let i=0;i<a.tick.b.length;i+=4){
        const j=b.tick.b.findIndex((id,n)=>n%4===0&&id===a.tick.b[i])
        if(j>=0)balls.push({id:a.tick.b[i],u:mix(a.tick.b[i+1],b.tick.b[j+1],k)/100,v:mix(a.tick.b[i+2],b.tick.b[j+2],k)/100,h:mix(a.tick.b[i+3],b.tick.b[j+3],k)/100})
      }
      return {men,balls,phase:phases[tick.p],clock:tick.c,round:tick.n,score:tick.s,...tick.w>=0&&{won:tick.w as 0|1}}
    },
    reset(){wire.reset()}
  }
}
export type Mirror=ReturnType<typeof mirror>
