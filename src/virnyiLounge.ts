import {Face,type Vertex} from './masonry.ts'
import {cellar,chairs,nook,passage} from './virnyiPlan.ts'
import type {Point} from './types.ts'

const wood=0x492219,gold=0xe8ad45,teal=0x146052,red=0x9c1821,blue=0x379ede
const {roof,left,half,front}=cellar

// VCube, about-us-img.jpg, published by the bar in 2015. The camera looks
// between two embroidered rails at the main bar, beneath an eight-point star.
export function lounge(f:Face,g:Face,at:(s:number,d:number)=>Point,y:number,lod:number){
  const {x,r,start,end}=passage
  const edge=x+r,west=x-r
  f.box((left-half)/2,y,-half-left,roof,-front,.1,wood,true)
  for(const [a,b] of [[left,west],[edge,-half]]){
    f.box((a+b)/2,y,b-a,roof,.12-start,.12,wood,true)
    g.panel(-(a+b)/2,y,b-a,roof,start+.005,0xb58256,g.batches.brick,1.5,.65)
  }
  f.box(x,y+2.27,2*r,roof-2.27,.12-start,.12,wood,true)
  if(lod)return
  for(const side of [-1,1]){
    const u=x+side*r
    const rail=new Face(at(u,side<0?start:end),at(u,side<0?end:start),f.batches)
    const w=rail.length
    rail.box(w/2,y,w,1.17,0,.075,wood,true)
    rail.box(w/2,y+1.16,w,.06,.021,.12,0x28161b,true)
    rail.panel(w/2,y+.75,w,.39,.005,red)
    for(const h of [.76,1.11])rail.panel(w/2,y+h,w,.017,.01,gold)
    for(let i=0;i<7;i++){
      const c=w*(i+.5)/7,h=y+.946
      for(const sign of [-1,1]){
        rail.panel(c+sign*.087,h-.036,.086,.072,.015,blue)
        rail.panel(c-.036,h+sign*.087-.044,.072,.088,.015,blue)
        rail.panel(c+sign*.143,h+sign*.095,.06,.043,.015,0x81b32f)
      }
      rail.panel(c,h-.043,.086,.086,.019,gold)
    }
  }
  for(let j=0;j<5;j++)for(let i=-1;i<=1;i++){
    const s=x+i*.49,d=start+.26+j*.49,h=y+.006
    f.poly([s-.081,h,-d],[s,h,.081-d],[s+.081,h,-d],[s,h,-d-.081],0x262322)
  }
  const point=(a:number,r:number):Vertex=>[x+r*Math.cos(a),y+roof-.057,-4.44+r*Math.sin(a)]
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=a+Math.PI/8
    f.glow(point(a,0),point(a,i%2?.26:.59),point(b,i%2?.59:.26),point(b,0),i%2?red:gold)
    f.glow(point(a,.64),point(a,.69),point(b,.69),point(b,.64),blue)
  }
  // Behind the partition, pale chairs with bent arms face low tables.
  for(let i=0;i<16;i++){
    const d=.218+i*.177
    f.box((left-half)/2,y+.001,-half-left,.008,-d,.173,i%2?0xb77e46:0xc89255)
    f.box((left-half)/2,y+roof-.025,-half-left,.025,-d,.167,i%2?0xe0c988:0xd4b775)
  }
  for(let i=0;i<18;i++)f.box(-6.94+i*.34,y,.336,roof,-.14-(i%2)*.047,.088,i%2?0x801923:0x5f111c,true)
  for(const c of chairs){
    for(const side of [-1,1]){
      const a=c+side*.53
      f.box(a,y+.4,.46,.096,-.47,.86,0xf5d89a,true)
      f.box(a+side*.2,y+.42,.088,.55,-.47,.86,0xe1c189,true)
      for(const d of [.51,1.25]){
        f.box(a,y+.64,.48,.055,-d,.052,gold,true)
        for(const s of [-1,1])f.box(a+s*.195,y,.042,.65,-d,.042,0xc99850,true)
      }
    }
    f.box(c,y+.55,.52,.068,-.37,1.07,0xd49244,true)
    f.box(c,y,.105,.55,-.84,.1,wood,true)
    f.box(c,y+1.92,.02,roof-1.92,-.82,.02,wood,true)
    for(let i=0;i<10;i++){
      const shade=(j:number,r:number,h:number):Vertex=>[c+r*Math.sin(j*Math.PI/5),y+h,-.87+r*Math.cos(j*Math.PI/5)]
      f.poly(shade(i,.24,1.87),shade(i+1,.24,1.87),shade(i+1,.13,2.14),shade(i,.13,2.14),i%2?0x442718:0x986137)
      f.glow(shade(i,0,1.87),shade(i,.24,1.87),shade(i+1,.24,1.87),shade(i,0,1.87),0xffd77e)
    }
  }
  // Side alcove with dark benches, patterned cloth and green drapes.
  const {x:c,width:w}=nook
  const wall=new Face(at(left,.2),at(left,3),f.batches)
  wall.panel(1.4,y,2.8,roof,.018,teal)
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    const u=.28+i*.32,h=y+1.32+j*.29
    wall.poly([u-.15,h,.024],[u,h-.14,.024],[u+.15,h,.024],[u,h+.14,.024],(i+j)%2?gold:0x89a35e)
  }
  for(const sign of [-1,1]){
    const d=1.6+sign*1.04
    f.box(c,y,w,.45,.285-d,.57,wood,true)
    f.box(c,y+.45,w,.65,.065-d-sign*.22,.13,0x28191a,true)
    for(let j=-6;j<=6;j++)f.box(c+j*.17,y+1.13,.17,1.22,.067-d-sign*.22,.14,j%2?teal:0x0d3c32,true)
    f.box(c,y+1.04,w,.08,.143-d-sign*.22,.25,gold,true)
  }
  f.box(c,y+.72,1.87,.08,-1.12,.96,0x976233,true)
  for(const a of [-.65,.65])f.box(c+a,y,.082,.72,-1.56,.082,wood,true)
  for(let i=0;i<7;i++)f.box(c+(i-3)*.26,y+.801,.07,.005,-1.13,.94,gold)
}
