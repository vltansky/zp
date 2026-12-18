import * as T from 'three'
import type {Batch,Blocker} from './street.ts'
import {size,type Cell,type World} from './geography.ts'
import {circleStones,exhibits,uprightStones} from './barrows.ts'
import {granite,slabs} from './outcrops.ts'

const up=new T.Vector3(0,1,0)
const limestone=0xffe4ba
const figure=13269833201

export function stoneSites(batch:Batch,w:World,c:Cell,near:boolean,blocks:Blocker[]){
  const owns=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  const stone=(x:number,y:number,z:number,rx:number,ry:number,rz:number,a:number,tint=limestone)=>{
    batch.stamp(slabs,granite,x,y,z,rx,ry,rz,new T.Quaternion().setFromAxisAngle(up,a),tint)
  }
  for(const {x,z,r,h,a} of circleStones){
    if(!owns(x,z))continue
    const y=w.height(x,z)
    stone(x,y+.16*r,z,r,h,r,a,0xe6d7bd)
    if(near){
      batch.shadow(x,y,z,r*2.5)
      blocks.push([x,z,r*.72])
    }
  }
  for(const {x,z,a,h} of exhibits){
    if(!owns(x,z))continue
    const y=w.height(x,z)
    stone(x,y+.35*h,z,.32,.49*h,.34,-a)
    stone(x,y+.83*h,z,.28,.26,.32,-a)
    if(near){
      stone(x-.19*Math.cos(a),y+.82*h,z-.19*Math.sin(a),.09,.095,.08,-a)
      batch.shadow(x,y,z,.96)
      blocks.push([x,z,.31])
    }
  }
  for(const {x,z,h,node} of uprightStones){
    if(!owns(x,z))continue
    const y=w.height(x,z)
    if(node===figure){
      stone(x,y+.51,z,.38,.86,.42,.2)
      stone(x,y+1.02,z,.42,.43,.39,.1)
      stone(x,y+1.46,z,.265,.345,.32,-.1)
      if(near){
        stone(x,y+1.42,z+.22,.054,.094,.085,0)
        for(const s of [-1,1]){
          stone(x+.24*s,y+.84,z+.166,.116,.29,.14,0)
          stone(x+.145*s,y+.68,z+.284,.16,.083,.1,0)
          stone(x+.093*s,y+1.52,z+.203,.081,.034,.067,0)
        }
      }
    }else stone(x,y+h*.4,z,h*.24,h*.69,h*.21,node%7)
    if(near){
      batch.shadow(x,y,z,1.1)
      blocks.push([x,z,.34])
    }
  }
}
