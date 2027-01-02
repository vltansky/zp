import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {bays,type Lod} from './parts/openings.ts'

// Drawn undamaged. The banner was hung in late April 2016
// (vchasnoua.com, 2016-04-25: wording and area; the lettering colour is not recorded).
const wall=0xd3c9ae,trim=0xdcd6c6,door=0x5b4a3a,roof=0x777774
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
    f.pane(x,y+h,1.5,1.95,.07,(i+k)%3)
    if(lod)continue
    f.box(x,y+h-.14,1.8,.12,.16,.16,trim)
    f.panel(x,y+h,.07,1.95,.1,trim)
  }
}

function parapet(f:Face,y:number){
  const x=f.length/2
  f.box(x,y+height-.1,f.length,.8,.05,.35,wall,true)
  f.box(x,y+height+.7,f.length,.12,.2,.55,trim,true)
}

export const place:Place={name:'mariupolCityCouncil',buildings:[[129411712,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==8)return false
    cap(b,ring,y+height,roof)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),front=a===p[2],l=f.length
      wallOf(f,y,bottom,lod,{front})
      parapet(f,y)
      if(!front)continue
      const m=l/2
      for(const u of [-3,0,3]){
        f.pane(m+u,y+.5,2.2,3,.07,12)
        if(lod<2)for(const v of [-1.05,0,1.05])f.panel(m+u+v,y+.5,.12,3,.1,door)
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
