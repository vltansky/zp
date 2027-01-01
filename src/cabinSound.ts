import type {World} from './geography.ts'
import {key,size} from './grid.ts'
import {clamp} from './planar.ts'
import {streetFittings} from './streetFittings.ts'
import type {EngineInput} from './engineMix.ts'

// Sweep both tyre paths over the same lids and grates drawn by ironwork.ts.
// A crossing belongs to the frame that reaches the centre, in either direction.
export function crossesIron(world:World,x:number,z:number,toX:number,toZ:number){
  const dx=toX-x,dz=toZ-z,d=Math.hypot(dx,dz)
  if(!d||d>12)return false
  for(let i=Math.floor((Math.min(x,toX)-1.3)/size);i<=Math.floor((Math.max(x,toX)+1.3)/size);i++)
    for(let j=Math.floor((Math.min(z,toZ)-1.3)/size);j<=Math.floor((Math.max(z,toZ)+1.3)/size);j++){
      const cell=world.cells.get(key(i,j))
      if(!cell)continue
      for(const f of streetFittings(world,cell)){
        if(f.kind!=='lid'&&f.kind!=='grate')continue
        const fx=f.x-x,fz=f.z-z,along=fx*dx+fz*dz
        if(along>0&&along<=d*d&&Math.abs(Math.abs(fx*dz-fz*dx)/d-.74)<.43)return true
      }
    }
  return false
}

type Strike=(part:'suspension'|'dash'|'stone'|'relay'|'metal',level:number,hz:number,ratchet?:boolean)=>void

// Distance drives wheel and suspension impacts, time drives the electrics.
// Never drain a queue of old events after pause, fast travel or a long frame.
export function cabinEvents(strike:Strike,random=Math.random){
  let rear=0,following=0,stone=0,rough=0,blink=0,tick=false,heat=0,cool=0
  let gear=0,lever=false,parked:{x:number;z:number}|undefined
  return (input:EngineInput,dt:number,knock:number)=>{
    const {drive,audible,speed,surface,pose,handbrake=false,distance=0,wheelbase=2.4}=input
    if(!drive||!audible){
      rear=following=stone=rough=blink=gear=0
      if(!drive&&heat>0&&pose&&parked&&audible){
        heat=Math.max(0,heat-dt)
        const d=Math.hypot(parked.x-pose.x,parked.z-pose.z)
        cool-=dt
        if(cool<=0){
          if(d<8)strike('metal',.035*(1-d/8)*Math.min(1,heat/6),2300+random()*1400)
          cool=.6+random()**2*6
        }
      }
      return
    }
    if(pose){
      parked??={x:pose.x,z:pose.z}
      parked.x=pose.x;parked.z=pose.z
    }
    heat=Math.min(28,heat+dt*(.16+.6*input.throttle))
    if(!gear)cool=1+random()*2
    if(gear&&input.gear!==gear)strike('dash',input.desktop?.14:.091,315+random()*70)
    if(gear&&lever!==handbrake)strike('relay',handbrake?.063:.04,handbrake?1320:940,handbrake)
    gear=input.gear;lever=handbrake
    // The player has no manual indicators. Infer the relay from a tight,
    // sustained low-speed turn, avoiding clicks on ordinary lane changes.
    if(speed>1&&speed<13&&Math.abs(input.steer??0)>.25){
      blink+=dt
      if(blink>=1/3){blink%=1/3;tick=!tick;strike('relay',tick?.034:.025,tick?1320:970)}
    }else{blink=0;tick=false}

    const pace=Math.sqrt(clamp(Math.abs(speed)/20,0,1))
    if(!pace)return
    if(rear&&distance>=rear){
      strike('suspension',.13*pace,97+random()*20)
      rear=following>distance?following:0;following=0
    }
    if(knock||input.iron){
      strike('suspension',knock||.22*pace,137+random()*18)
      strike(input.iron?'metal':'dash',pace*(input.iron?.085:.04),input.iron?1470:540)
      // Pothole contacts already come from each axle. Only approximate
      // the rear crossing for centre-line events such as slab joints.
      if(input.iron||!input.wheelImpact){
        if(rear)following=distance+wheelbase
        else rear=distance+wheelbase
      }
    }
    const loose=surface==='gravel'||surface==='compacted'
    if(loose&&distance>=stone){
      strike('stone',pace*(surface==='gravel'?.086:.042)*(.45+random()*.55),1100+2100*random())
      stone=distance+.24+random()**2*2.5
    }
    if((loose||surface==='earth'||surface==='grass'||surface==='pavers')&&distance>=rough){
      strike('suspension',pace*(.05+.09*random()),90+random()*68)
      rough=distance+1.2+5*random()
    }
  }
}
