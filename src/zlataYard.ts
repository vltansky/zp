import type {World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Seat} from './types.ts'
import {undergrowth} from './canopy.ts'
import {leaves} from './foliage.ts'
import {ownsZlataYard,zlataAt,zlataBeds,zlataBench,zlataBollards,zlataFence,zlataGate,zlataYaw} from './zlataYardPlan.ts'

const lowEvergreens:[u:number,d:number,height:number,density:number][]=[
  [-3.1,7.4,.68,3],[-4.1,7.6,.89,5],[-5.13,8.55,.75,5],[-5.2,10.2,.52,8],
  [-4.2,11.1,.49,12],[-3.1,13.5,.62,6],[2.6,6.32,.61,5],[4.05,7.65,.63,11],
  [5.74,12.7,.71,8],[5.34,13.55,.58,5]
]
const uprightEvergreens:[u:number,d:number,height:number][]=[[5.38,9.73,1.83],[6.18,11.19,1.66]]

export function drawZlataYard(batch:Batch,w:World,lod:number,inside:(x:number,z:number)=>boolean,
  bench:(x:number,z:number,a:number,seat:Seat)=>void,tree:(x:number,z:number,h:number,species:number)=>void){
  // The bench page owns the fixtures, including the ones over its edge.
  // The landmark collision index covers both pages during streaming.
  if(!inside(...zlataBench)||!ownsZlataYard(w.city))return

  const trim=0xbbb7a6
  for(const ring of zlataBeds)for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
    batch.rod(x,w.height(x,z)+.05,z,a,w.height(a,b)+.05,b,.09,trim,.13)
  }
  for(const [u,d,h,density] of lowEvergreens)undergrowth(batch,w,leaves,[...zlataAt(u,d),h*10,density],lod===0)
  for(const [u,d,h] of uprightEvergreens)tree(...zlataAt(u,d),h,4)

  for(const p of zlataGate){
    const y=w.height(...p)
    batch.block(p[0],y+.92,p[1],.63,1.84,.49,0xa59469,zlataYaw)
    batch.block(p[0],y+1.84,p[1],.71,.09,.55,0xc0ae82,zlataYaw)
  }
  for(const p of zlataBollards){
    const y=w.height(...p)
    batch.block(p[0],y+.18,p[1],.14,.36,.14,0x686970,zlataYaw)
    batch.block(p[0],y+.35,p[1],.17,.11,.17,0xb3b5a6,zlataYaw)
    if(lod<2)for(const d of [.326,.365])batch.block(p[0],y+d,p[1],.175,.013,.175,0x71746a,zlataYaw)
  }
  for(let i=1;i<zlataFence.length;i++){
    const [x,z]=zlataFence[i-1],[a,b]=zlataFence[i]
    const y=w.height(x,z),h=w.height(a,b)
    for(let j=0;j<6;j++){
      const d=.26+j*.17
      batch.rod(x,y+d,z,a,h+d,b,.05,0x856745,.121)
    }
    batch.block(x,y+.65,z,.11,1.3,.11,0x5f4f3e,zlataYaw)
    if(i===zlataFence.length-1)batch.block(a,h+.65,b,.11,1.3,.11,0x5f4f3e,zlataYaw)
  }
  bench(...zlataBench,zlataYaw+Math.PI*.52,{backrest:true,seats:4,material:'wood'})
}
