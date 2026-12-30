// Storey counts inferred from mapped neighbours of a similar plan.
//
// Most footprints in the snapshot have no building:levels. The type default
// in buildingStyle.ts gives them 2 storeys (5 for apartments), so a mapped
// nine-storey block next to an untagged twin draws at half its height.
// Here an untagged footprint takes the median storey count of its nearest
// tagged neighbours whose area and long side are close to its own. The
// guess is interpolation, not a measurement: it lives in `guess`, never in
// `levels`, and every surveyed, registry or hand-fitted count wins over it.
//
// qa/floorGuess.spec.ts hides each tagged count and guesses it without the
// target's own 250 m square; current figures are in docs/floor-guess.md.
// GHSL building height was tested first and rejected (issue #37).

import {countedFloors} from './countedFloors.ts'

type Footprint={id:number;p:[number,number][];levels?:number;height?:number;type:string;shop?:string;name?:string;amenity?:string}

// Types whose default is a guess. Institutions, halls and sheds keep their
// archetypes in massing.ts and institutionPlan.ts, and so does any footprint
// with a shop, name or amenity: those are halls or public buildings.
const guessable=new Set(['yes','apartments','residential','house','detached'])
export const radius=300
const neighbours=3

type Shape={x:number;z:number;area:number;long:number}

// Area, centroid and the long side of the minimum-area bounding rectangle.
export function shape(p:[number,number][]):Shape{
  const n=p.length
  let twice=0,cx=0,cz=0
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n],x=a[0],z=a[1],u=b[0],v=b[1],c=x*v-u*z
    twice+=c;cx+=(x+u)*c;cz+=(z+v)*c
  }
  const area=Math.abs(twice)/2
  const x=twice?cx/(3*twice):p[0][0],z=twice?cz/(3*twice):p[0][1]
  let best=Infinity,long=0
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    if(l<1e-6)continue
    const ux=dx/l,uz=dz/l
    let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity
    for(let k=0;k<n;k++){
      const px=p[k][0],pz=p[k][1],s=px*ux+pz*uz,t=-px*uz+pz*ux
      if(s<a0)a0=s
      if(s>a1)a1=s
      if(t<b0)b0=t
      if(t>b1)b1=t
    }
    const w=a1-a0,h=b1-b0
    if(w*h<best){best=w*h;long=w>h?w:h}
  }
  return {x,z,area,long}
}

export const candidate=(b:Footprint)=>b.levels==null&&b.height==null&&guessable.has(b.type)&&!b.shop&&!b.name&&!b.amenity

// Flats learn only from flats and houses only from houses: a tagged garage
// row or shop of the same size says nothing about a block of flats. An
// untagged footprint may learn from any mapped neighbour.
const flats=new Set(['apartments','residential','dormitory'])
const homes=new Set(['house','detached','semidetached_house','terrace','bungalow'])
const kin=(target:string,neighbour:string)=>
  flats.has(target)?flats.has(neighbour):homes.has(target)?homes.has(neighbour):true

// With only two witnesses require much closer plans than for a median.
const twin=(a:Shape,b:Shape)=>Math.max(a.area,b.area)<=1.2*Math.min(a.area,b.area)&&
  Math.max(a.long,b.long)<=1.2*Math.min(a.long,b.long)

const similar=(a:Shape,b:Shape)=>b.area>=a.area*.5&&b.area<=a.area*2&&b.long>=a.long*.7&&b.long<=a.long*1.4

// `skip` drops candidate neighbours; the hold-out test uses it to exclude
// the target's own block so mapper clustering cannot flatter the score.
export function floorGuesses(buildings:Footprint[],
  {targets,skip}:{targets?:Footprint[];skip?:(target:Footprint,neighbour:Footprint)=>boolean}={}){
  const known=buildings.filter(b=>b.levels!=null&&b.levels>0)
  const shapes=new Map<Footprint,Shape>()
  const of=(b:Footprint)=>{let s=shapes.get(b);if(!s)shapes.set(b,s=shape(b.p));return s}
  const grid=new Map<number,Footprint[]>()
  for(const b of known){
    const {x,z}=of(b),key=Math.floor(x/radius)*65536+Math.floor(z/radius)
    let cell=grid.get(key)
    if(!cell)grid.set(key,cell=[])
    cell.push(b)
  }
  const radiusSq=radius*radius
  const result=new Map<number,number>()
  for(const b of targets??buildings.filter(candidate)){
    const s=of(b)
    if(!s.area)continue
    const i=Math.floor(s.x/radius),j=Math.floor(s.z/radius),near:[number,number,number,Shape][]=[]
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
      const cell=grid.get((i+di)*65536+(j+dj))
      if(!cell)continue
      for(const n of cell){
        if(n.id===b.id||skip?.(b,n))continue
        const t=of(n),dx=t.x-s.x,dz=t.z-s.z
        if(dx*dx+dz*dz<=radiusSq&&similar(s,t)&&kin(b.type,n.type))near.push([Math.hypot(dx,dz),n.id,n.levels!,t])
      }
    }
    if(near.length===2&&b.type==='apartments'){
      // Two shells of one OSM relation are only one independent vote.
      const [a,c]=near
      if(a[1]!==c[1]&&a[2]===c[2]&&twin(s,a[3])&&twin(s,c[3]))result.set(b.id,Math.round(a[2]))
    }
    if(near.length<neighbours)continue
    near.sort((a,c)=>a[0]-c[0]||a[1]-c[1])
    const counts=near.slice(0,neighbours).map(n=>n[2]).sort((a,c)=>a-c)
    result.set(b.id,Math.round(counts[neighbours>>1]))
  }
  return result
}

// The build payload and the QA fixtures attach the same guesses, so audits
// see the storeys the game draws.
export function applyFloorGuesses<B extends Footprint&{guess?:number}>(buildings:B[]){
  const guesses=floorGuesses(buildings)
  for(const b of buildings)if(guesses.has(b.id))b.guess=guesses.get(b.id)
  // After the guesses, so a count never changes what its neighbours get.
  for(const b of buildings)if(b.levels==null&&b.height==null&&countedFloors.has(b.id))b.levels=countedFloors.get(b.id)
  return buildings
}
