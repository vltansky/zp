import {Face,hash} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {markDoor} from '../../../doorways.ts'
import {axes} from './parts/axes.ts'
import {blocksOf,drawBlocks,strips,type Lod,type Row,type Skin,type Strip} from './parts/blocks.ts'
import {slope} from './parts/roofs.ts'

const STONE=0xbdb3a0,CONCRETE=0x8f877a,DARK=0x37332e,SHADE=0x5c554b,GLASS=0x4b575c
// s runs east to the Сумська front, t south. The map outline is 123.6 x 76.4 m.
const plan=axes([28108.13,11714.5],[28229.06,11739.87]),{rect}=plan
const LENGTH=123.56,WIDTH=76.35,UNDER=14,TOP=30,HALL=50
const rows:Row[]=[
  [UNDER,TOP,rect(0,LENGTH,0,WIDTH)],
  [0,UNDER,rect(0,HALL,0,WIDTH)],
  // The foyer stands back under the overhang, with the ribbed gallery between.
  [0,9.2,rect(HALL,110,10,66)],
  [9.2,UNDER,rect(HALL,116,5,71)],
  [0,1.5,rect(HALL,LENGTH,0,WIDTH)],
  [1.5,UNDER,rect(115,120.5,11,17)],
  [1.5,UNDER,rect(115,120.5,59,65)],
  [TOP,TOP+6.5,rect(22,52,20,56)],
  [TOP,TOP+2.5,rect(52,92,16,60)]
]
const skin:Skin={wall:STONE,trim:CONCRETE,roof:0x6b6963,floor:4,bay:5,wide:1,high:2,sill:1,parapet:1,cornice:0,glass:[1,3,5,7]}
const blocks=blocksOf(rows)
let walls:Strip[]|undefined
// Plain colour fields stand in for the repertoire posters.
const posters:readonly (readonly [number,number])[]=[[0xcfcabd,0x5b6b80],[0x2b2b30,0xb39a52],[0x71849a,0xd5d0c4],[0xb7a67a,0x8a4a3c],[0xd0cfc8,0x8794a0],[0xa08450,0x3f3431],[0x7d6f88,0xcfc9d0]]

/** Travertine slabs of slightly different tint. */
function slabs(f:Face,low:number,top:number,lod:Lod,seed:number){
  f.panel(f.length/2,low,f.length,top-low,0,STONE)
  if(lod)return
  const n=Math.max(1,Math.round(f.length/3.4)),m=Math.max(1,Math.round((top-low)/2)),w=f.length/n,h=(top-low)/m
  for(let i=0;i<n;i++)for(let k=0;k<m;k++){
    const t=hash(seed+i*37+k*11)
    if(t>.55)f.panel((i+.5)*w,low+k*h,w,h,.03,t>.85?0xc2b8a4:t>.7?0xb7ac99:0xbab09c)
  }
}

const fin=(f:Face,x:number,y:number,h:number,w=.8)=>f.box(x,y,w,h,.75,.75,DARK,true)

function box(f:Face,s:Strip,y:number,lod:Lod,seed:number){
  slabs(f,y+s.from,y+s.to,lod,seed)
  if(s.to<TOP-.1||f.length<20)return
  const long=f.length>100,a=plan.of(s.a),b=plan.of(s.b),east=a[0]>LENGTH-1&&b[0]>LENGTH-1
  const step=long?7.6:5.1,n=Math.floor((f.length-6)/step)
  for(let i=0;i<n;i++){
    const x=(f.length-(n-1)*step)/2+i*step,along=plan.of([f.x+x*f.u,f.z+x*f.v])[0]
    if(long&&along<HALL){
      // The hall side has taller bays in threes.
      if(i%2)for(const k of [-1.5,0,1.5])fin(f,x+k,y+15.5,7.5,1)
    }else fin(f,x,y+UNDER-1,5.2)
  }
  if(east)for(const [i,[ground,ink]] of posters.entries()){
    // Seen from the street the posters fill the right half of the front.
    const x=f.length*.5+(i-.1)*5.1,h=10.2
    f.panel(x,y+19.1,4.2,h,.1,ground)
    if(lod<2){
      f.panel(x,y+19.9,3.5,1.5,.13,ink)
      f.panel(x,y+27.2,3.5,.9,.13,ink)
      f.panel(x-.5+(i%3)*.5,y+22.1,1.9,4.1,.13,ink)
    }
  }
}

