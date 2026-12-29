import {Face,type Vertex} from './masonry.ts'
import type {Point} from './types.ts'
import {bar,cellar,end,passage} from './virnyiPlan.ts'

const {roof,right}=cellar
const {start,end:threshold,r,returnDepth}=passage
const gold=0xffbd45,wine=0x681323,walnut=0x442018

// IMG_2484. The inside of the landing faces the short return of the bar.
// Horizontal courses wrap both reveals, without adding a second colonnade.
export function entrance(f:Face,at:(s:number,d:number)=>Point,y:number){
  const front=threshold+.095
  const frame=new Face(at(front,bar.d),at(front,bar.d+1),f.batches)
  const header=2.47
  frame.box(0,y+header,2*r,roof-header,0,.205,0x6a3721,true)
  frame.panel(0,y+header,2*r,roof-header,.003,0xcaa16d,f.batches.brick,1.15)
  f.panel((threshold+right)/2,y,right-threshold,roof,.005-returnDepth,0xc59872,f.batches.brick,1.48,.56)
  const rear=new Face(at(threshold,returnDepth+.125),at(threshold-1,returnDepth+.125),f.batches)
  rear.panel(-(right-threshold)/2,y,right-threshold,roof,0,0xa57852,f.batches.brick,1.48,.56)
  for(const side of [-1,1]){
    const width=(side<0?bar.d-end:returnDepth-bar.d)-r
    const center=side*(r+width/2)
    frame.panel(center,y,width,roof,.005,0x6e4128,f.batches.basement,1.47)
    const inner=new Face(at(threshold-.115,bar.d),at(threshold-.115,bar.d-1),f.batches)
    inner.panel(-center,y,width,roof,.004,0xb68c60,f.batches.brick,1.3,.58)
    for(let j=0;j<16;j++){
      const h=y+j*roof/16,cut=width*(j%2?.7:.35)
      for(const [l,w] of [[0,cut],[cut,width-cut]]){
        const z=.022+.006*((j*3+(l?1:0))%4),x=side*(r+l+w/2)
        const stone=[0x956344,0xa97953,0x845537,0xb27d55,0x845d48][(j+(l?2:0))%5]
        frame.box(x,h,w-.009,roof/16-.009,z,z,stone)
        frame.panel(x,h,w-.009,roof/16-.009,z+.001,stone,f.batches.basement,.88,.75)
      }
    }
    frame.box(side*(r+.024),y,.052,header,.053,.265,walnut,true)
    frame.panel(side*(r+.024),y+.1,.012,header-.1,.055,gold)
    const d=bar.d+side*r
    const rail=new Face(at(side<0?threshold:start,d),at(side<0?start:threshold,d),f.batches)
    const w=rail.length
    rail.box(w/2,y,w,1.18,0,.084,walnut,true)
    rail.panel(w/2,y,w,.76,.004,0x53201e,f.batches.timber,1.5,.45)
    rail.box(w/2,y+1.16,w,.065,.031,.14,0x28161b,true)
    rail.box(w/2,y+.09,w,.048,.012,.1,0x2e1914,true)
    rail.panel(w/2,y+.73,w,.425,.008,wine)
    for(const h of [.745,1.126,1.175])rail.lightStrip(w/2,y+h,w,.014,.034,gold)
    for(let i=0;i<4;i++)flower(rail,w*(i+.5)/4,y+.943,w/4)
    rail.box(w/2,y+2.32,w,roof-2.32,.006,.115,0x741921,true)
    rail.panel(w/2,y+2.34,w,.21,.01,wine,f.batches.timber,1)
    for(let i=0;i<9;i++)rail.lightStrip((i+.5)*w/9,y+2.36,.022,.022,.016,gold)
  }
  frame.box(0,y+header-.025,2*r+.1,.058,.054,.268,walnut,true)
  frame.lightStrip(0,y+header,2*r+.1,.009,.057,gold)
  medallion(f,y+roof-.06)
}

function flower(rail:Face,x:number,y:number,w:number){
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const petal=(t:number,s:number):Vertex=>[x+t*Math.cos(a)-s*Math.sin(a),y+t*Math.sin(a)+s*Math.cos(a),.016]
    rail.glow(petal(.019,0),petal(.078,-.042),petal(.132,0),petal(.078,.042),i%2?0x318edc:0x58c8ff)
    if(i%2)rail.glow(petal(.13,0),petal(.168,-.019),petal(.198,0),petal(.168,.019),0x8ecf46)
    const u=x-w/2+i*w/8
    for(const sign of [-1,1]){
      const v=y+sign*.159
      const b=v+sign*(i%2?.018:-.018),c=2*v-b
      rail.glow([u,b,.018],[u+w/8,c,.018],[u+w/8,c+.011,.018],[u,b+.011,.018],gold)
    }
  }
  rail.glow([x-.042,y,.021],[x,y-.042,.021],[x+.042,y,.021],[x,y+.042,.021],gold)
}

// Layered enamel petals and a scalloped gold rim around the ceiling light.
function medallion(f:Face,h:number){
  const x=start+.15
  const point=(a:number,r:number):Vertex=>[x+r*Math.cos(a),h,-bar.d+r*Math.sin(a)]
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,b=a+Math.PI/32
    const band=(l:number,r:number,m:number,n:number,tint:number)=>
      f.glow(point(a,l),point(a,r),point(b,n),point(b,m),tint)
    const petal=(j:number)=>.29+.23*(1-Math.abs(j%8-4)/4)
    const p=petal(i),q=petal(i+1)
    band(0,.094,0,.094,0xfff6bf)
    band(.094,.19,.094,.19,i%8<4?0x29a9db:0x07648e)
    band(.19,p-.022,.19,q-.022,i%8<4?0xeb3021:0xa41325)
    band(p-.022,p,q-.022,q,gold)
    band(p,.544,q,.544,0x321831)
    band(.544,.563,.544,.563,0x54cbd7)
    band(.563,.59,.563,.59,wine)
    band(.59,i%2?.609:.64,.59,i%2?.64:.609,gold)
  }
}
