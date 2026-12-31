import {rake} from '../classicalParts.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {cheeks,piers,stair} from './entrances/molodizhnyi.ts'
import {palace} from './scenery/tenisnaPlan.ts'
import type {Place} from './place.ts'

const tile=0xd4b799,stone=0xe5d7bf,base=0x82746a,frame=0x423d37,roof=0x736e69

function portico(f:Face,h:number,top:number,lod:number){
  const x=f.length/2
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread
    f.box(x,h-i*riser-1.2,stair.width,1.2,d,i?tread:d,base)
  }
  for(const [s,d,width,depth] of [...piers,...cheeks]){
    const side=depth>2,front=d+depth/2
    f.box(x+s,h,width,top-h-.87,front,depth,side?tile:stone,true)
    if(side||lod===2)continue
    for(const y of [h+.1,top-5.2,top-3.4,top-.98])
      f.box(x+s,y,width+.1,.11,front+.05,depth+.1,0xcdbea9,true)
  }
  f.box(x,top-.87,33.55,.91,3.86,3.91,tile,true)
  f.box(x,top-.18,34,.25,4.1,4.2,stone)
  f.poly([x-17,top,3.82],[x+17,top,3.82],[x,top+2.36,3.82],[x,top+2.36,3.82],tile)
  f.poly([x+17,top,-7.84],[x-17,top,-7.84],[x,top+2.36,-7.84],[x,top+2.36,-7.84],tile)
  for(const side of [-1,1]){
    const e=x+side*17,l=Math.min(e,x),r=Math.max(e,x)
    rake(f,l,l===x?top+2.36:top,r,r===x?top+2.36:top,.16,4.16,12,roof)
  }
  for(const s of [-3.6,0,3.6]){
    const a=x+s
    markDoor(f,'door',a,h)
    f.panel(a,h,2.17,3.47,.044,frame)
    f.pane(a,h+.73,1.94,2.59,.065,5,0x879197)
    f.panel(a,h+.05,1.94,.68,.068,0x873e35)
    f.box(a,h,.09,2.65,.106,.045,frame)
    f.box(a,h+2.52,2.13,.13,.104,.045,frame)
    if(!lod)for(const side of [-1,1])f.box(a+side*.14,h+.86,.034,.36,.163,.06,0xbaa578)
  }
  if(lod!==2)f.box(x-1.8,h+1.98,.76,.56,.056,.055,0x39444c)
}

export const place:Place={name:'molodizhnyi',buildings:[[palace,{facade({building,b,bottom,y,top,elevation,lod}){
  const p=building.p
  if(p.length!==12)return false
  for(const [k,start] of p.entries()){
    const f=new Face(p[(k+1)%p.length],start,b),w=f.length,x=w/2
    const front=k===stair.edge
    f.panel(x,bottom,w,y+.74-bottom,0,base,b.basement)
    f.panel(x,y+.74,w,top-y-.74,0,tile,front?b.plain:b.stucco)
    f.box(x,top-.21,w+.23,.22,.24,.28,stone)
    if(front){
      const h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,elevation,stair)
      portico(f,h,top,lod)
      if(!lod){
        for(let s=.2;s<w;s+=.2)f.panel(s,y+.74,.009,top-y-.74,.009,0xa28b73)
        for(let t=y+.94;t<top;t+=.2)f.panel(x,t,w,.009,.007,0xa28b73)
      }
    }
    const n=front?15:Math.floor(w/3.75)
    for(let col=0;col<n;col++){
      const s=col-(n-1)/2,a=front?x+3.6*s:(col+.5)*w/n
      for(let row=0;row<3;row++){
        if(front&&!row&&Math.abs(s)<=1)continue
        const tall=front&&row===2&&Math.abs(s)<=4
        const width=tall?2.55:2.13,h=tall?3.02:2.43,t=y+1.34+row*4.03
        if(!front){f.roomWindow(a,t,width,h,.045,(col+row)%12,0xadb5b5);continue}
        f.panel(a,t,width,h,.04,frame)
        f.pane(a,t+.09,width-.2,h-.18,.065,(col+row)%12,0x9ea7a7)
        if(lod!==2){
          for(const side of [-1,1])f.panel(a+side*width/6,t,.065,h,.085,frame)
          f.panel(a,t+h*.71,width,.086,.088,frame)
          f.box(a,t-.055,width+.13,.07,.16,.17,base)
        }
      }
    }
  }
  return true
}}]]}
