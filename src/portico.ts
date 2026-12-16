import {Face,type Batches} from './masonry.ts'
import {atriumPoint,fixtures,steps} from './palacePlan.ts'
import {fixture} from './porchLights.ts'
import type {Point} from './types.ts'

const steel=0xa9b5b8
function column(b:Batches,p:Point,base:number,high:number,r:number,sides:number,c:number,scale=1){
  for(let i=0;i<sides;i++){
    const point=(a:number):Point=>[p[0]+r*Math.cos(a),p[1]-r*Math.sin(a)]
    const f=new Face(point(i*2*Math.PI/sides),point((i+1)*2*Math.PI/sides),b)
    const w=f.length,t=(1-scale)*w/2,d=(scale-1)*r
    f.poly([0,base,0],[w,base,0],[w-t,high,d],[t,high,d],c,.58)
  }
}

export function portico(b:Batches,base:number,ceiling:number,lod:number){
  for(const [j,r] of steps.entries()){
    const y=base+.12*(j+1)
    for(let i=0;i<32;i++){
      const a=(i/32-.5)*Math.PI
      const f=new Face(atriumPoint(a,r),atriumPoint(a+Math.PI/32,r),b)
      f.box(f.length/2,y-(j?.14:.64),f.length+.015,j?.14:.64,0,j===2?1.24:.42,0x414448)
      f.panel(f.length/2,y-.035,f.length,.035,.012,0xa8a59e)
    }
  }
  const y=base+.36
  for(const {p,radius:r,pot} of fixtures){
    if(!pot){
      column(b,p,y,ceiling,r,12,steel)
      column(b,p,y,y+.14,r+.04,12,0x546161)
      column(b,p,ceiling-.21,ceiling,r+.063,12,steel)
    }else{
      column(b,p,y,y+.5,r*.7,12,0x394452,1.45)
      // The photo shows low flowering pots between the canopy supports.
      // Keep their small flower heads out of distant shadow maps.
      for(let k=0;k<(lod?4:12);k++){
        const a=k*2.4,rad=.28*Math.sqrt(k/12)
        const pt:Point=[p[0]+Math.cos(a)*rad,p[1]+Math.sin(a)*rad]
        const h=y+.7+Math.sin(5*a)*.068
        column(b,pt,y+.43,h,.144,5,k%2?0x4e712c:0x294524,.54)
        if(!lod)column(b,pt,h-.024,h+.07,.083,5,k%3?0xc33951:0xab688f,.62)
      }
    }
  }
}

export function canopySign(b:Batches,y:number){
  // The lettering follows the outer edge of the canopy. The second row
  // is centred under the main sign and has a smaller letter spacing.
  function label(text:string,base:number,h:number,space:number){
    for(let i=0;i<text.length;i++){
      if(text[i]===' ')continue
      const angle=(i-(text.length-1)/2)*space/8.11
      const f=new Face(atriumPoint(angle-.042,8.11),atriumPoint(angle+.042,8.11),b)
      f.text(text[i],f.length/2,base,h,.02,0xfff6e9,true)
      if(i%3===0)f.panel(f.length/2,y,.025,base-y,-.04,steel)
    }
  }
  label('KHORTITSA PALACE',y+.32,.617,.355)
  label('HOTEL',y+.023,.35,.281)
}

export function doorGlazing(f:Face,y:number,roof:number,entry:boolean,angle:number){
  const w=f.length
  f.pane(w/2,y+.07,w-.04,roof-y-.12,.119,entry?7:3,0xa1a9a4)
  f.box(w/2,y,w,.094,.175,.18,0x50545b,true)
  if(entry){
    f.box(w/2,y+2.69,w+.015,.52,.245,.26,steel,true)
    f.box(w/2,y+2.64,w+.01,.055,.257,.25,0x33383c,true)
    f.box(.036,y,.056,2.65,.218,.1,steel,true)
    if(Math.abs(angle)<.13)f.batches.plain.porches.push(fixture(f,w/2,y+2.58,.36,'round','shop'))
  }
}
