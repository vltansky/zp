import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {bays,type Lod} from './parts/openings.ts'

// The shell left by the fire of May 2014, behind the banner hung in late April 2016
// (vchasnoua.com, 2016-04-25: wording and area; the lettering colour is not recorded).
const wall=0xd3c9ae,trim=0xdcd6c6,soot=0x2a2521,smoke=0x80786a,hole=0x14110f,board=0x9a835f,roof=0x777774
const height=15.2

function wallOf(f:Face,y:number,bottom:number,lod:Lod,{front=false}:{front?:boolean}={}){
  const l=f.length
  f.panel(l/2,bottom,l,y+height-bottom,0,wall)
  f.panel(l/2,bottom,l,y+.9-bottom,.08,0x8a857b)
  f.box(l/2,y+4.1,l,.2,.12,.12,trim)
  if(l<2)return
  const n=Math.max(1,Math.round(l/3.3)),xs=bays(0,l,n)
  for(const [i,x] of xs.entries())for(const [k,h] of [1.5,5,8.5,12].entries()){
    if(front&&!k&&Math.abs(x-l/2)<5)continue
    if(k&&(i*7+k*5)%6){
      const s=.9+((i*5+k*3)%4)*.25
      f.poly([x-.75,y+h+1.9,.03],[x+.75,y+h+1.9,.03],[x+.45,y+h+1.95+s,.03],[x-.5,y+h+1.95+s,.03],smoke)
      if(lod<2)f.poly([x-.68,y+h+1.9,.05],[x+.68,y+h+1.9,.05],[x+.25,y+h+1.9+s*.6,.05],[x-.3,y+h+1.9+s*.6,.05],soot)
    }
    f.panel(x,y+h,1.5,1.95,.07,k?hole:board)
    if(lod)continue
    f.box(x,y+h-.14,1.8,.12,.16,.16,trim)
    if(!k)for(const u of [-.37,0,.37])f.panel(x+u,y+h,.03,1.95,.085,0x6f5d42)
    else if((i+k)%3===0)f.panel(x+.1,y+h,.06,1.95,.085,0x57504a)
  }
}

/** Parapet pieces of uneven height where the fire broke the edge. */
function parapet(f:Face,y:number,lod:Lod){
  const n=lod===2?1:Math.max(1,Math.round(f.length/3.3)),w=f.length/n
  for(const [i,x] of bays(0,f.length,n).entries()){
    const broken=n>6&&i%9===4
    f.box(x,y+height-.1,w,broken?.35:.8,.05,.35,i%5===3?smoke:wall,true)
    if(!broken)f.box(x,y+height+.7,w,.12,.2,.55,trim,true)
  }
}

export const place:Place={name:'mariupolCityCouncil',buildings:[[129411712,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==8)return false
    cap(b,ring,y+height,roof)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),front=a===p[2],l=f.length
      wallOf(f,y,bottom,lod,{front})
      parapet(f,y,lod)
      if(!front)continue
      const m=l/2
      for(const u of [-3,0,3]){
        f.panel(m+u,y+.5,2.2,3,.07,board)
        if(!lod)for(const v of [-.55,0,.55])f.panel(m+u+v,y+.5,.03,3,.085,0x6f5d42)
      }
      f.box(m,y+3.75,11,.35,2,2,trim)
      for(const s of [-1,1])f.box(m+s*5,bottom,.6,y+3.75-bottom,1.9,.6,trim)
      for(let k=0;k<3;k++)f.box(m,bottom,11+k*.7,y+.45-k*.15-bottom,2+k*.35,2+k*.35,0x98948b)
      const from=3.2,to=l-3.2,n=lod===2?1:12,w=(to-from)/n
      for(const [k,x] of bays(from,to,n).entries()){
        f.box(x,y+4.5,w,10.9,.5,.05,k%2?0xeeeeea:0xe7e7e3,true)
      }
      // Engine lettering is fixed-pitch, which leaves holes around the narrow letters at this size.
      const words=[...'МАРІУПОЛЬ — ЦЕ УКРАЇНА'],pitch:number[]=words.map(c=>c==='І'||c==='Ї'?1.9:c===' '?2:2.95)
      let at=m-pitch.reduce((a,c)=>a+c)/2
      for(const [k,c] of words.entries()){f.text(c,at+pitch[k]/2,y+7.5,5.2,.8,0x38465c);at+=pitch[k]}
    }
    return true
  },
}]]}
