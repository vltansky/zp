import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

// Twin houses at Druzhnyi proizd 11 and 12, the "propylaea" of the round
// house court. Each carries a tall bay of round lights that quotes the tomb
// of Eurysaces. Sources and estimates: docs/places/druzhnyi-twins.md.
const twins=[111976388,111976384]
const centres=new Map<number,Point>([[111976388,[15.9,-1004.2]],[111976384,[-3.6,-978.4]]])
// The alley between the pair points at the round house; the bays sit at the
// end away from it, where the alley starts (og6377 looks along it).
const court:Point=[63,-937.5]
const wall=0x5f5852,joint=0x4c4641,plinth=0x45403c,frame=0x7a7068,ring=0xa2672f,
  cell=0x3b3835,lightCol=0xb8a67e,door=0x8a2f24,roof=0x5c5956
const H={storey:3.3,floors:4,top:14.2,bay:5.4}

function disc(f:Face,x:number,y:number,r:number,d:number,col:number,steps:number){
  for(let i=0;i<steps;i++){
    const a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2
    f.poly([x,y,d],[x+r*Math.cos(a),y+r*Math.sin(a),d],[x+r*Math.cos(b),y+r*Math.sin(b),d],[x,y,d],col)
  }
}

// 5 x 9 round cells in a stone frame. Upper rows are open brick-backed
// cells, lower rows orange-framed lights (og6383).
function lattice(f:Face,x:number,y:number,lod:number){
  const cols=5,rows=9,step=.86,w=cols*step,h=rows*step
  f.box(x,y-.3,w+.9,h+.6,.95,.4,frame,true)
  f.panel(x,y,w,h,.97,cell)
  if(lod===2)return
  const steps=lod?8:12
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const cx=x+(c-(cols-1)/2)*step,cy=y+(r+.5)*step,lit=r<4
    disc(f,cx,cy,step*.46,.99,lit?ring:frame,steps)
    disc(f,cx,cy,step*.34,1.01,lit?lightCol:cell,steps)
  }
}

function facade(f:Face,y:number,bottom:number,lod:number,edge:number,bayAt:number|undefined){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+.8-bottom,0,plinth,b.basement,1.6)
  f.panel(w/2,y+.8,w,H.top-.8,0,wall,b.stucco,2.4)
  if(lod===0)for(let v=y+1.6;v<y+H.top-.8;v+=.8)f.panel(w/2,v,w,.05,.015,joint)
  f.box(w/2,y+H.top-.6,w+.5,.6,.55,.65,frame)
  const n=Math.max(1,Math.round(w/3.3))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    if(bayAt!==undefined&&Math.abs(x-bayAt)<3.4)continue
    for(let k=0;k<H.floors;k++){
      const fy=y+k*H.storey+(k?.9:1.2)
      f.pane(x,fy,1.4,1.8,.02,(edge+i+k)%6,0xd2d6d6)
      if(lod<2)f.box(x,fy-.12,1.6,.12,.12,.15,frame)
    }
    // Square piers between bays of the long walls (og6377, left house).
    if(lod<2&&i>0&&w>14)f.box(w*i/n,y+.8,.6,H.top-1.4,.3,.3,wall,true)
  }
  if(bayAt===undefined)return
  // Projecting bay from plinth to cornice with the round-light panel.
  f.box(bayAt,bottom,5.6,y+H.top+.4-bottom,.9,.9,wall,true)
  f.box(bayAt,y+H.top+.1,6,.5,1.2,1.3,frame)
  lattice(f,bayAt,y+H.bay,lod)
  f.box(bayAt,y,1.4,2.4,.93,.05,door)
  if(lod<2)f.box(bayAt,y+2.4,2,.25,1.3,.4,frame)
  for(const s of [-1,1])f.pane(bayAt+s*1.6,y+3.8,.9,1.4,.92,edge%6,0xd2d6d6)
}

function shell(id:number):NonNullable<BuildingHooks['shell']>{
  return ({b,ring,y,bottom,lod,cap})=>{
    const other=centres.get(twins.find(t=>t!==id)!)!
    const n=ring.length
    for(let i=0;i<n;i++){
      const a=ring[i],c=ring[(i+1)%n],f=new Face(a,c,b)
      const mid:Point=[(a[0]+c[0])/2,(a[1]+c[1])/2]
      // Outward normal of a clockwise ring in this Face frame is (-v,u).
      const facing=(-f.v*(other[0]-mid[0])+f.u*(other[1]-mid[1]))/Math.hypot(other[0]-mid[0],other[1]-mid[1])
      let bayAt:number|undefined
      if(facing>.8&&f.length>15){
        const toCourt=(court[0]-a[0])*f.u+(court[1]-a[1])*f.v
        bayAt=toCourt>f.length/2?3.6:f.length-3.6
      }
      facade(f,y,bottom,lod,i,bayAt)
    }
    cap(b,ring,y+H.top,roof)
    return true
  }
}

export const place:Place={name:'druzhnyi-twins',buildings:twins.map(id=>[id,{shell:shell(id)}] as const)}