/** Concrete gallery: close ribs with narrow windows over a solid apron. */
function gallery(f:Face,y:number,from:number,to:number,lod:Lod){
  const {length}=f
  f.panel(length/2,y+from,length,to-from,0,SHADE)
  f.panel(length/2,y+from,length,1.5,.05,CONCRETE)
  f.panel(length/2,y+from+1.9,length,2,.04,GLASS)
  const n=Math.floor(length/(lod===2?4:lod?2:1.25))
  for(let i=0;i<n;i++)f.box((i+.5)*length/n,y+from+.2,lod===2?1.2:.45,4,.5,.5,CONCRETE)
}

function foyer(f:Face,s:Strip,y:number,lod:Lod){
  const {length}=f,low=y+s.from,h=s.to-s.from,n=Math.max(1,Math.floor(length/6)),step=length/n
  f.panel(length/2,low,length,h,0,CONCRETE)
  for(let i=0;i<n;i++){
    const x=(i+.5)*step
    f.panel(x,low+.1,step-1.4,h-2.2,.05,0x39434a)
    if(lod===2)continue
    for(const k of [-1,0,1])f.panel(x+k*(step-1.4)/3,low+.1,.12,h-2.2,.09,DARK)
    if(!lod&&i%4===1)markDoor(f,'door',x,low+.1)
  }
}

function hall(f:Face,s:Strip,y:number,bottom:number,lod:Lod,seed:number){
  slabs(f,bottom,y+s.to,lod,seed)
  const n=Math.max(1,Math.floor(f.length/4.6))
  for(const at of [3.2,8.6])for(let i=0;i<n;i++){
    const x=(i+.5)*f.length/n
    f.panel(x,y+at,1.5,2.3,.05,GLASS)
    if(!lod)f.box(x,y+at+2.3,1.9,.35,.3,.3,CONCRETE)
  }
  f.box(f.length/2,y+12.3,f.length,.5,.35,.35,CONCRETE,true)
}

function steps(f:Face,y:number,bottom:number,lod:Lod){
  f.panel(f.length/2,bottom,f.length,y+1.5-bottom,0,0xa2907c)
  if(lod<2)for(const k of [.3,.6,.9,1.2])f.panel(f.length/2,y+k,f.length,.05,.03,0x6f6254)
}

/** Coffers of the deep underside along the street sides. */
function coffers(f:Face,y:number){
  for(let x=2.5;x<f.length-2;x+=5)f.box(x,y+UNDER-.9,.5,.9,-.4,7.5,CONCRETE,true)
}

export const place:Place={name:'kharkiv-opera',buildings:[
  [89520264,{shell({b,y,bottom,lod}){
    walls??=strips(blocks)
    let seed=0
    drawBlocks(b,y,bottom,blocks,walls,skin,lod,(f,s)=>{
      const {base,top}=s.block
      seed+=101
      if(base===UNDER)box(f,s,y,lod,seed)
      else if(top===1.5)steps(f,y,bottom,lod)
      else if(base===9.2)gallery(f,y,s.from,s.to,lod)
      else if(top===9.2)foyer(f,s,y,lod)
      else if(base===0)hall(f,s,y,bottom,lod,seed)
      else slabs(f,y+s.from,y+s.to,lod,seed)
      return true
    })
    const face=(s0:number,t0:number,s1:number,t1:number)=>new Face(plan.at(s0,t0),plan.at(s1,t1),b)
    const south=face(HALL,WIDTH,LENGTH,WIDTH),east=face(LENGTH,WIDTH,LENGTH,0),north=face(LENGTH,0,HALL,0)
    if(!lod)for(const f of [south,east,north])coffers(f,y)
    // Slatted lanterns hang at the two street corners.
    for(const t of [0,WIDTH]){
      const f=face(LENGTH-1.3,t+1.3,LENGTH-1.3,t-1.3),m=f.length/2
      f.box(m,y+13,2.9,7.6,1.2,2.9,0x4a443c,true)
      f.box(m,y+20.6,3.3,.5,1.4,3.3,CONCRETE,true)
      if(!lod)for(const k of [-1,-.5,0,.5,1])f.box(m+k,y+13.2,.16,7.2,1.35,3.2,DARK)
    }
    // Glazed saw-tooth skylights follow the south edge of the roof.
    for(let i=0;i<9;i++){
      const s0=26+i*9.4,f=face(s0,WIDTH-3,s0+7.6,WIDTH-1.2),l=f.length
      f.box(l/2,y+TOP,l,2.6,0,5,0xa69d8c,true)
      slope(f,[0,y+TOP+2.6,0],[l,y+TOP+2.6,0],[l,y+TOP+3.5,-2.2],[0,y+TOP+3.5,-2.2],CONCRETE)
      f.panel(l/2,y+TOP+.5,l-.6,1.8,.05,0x6d8490)
      if(!lod)for(let k=1;k<6;k++)f.panel(k*l/6,y+TOP+.5,.14,1.8,.08,0xb9b1a2)
    }
    return true
  }}]
]}
