import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import type {Point} from '../../../types.ts'
import type {Place} from '../../place.ts'
import {bays,edges,level,loop,wall} from './parts/massing.ts'

// The Passage shopping centre from a winter photo of its square front; its seasonal
// banners are left out. The long sides repeat the rhythm of that front.
const stone=0xaaa69f,seam=0x918d86,light=0xd3d8d8,steel=0x737b7e,roof=0x4a4a4a,red=0xc0221f,dark=0x343b3f

type Lod=0|1|2
// Centre, width and glazing of each slit, as shares of a 21 m half front.
const slits=[[.08,1.4,0],[.2,.55,0],[.33,2.2,1],[.55,.55,0],[.65,.55,0],[.74,.6,0],[.86,1.9,1],[.96,.55,0]] as const

/** Three rows of uneven upright windows over a glazed ground floor. */
function slab(g:Face,from:number,to:number,y:number,lod:Lod,doors:boolean){
  const n=Math.max(1,Math.round((to-from)/19)),step=(to-from)/n
  for(let k=0;k<n;k++)for(let row=0;row<3;row++){
    const v=y+5.9+row*4.5
    for(const [i,[s,w,glazed]] of slits.entries()){
      const mirrored=(k+(row===1?1:0))%2===1,x=from+(k+(mirrored?1-s:s))*step
      if(x-w/2<from+.3||x+w/2>to-.3)continue
      if(lod===2||!glazed)g.panel(x,v,w,3.9,.03,glazed?0x59676d:light)
      else{g.panel(x,v,w,3.9,.03,dark);for(const q of [-.25,.25])g.pane(x+q*w,v+.06,w/2-.08,3.78,.06,(i+row*3+k)%12)}
      if(lod===0)for(const q of [-1,1])g.box(x+q*(w/2+.04),v,.09,3.9,.12,.12,steel)
    }
  }
  if(lod===0)for(const v of [5.5,10,14.5])g.panel((from+to)/2,y+v,to-from,.06,.02,seam)
  const shops=Math.max(1,Math.round((to-from)/5.2)),wide=(to-from)/shops
  for(const [i,x] of bays(from,to,shops).entries()){
    g.panel(x,y+.35,wide-.9,3.7,.04,dark)
    if(lod===2)continue
    for(const s of [-1,1])g.pane(x+s*(wide-.9)/4,y+.45,(wide-.9)/2-.12,3.3,.07,(i*5+s+12)%12)
    g.box(x,y+3.9,wide-.7,.3,.5,.5,steel)
    if(lod===0&&doors&&i%3===1)markDoor(g,'door',x,y,{name:'Пасаж'})
  }
}

export const place:Place={name:'dnipro-passage',buildings:[[81127802,{replace({b,building:{p},elevation,lod,cap}){
  const y=Math.max(...p.map(q=>elevation(...q)))+.1,low=Math.min(...p.map(q=>elevation(...q)))-1,top=y+19.4
  const f=new Face(p[2],p[1],b),w=f.length,deep=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])
  const from=w*.447,to=w*.607,c=(from+to)/2
  for(const g of edges(b,p)){
    g.panel(g.length/2,low,g.length,top-low,0,stone)
    g.box(g.length/2,top-.35,g.length+.3,.5,.15,.15,steel)
    if(Math.abs(g.length-w)<.1&&Math.hypot(g.x-p[2][0],g.z-p[2][1])<.1){slab(g,0,from,y,lod,true);slab(g,to,w,y,lod,true)}
    else slab(g,0,g.length,y,lod,g.length>60)
  }
  cap(b,p,top,roof)
  // The top storey stands back behind the cornice.
  const ring:Point[]=[[1.8,-2.6],[w-1.8,-2.6],[w-1.8,-deep+2.6],[1.8,-deep+2.6]]
  for(const g of loop(f,ring)){
    g.panel(g.length/2,top,g.length,4.2,0,stone)
    for(const [i,x] of bays(.6,g.length-.6,Math.round(g.length/4)).entries()){
      if(lod===2)g.panel(x,top+1,2.9,2,.04,0x59676d)
      else g.pane(x,top+1,2.9,2,.05,i%12)
    }
    g.box(g.length/2,top+3.9,g.length+.3,.4,.15,.15,steel)
  }
  cap(b,level(f,ring),top+4.2,roof)
  // The glass stair hall breaks through both cornices.
  const high=y+26,walls=[wall(f,[from,1],[to,1]),wall(f,[to,1],[to,-7]),wall(f,[to,-7],[from,-7]),wall(f,[from,-7],[from,1])]
  for(const [side,g] of walls.entries()){
    const n=4,rows=10,cell=g.length/n,tall=(high-y-.4)/rows
    g.panel(g.length/2,y,g.length,high-y,0,0x4f6168)
    if(lod===2)continue
    for(let i=0;i<n;i++)for(let k=side===0?0:7;k<rows;k++)g.pane((i+.5)*cell,y+.2+k*tall,cell-.1,tall-.1,.04,(i*3+k)%3*4,0xcfe0e0)
    for(let i=0;i<=n;i++)g.box(i*cell,y,.14,high-y,.16,.16,steel)
    for(let k=1;k<=rows;k++)g.box(g.length/2,y+k*tall,g.length,.1,.14,.14,steel)
  }
  cap(b,level(f,[[from,1],[to,1],[to,-7],[from,-7]]),high,0x66777c)
  const g=walls[0]
  g.box(g.length/2,y+4.1,g.length+.6,.35,1.3,1.3,steel)
  if(lod===0)markDoor(g,'door',g.length/2,y,{name:'Пасаж'})
  f.box(c,y+20.9,to-from+.7,1.75,1.5,.35,red,true)
  f.text('ПАСАЖ',c,y+21.05,1.5,1.53,0xffffff,true)
  return true
}}]]}
