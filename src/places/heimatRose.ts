import {Face} from '../masonry.ts'
import {roundPane} from '../fanlight.ts'
import {markDoor} from '../doorways.ts'
import {steps} from '../facades.ts'
import {floorAboveStairToe} from '../entrances.ts'
import {stair} from './entrances/heimatRose.ts'
import type {Place} from './place.ts'

const limestone=0xeadbc2,rough=0xc5af95,gold=0xa57c48,glass=0x332d2b
function glazing(f:Face,x:number,y:number,w:number,h:number,lod:number){
  f.panel(x,y,w,h,.17,glass)
  if(lod===2)return
  for(const a of [-.49,0,.49])f.panel(x+a*w,y,.062,h,.19,gold)
  for(let i=1;i<8;i++)f.panel(x,y+i*h/8,w,.057,.19,gold)
}

export const place:Place={name:'heimat-rose',buildings:[[353918991,{
  shell({building,b,bottom,top,elevation,lod,cap,ring}){
    const {p}=building
    if(p.length!==16)return false
    const f=new Face(p[3],p[2],b),x=f.length/2
    const g=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
    const parapet=top-2.45
    for(const [i,a] of p.entries()){
      const wall=new Face(p[(i+1)%p.length],a,b),w=wall.length
      wall.panel(w/2,bottom,w,parapet-bottom,0,limestone)
      if(w<.6)continue
      wall.box(w/2,parapet-.14,w+.12,.17,.12,.18,0xc4bfb6)
      if(i===2||w<3)continue
      const bays=Math.max(1,Math.round(w/4))
      for(let j=0;j<bays;j++){
        const u=(j+.5)*w/bays
        wall.panel(u,g+.27,w/bays*.64,parapet-g-1.6,.022,rough,b.brick,1.7)
        if(i===0||i===4)glazing(wall,u,g+4.1,1.84,.84,lod)
        if(i===0){
          glazing(wall,u,g-.49,w-.08,3.16,lod)
          wall.box(u,g+2.67,w,.24,.48,.52,limestone,true)
        }
        if((i===5||i===13)&&j%2===0)glazing(wall,u,g+1.3,1.21,parapet-g-3.3,lod)
      }
    }
    // The two-storey datum includes the raised central portal.
    cap(b,ring,parapet,0xa49b8e)
    f.box(x,parapet,7.1,top-parapet,.12,5.4,limestone,true)
    steps(f,building.id,g,0x4b413a)
    f.box(x,g,7.1,parapet-g,.12,.16,limestone)
    for(const s of [-1,1]){
      const u=x+s*4.36,h=parapet-g-.59
      f.panel(u,g,2.74,h-.28,.04,rough,b.brick,1.7)
      roundPane(f,u,g+h-.08,.87,.08,.14,5,lod?6:12,0x412e25)
      glazing(f,u,g+3.8,1.74,h-3.8,lod)
      glazing(f,u-s*.58,g,.56,3.8,lod)
      f.box(x+s*1.85,g,.72,top-g-2.56,.52,.44,rough)
    }
    f.box(x,top-3.32,4.42,1.48,.52,.44,rough)
    glazing(f,x,g,3,top-g-3.32,lod)
    f.panel(x,g,3,2.76,.21,gold)
    for(const s of [-1,1])f.panel(x+s*.72,g+.14,1.31,2.48,.23,glass)
    if(!lod)markDoor(f,'door',x,g)
    return true
  }
}]]}
