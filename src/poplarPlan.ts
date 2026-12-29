import {key,random,type Cell} from './geography.ts'
import type {Road} from './types.ts'
import {wind} from './breeze.ts'
import {fluffSupply} from './streetSpecies.ts'
import {winter} from './season.ts'

export type Bank={x:number;z:number;dx:number;dz:number;width:number;road:boolean;seed:number}
const plans=new WeakMap<Cell,Bank[]>()
export const banksOf=(cell:Cell)=>plans.get(cell)

// Passing cars sweep a busy street clean. What stays is a game choice by road
// class: a tenth on main streets, about half on the connecting ones.
export function calm(r:Pick<Road,'type'>){
  if(/^(trunk|primary|secondary)(_link)?$/.test(r.type))return .1
  return /^tertiary(_link)?$/.test(r.type)?.5:1
}

// Only finished near pages publish anchors. Abandoned jobs and later LOD
// rebuilds must not leave half a street or double its deposits.
export function poplarPlan(c:Cell,near:boolean){
  if(!near||winter||plans.has(c))return
  const banks:Bank[]=[],roll=random(key(c.i,c.j)^813701)
  function add(x:number,z:number,u:number,v:number,length:number,width:number,road=false,share=1){
    // Every roll is spent either way, so a quiet street keeps its own piles.
    const seed=roll()
    if(seed*97.3%1<share*(.25+.75*fluffSupply(x,z)))banks.push({x,z,dx:u*length,dz:v*length,width,road,seed})
  }
  return {
    kerb(x:number,z:number,dx:number,dz:number,ax:number,az:number,share=1){
      if(roll()<.065)return
      const len=Math.hypot(dx,dz),u=dx/len,v=dz/len
      const side=Math.sign((ax-x)*-v+(az-z)*u)
      // A kerb facing the breeze catches a wider drift.
      const catchment=1+.27*side*(v*wind[0]-u*wind[1])
      const offset=side*(.135+roll()*.135),along=(roll()-.5)*len*.38
      add(x-v*offset+u*along,z+u*offset+v*along,u,v,len*(1.02+.49*roll()),(.74+roll()*.68)*catchment,true,share)
    },
    bench(x:number,z:number,a:number){
      if(roll()<.76)add(x,z,Math.cos(a),-Math.sin(a),1.4,.68)
    },
    finish(){
      for(const d of c.details)if(d.kind==='fence')for(let i=1;i<d.p.length;i++){
        const [x,z]=d.p[i-1],[b,h]=d.p[i],len=Math.hypot(b-x,h-z)
        const u=(b-x)/len,v=(h-z)/len
        const side=Math.sign(u*wind[1]-v*wind[0])
        for(let s=roll()*5;s<len;s+=3+roll()*6)
          add(x+s*u+.16*v*side,z+s*v-.16*u*side,u,v,1+roll(),.45)
      }
      plans.set(c,banks)
    }
  }
}

type Vehicle={x:number;z:number;u:number;v:number;speed:number;service?:{coach?:boolean;trolleybus?:boolean}}
// The low pressure pocket follows the rear axle. A parked car and a car
// approaching the bank must both leave it undisturbed.
export function wake(bank:Bank,car:Vehicle){
  const x=car.x-bank.x,z=car.z-bank.z
  const ahead=(x*car.u+z*car.v)*Math.sign(car.speed)
  const bus=car.service?.coach||car.service?.trolleybus
  if(ahead<(bus?3:1)||ahead>(bus?9:4.8)||Math.abs(car.speed)<2.5)return 0
  const side=x*car.v-z*car.u
  const span=bus?4.6:3.6
  if(Math.abs(side)>=span)return 0
  return Math.sign(side||1)*(1-Math.abs(side)/span)*Math.min(1,Math.abs(car.speed)/10)*(bus?1.6:1)
}
