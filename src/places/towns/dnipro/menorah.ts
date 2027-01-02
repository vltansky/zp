import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import type {Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {band,bays,mass,wall,type Span} from './parts/massing.ts'

// The seven stepped towers of the Menorah centre, from a street photo and a
// night view of the 2010s: granite, tall window slits, lanterns lit amber.
const granite=0xa89f90,light=0xc4bcae,dark=0x3a332c,glass=0x39424c,amber=0x6b5230

type Lod=0|1|2
// Where each tower stands on the L-shaped plan, and how high it is.
interface Tower {span:Span;front:number;back:number;high:number}
const heights=[24,41,58]
const towers:readonly Tower[]=[
  ...heights.map((high,i):Tower=>({span:[i*20,i*20+20],front:-i*.35,back:-20,high})),
  {span:[59.4,80],front:0,back:-20.6,high:70},
  ...heights.map((high,i):Tower=>({span:[60,80-(2-i)*.35],front:-79.9+(i+1)*19.8,back:-79.9+i*19.8,high}))
]

/** One granite wall: window slits low, two rows of paired slots under the coping. */
function facade(g:Face,y:number,from:number,high:number,lod:Lod,blind=false){
  const n=Math.max(4,Math.round((g.length-3)/2.15)),slots=Math.round(n*.75),top=y+high
  const hidden=Math.max(0,from-16),foot=y+Math.max(4.2,hidden)
  if(!blind)for(const [i,x] of bays(1.6,g.length-1.6,n).entries()){
    const h=top-13.4-foot
    if(h<2)break
    if(lod===2){g.panel(x,foot,1.05,h,.06,glass);continue}
    const rows=Math.max(1,Math.round(h/3.6))
    for(let j=0;j<rows;j++)g.pane(x,foot+j*h/rows,1.05,h/rows-.18,.05,(i*5+j*3)%12,0x8fa0b4)
    if(lod===0)g.box(x+.72,foot,.16,h,.16,.16,light)
  }
  for(const v of [top-11.6,top-6.6])for(const x of bays(1.9,g.length-1.9,slots))for(const s of lod===2?[0]:[-1,1]){
    const a=x+s*.33-(lod===2?.5:.23),c=x+s*.33+(lod===2?.5:.23)
    g.glow([a,v,.05],[c,v,.05],[c,v+3.5,.05],[a,v+3.5,.05],amber)
  }
  // A dark joint and rail frame every granite slab.
  for(const x of [.12,g.length-.12])g.box(x,y-1,.34,high+1.3,.18,.3,dark)
}

function tower(f:Face,y:number,{span,front,back,high}:Tower,lod:Lod){
  const walls=mass(f,span,front,back,y-2,y+high,granite,dark)
  for(const g of walls)facade(g,y,0,high,lod)
  band(f,span,front,back,y+high-.1,.45,.28,dark)
  const inner:Span=[span[0]+3.4,span[1]-3.4],rise=high>60?6.6:4.4
  const crown=mass(f,inner,front-3.4,back+3.4,y+high,y+high+rise,light,dark)
  band(f,inner,front-3.4,back+3.4,y+high+rise-.5,.5,.35,dark)
  for(const g of crown)for(const x of bays(.8,g.length-.8,lod===2?4:9)){
    const w=lod===2?1.1:.42
    g.glow([x-w,y+high+.7,.06],[x+w,y+high+.7,.06],[x+w,y+high+rise-1,.06],[x-w,y+high+rise-1,.06],amber)
  }
}

export const place:Place={name:'dnipro-menorah',buildings:[[3206479,{replace({b,building:{p},elevation,lod}){
  const f=new Face(p[2],p[1],b)
  const y=Math.max(...p.map(q=>elevation(...q)))-.2
  for(const t of towers)tower(f,y,t,lod)
  // The deep portal is cut in the lowest tower, towards the main street.
  const g=wall(f,[0,-20],[0,0]),x=10
  g.panel(x,y,8.4,7.6,.2,dark)
  for(const s of [-1,1])g.box(x+s*4.7,y-1,1.2,9.2,1.5,1.5,light,true)
  g.box(x,y+7.4,10.6,1.3,1.5,1.5,light,true)
  for(const s of [-1,0,1]){
    for(const v of [0,3.7])g.pane(x+s*2.6,y+v+.05,2.4,3.5,.24,3+s,0x9fb0c0)
    if(lod===0)markDoor(g,'door',x+s*2.6,y,{name:'Центр Менора'})
  }
  g.text('ЦЕНТР МЕНОРА',x,y+7.72,.72,1.53,dark)
  // Entrance stone joints, readable only at the foot of the walls.
  if(lod===0)for(const [a,c] of [[[0,0],[80,0]],[[80,0],[80,-79.9]],[[0,-20],[0,0]]] as [Point,Point][]){
    const w=wall(f,a,c)
    for(let v=.9;v<4;v+=.9)w.panel(w.length/2,y+v,w.length,.035,.03,dark)
  }
  return true
}}]]}
