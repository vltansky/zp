import {inside,nearest,key,size,distance} from './geography.ts'
import type {City,Elevation,Item,Point} from './types.ts'
import {lifeSquare} from './lifePlan.ts'
import {parkFountain} from './parkPlan.ts'
import {pintaFountain} from './pintaPlan.ts'
import {isFestivalBasin} from './civicGardenPlan.ts'
import {pavedAtPoliak} from './aprilPlan.ts'

export function mappedPool(item:Item):Point[]|undefined{
  if(!item.basin||lifeSquare(...item.p)||parkFountain(...item.p))return
  const {ring,way}=item.basin
  // The mapped cafe circle overlaps the estimated carriageway by 1.8 m.
  // Trim the road-facing arc, preserving the opposite edge and the centre.
  if(way!==425091961)return ring
  return ring.map(([x,z])=>{
    const d=(x+785.49)*.783+(z-1305.19)*.622
    const shift=Math.max(0,3.32-d)
    return [x+.783*shift,z+.622*shift]
  })
}

// The builder for each mapped fountain, checked in this order. Every
// kind except the dry fallback renders moving water.
export function fountainKind(city:City,item:Item){
  const [x,z]=item.p
  if(isFestivalBasin(x,z))return 'festival'
  if(lifeSquare(x,z))return 'life'
  if(pintaFountain(x,z))return 'pinta'
  const park=parkFountain(x,z)
  if(park)return park
  if(mappedPool(item))return 'mapped'
  if(pondOutlet(city,item))return 'outlet'
  if(pavedAtPoliak(x,z))return 'poliak'
  return 'bowl'
}

export function pondOutlet(city:City,item:Item){
  return !item.basin&&city.areas.some(a=>a.type==='water'&&inside(...item.p,a.p)&&!a.holes?.some(h=>inside(...item.p,h)))
}

// The coarse elevation raster crosses both high and low banks of this pool.
// Level its bed before walls, terrain vertices and pedestrian heights diverge.
export function poolGrade(city:City,base:Elevation):Elevation{
  const item=city.items.find(i=>i.basin?.way===154566638)
  if(!item?.basin)return base
  const {ring}=item.basin,level=base(...item.p)
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const l=Math.min(...xs)-15,r=Math.max(...xs)+15,t=Math.min(...zs)-15,b=Math.max(...zs)+15
  return (x,z)=>{
    if(x<l||x>r||z<t||z>b)return base(x,z)
    if(inside(x,z,ring))return level
    let gap=15
    for(let i=0;i<ring.length;i++){
      const [u,v]=nearest(x,z,ring[i],ring[(i+1)%ring.length])
      gap=Math.min(gap,Math.hypot(x-u,z-v))
    }
    const f=Math.max(0,(gap-2)/13)
    return level+(base(x,z)-level)*f*f*(3-2*f)
  }
}

const rootGap=2
const banks=new WeakMap<City,Map<number,Point[][]>>()

// A basin can cross page boundaries. Register the whole walking margin
// with each renderer's city, independent of which tile owns the fountain.
export function poolPages(city:City){
  const saved=banks.get(city)
  if(saved)return saved
  const pages=new Map<number,Point[][]>()
  for(const item of city.items){
    const ring=mappedPool(item)
    if(!ring)continue
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    for(let i=Math.floor((Math.min(...xs)-rootGap)/size);i<=Math.floor((Math.max(...xs)+rootGap)/size);i++)
      for(let j=Math.floor((Math.min(...zs)-rootGap)/size);j<=Math.floor((Math.max(...zs)+rootGap)/size);j++){
        const id=key(i,j)
        if(!pages.has(id))pages.set(id,[])
        pages.get(id)!.push(ring)
      }
  }
  banks.set(city,pages)
  return pages
}

export function nearPool(city:City,x:number,z:number){
  const pages=poolPages(city)
  const rings=pages.get(key(Math.floor(x/size),Math.floor(z/size)))
  return !!rings?.some(ring=>inside(x,z,ring)||ring.some((a,i)=>
    distance([x,z],nearest(x,z,a,ring[(i+1)%ring.length]))<rootGap))
}
