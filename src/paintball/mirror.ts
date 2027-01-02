import {jump,line} from '../modes/netcode.ts'
import {step} from '../modes/wire.ts'
import {hopper,lowMuzzle,muzzle,pods,scatter,side,stride,work,type Gun,type Happening,type Input,type Man,type Phase} from './rules.ts'
import {inputRow,phases,readGun,readHappened,readTally,type Tick} from './wire.ts'

// The relay's paintball on this page, on the line that every mode shares. My own
// marker answers at once: the page runs the same rules for it and draws the ball,
// while the relay decides what the ball meets.

const mix=(a:number,b:number,k:number)=>a+(b-a)*k
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
/** After this long without a ball the relay's count of them is the right one, in ms. */
const settled=700
/** One moment of the round as the eye sees it. */
export interface Sight{
  men:(Pick<Man,'u'|'v'|'yaw'|'pitch'|'team'|'place'|'out'|'crouch'>&{loads:boolean})[]
  flag:{u:number,v:number,by:number}
  phase:Phase,clock:number,round:number,score:[number,number],won?:0|1
}
export function mirror(mine?:number){
  const body={u:0,v:0,vu:0,vv:0,yaw:0,pitch:0,crouch:false,flag:false}
  const gun:Gun={paint:hopper,pods,loading:0,wait:0,shots:0}
  let fired=false,pulled=-Infinity,spare=0,round=0
  const wire=line<Tick,Input>({plays:mine!==undefined,press:c=>c.fire&&!fired,held:c=>c,row:inputRow})
  let happenings:Happening[]=[]
  const row=(t:Tick,i:number)=>t.m.slice(i*5,i*5+5)
  const plays=()=>mine!==undefined&&!!wire.last?.a?.[4]&&wire.last.p!==3&&!(row(wire.last,mine)[4]&1)
  function predict(){
    const t=wire.last!,a=t.a!,[u,v,yaw,pitch,state]=row(t,mine!)
    Object.assign(body,{u:u/100,v:v/100,yaw:yaw/1000,pitch:pitch/1000,vu:a[2]/100,vv:a[3]/100,crouch:!!(state&2),flag:t.f[2]===mine})
    wire.replay(input=>{stride(body,input,t.p===0)})
    return body
  }
  return {
    meter:wire.meter,gun,
    get last(){return wire.last},
    get ready(){return !!wire.last},
    get over(){return wire.last?.p===3},
    get tally(){return readTally(wire.last?.y??[0,0,0])},
    /** My man obeys this page right now. */
    get plays(){return plays()},
    take(t:Tick,now:number){
      if(!wire.take(t,now,()=>plays()?predict():undefined))return
      for(const h of t.h??[]){
        const e=readHappened(h)
        // My own balls are in the air already.
        if(e.kind!=='shot'||e.man!==mine||!t.a?.[4])happenings.push(e)
      }
      if(t.a&&(now-pulled>settled||t.n!==round||!plays())){Object.assign(gun,readGun(t.a));round=t.n}
    },
    steer(c:Input,dt:number,now:number){
      const out=wire.steer(c,dt,now)
      fired=c.fire
      if(plays()&&wire.last!.p===1){
        const m=predict()
        for(spare=Math.min(spare+dt,.1);spare>=step;spare-=step){
          const loads=gun.loading>0
          if(work(gun,c)){
            happenings.push({kind:'shot',man:mine!,...scatter(mine!,gun,{vu:m.vu,vv:m.vv,yaw:c.yaw??m.yaw,pitch:c.pitch}),u:m.u+wire.off.u,v:m.v+wire.off.v,h:c.crouch?lowMuzzle:muzzle})
            pulled=now
          }else if(loads||gun.loading>0)pulled=now
        }
      }
      return out
    },
    happenings(){const list=happenings;happenings=[];return list},
    cheers:wire.cheers,
    /** The round as it looks at this moment. */
    sight(now:number,dt:number):Sight|undefined{
      const tick=wire.last
      if(!tick)return
      const {a,b,k}=wire.between(now)
      const men=Array.from({length:tick.m.length/5},(_,i):Sight['men'][number]=>{
        const p=row(a.tick,i),q=row(b.tick,i),f=Math.hypot(q[0]-p[0],q[1]-p[1])>jump*100?1:k
        // Out is shown at once: the splash comes with the same message.
        const state=row(k<.5?a.tick:b.tick,i)[4],out=!!(row(tick,i)[4]&1)
        return {u:mix(p[0],q[0],f)/100,v:mix(p[1],q[1],f)/100,yaw:p[2]/1000+turned((q[2]-p[2])/1000)*f,pitch:mix(p[3],q[3],f)/1000,
          team:i<side?0:1,place:i%side,out,crouch:!!(state&2)&&!out,loads:!!(state&4)}
      })
      wire.fade(dt)
      if(plays()){
        const m=predict(),part=wire.spare
        Object.assign(men[mine!],{u:m.u+m.vu*part+wire.off.u,v:m.v+m.vv*part+wire.off.v,yaw:m.yaw,pitch:m.pitch,crouch:m.crouch,loads:gun.loading>0})
      }
      const by=tick.f[2],at=by>=0?men[by]:{u:tick.f[0]/100,v:tick.f[1]/100}
      return {men,flag:{u:at.u,v:at.v,by},phase:phases[tick.p],clock:tick.c,round:tick.n,score:tick.s,...tick.w>=0&&{won:tick.w as 0|1}}
    },
    reset(){wire.reset();pulled=-Infinity}
  }
}
export type Mirror=ReturnType<typeof mirror>
