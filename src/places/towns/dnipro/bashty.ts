import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import type {BuildingHooks,Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {prism} from '../../../turnedForms.ts'
import {bays,level,loop,mass,sash} from './parts/massing.ts'

// The twin Towers on the embankment hill, from street and river photos of the
// 2010s: 28 banded storeys, corners cut back in steps, a dark pyramid on top.
const spandrel=0xd8d0bc,trim=0xf1eee4,roof=0x4a4f59,glass=0x2c3440,loggia=0x1c1f24
const storey=3.35,ground=5.4

// Storey from which a tier applies, half width, depth of one corner step, steps.
type Tier=readonly [from:number,half:number,step:number,steps:number]
const tiers:readonly Tier[]=[[0,16.6,2.3,3],[20,15.6,2.3,3],[23,14.3,2.4,3],[26,12.6,2.3,3]]
const storeys=28

function outline(half:number,step:number,steps:number):Point[]{
  const quarter:Point[]=[]
  for(let i=0;i<=steps;i++){
    quarter.push([half-i*step,half-(steps-i)*step])
    if(i<steps)quarter.push([half-(i+1)*step,half-(steps-i)*step])
  }
  return [0,1,2,3].flatMap(turn=>quarter.map(([x,z]):Point=>{
    for(let k=0;k<turn;k++)[x,z]=[-z,x]
    return [x,z]
  }))
}

const tower:BuildingHooks['replace']=({b,building:{p},elevation,lod,cap})=>{
  const centre:Point=[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2]
  const side=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),ux=(p[1][0]-p[0][0])/side,uz=(p[1][1]-p[0][1])/side
  // Local origin on the axis: along the north front, outward to the river.
  const f=new Face([centre[0]-ux,centre[1]-uz],[centre[0]+ux,centre[1]+uz],b)
  const at=(q:Point):Point=>[q[0]+1,q[1]]
  const grades=p.map(q=>elevation(...q)),y=Math.max(...grades),low=Math.min(...grades)-1
  for(const g of mass(f,[-16.6,18.6],17.4,-17.4,low,y+ground-.5,spandrel,0x8f8c84)){
    for(const x of bays(1,g.length-1,8)){
      sash(g,x,y+.5,3.3,3.3,.12,lod,x)
      if(lod===0&&Math.abs(x-g.length/2)<2.5)markDoor(g,'door',x,y)
    }
  }
  for(const [t,[from,half,cut,steps]] of tiers.entries()){
    const to=tiers[t+1]?.[0]??storeys,ring=lod===2?outline(half,cut*steps/1.6,1):outline(half,cut,steps)
    const base=y+ground+from*storey-.5,top=y+ground+to*storey+.5,white=t>1?trim:spandrel
    for(const g of loop(f,ring.map(at))){
      const long=g.length>6,n=long?Math.round((g.length-3.2)/2/2.4)*2:1
      g.panel(g.length/2,base,g.length,top-base,0,glass)
      if(long)g.panel(g.length/2,base,3,top-base,.04,loggia)
      for(let k=from;k<=to;k++){
        const v=y+ground+k*storey
        if(lod===2){g.panel(g.length/2,v-.5,g.length,storey*.52,.14,white);continue}
        g.box(g.length/2,v-.6,g.length+.3,1.75,.15,.35,k===to?trim:white,true)
        if(k===to)continue
        if(!long){sash(g,g.length/2,v+1.15,g.length-.3,1.55,.05,lod,k);continue}
        const half=(g.length-3.2)/2,w=half/(n/2)
        for(let i=0;i<n;i++){
          const x=i<n/2?(i+.5)*w:g.length-(n-i-.5)*w
          sash(g,x,v+1.15,w-.14,1.55,.05,lod,k+i)
        }
      }
    }
    cap(b,level(f,ring.map(at)),top,t===tiers.length-1?roof:0xb9b3a4)
  }
  // A short white drum carries the pyramid and its finial.
  const head=y+ground+storeys*storey+.5
  prism(f,[1,0],[[11.4,head],[11.4,head+1.6]],8,Math.PI/8,trim)
  const tip=head+17,r=11.6,ring:Point[]=[[-r,-r*.5],[-r*.5,-r],[r*.5,-r],[r,-r*.5],[r,r*.5],[r*.5,r],[-r*.5,r],[-r,r*.5]]
  for(const g of loop(f,ring.map(at))){
    const m=g.length/2,d=-Math.hypot(...inwardOffset(g,centre))
    g.poly([0,head+1.5,0],[g.length,head+1.5,0],[m,tip,d],[m,tip,d],roof,g.length>7?1:.88)
  }
  prism(f,[1,0],[[.5,tip-1.2],[.28,tip+1],[.06,tip+5]],lod===2?4:6,0,roof)
  return true
}

/** From the middle of a wall to the tower axis. */
const inwardOffset=(g:Face,c:Point):Point=>{const [x,z]=inward(g,g.length/2,0);return [c[0]-x,c[1]-z]}

export const place:Place={name:'dnipro-bashty',buildings:[
  [151360606,{replace:tower}],
  [151360595,{replace:tower}]
]}
