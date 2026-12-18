import {distance,inArea,nearest,random} from './geography.ts'
import type {Area,Point} from './types.ts'

export const festivalXY=(u:number,v:number):Point=>[2265.835+.777*u-.629*v,1170.165+.629*u+.777*v]

// The two lawns are interior rings in the northern pedestrian square.
// Match their OSM footprints independently of vertex order and winding.
export function gardenType(a:Area){
  if(a.type==='flowerbed')return 'flowers'
  if(a.type!=='grass'||a.p.length!==4||Math.abs(a.p[0][0]-2266)>100||Math.abs(a.p[0][1]-1170)>100)return
  if(inArea(...festivalXY(-49,34),a)||inArea(...festivalXY(42,34),a))return 'civic'
}

export function inBed(areas:Area[],x:number,z:number){
  return areas.some(a=>a.type==='flowerbed'&&inArea(x,z,a))
}

type Plant={x:number;z:number;size:number;angle:number;color:number}
const cache=new WeakMap<Area,Plant[]>()
const hues=[0xf2b233,0xe98337,0xbe3758,0xe1829a,0xeae5ce,0x904779]
export function plants(a:Area){
  const cached=cache.get(a)
  if(cached)return cached
  const civic=gardenType(a)==='civic'
  const ps:Plant[]=[]
  const seed=a.id??Math.round(a.p[0][0]*100)
  const rng=random(seed)
  const rings=[a.p,...(a.holes??[])]
  // Walk the full footprint before assigning samples to pages. No random
  // samples are consumed by neighbours or by changes of detail level.
  for(const p of rings)for(let i=0;i<p.length;i++){
    const start=p[i],end=p[(i+1)%p.length],len=distance(start,end)
    if(len<.35)continue
    const dx=(end[0]-start[0])/len,dz=(end[1]-start[1])/len
    const n=Math.ceil(len/(civic?.57:.79))
    for(let j=0;j<n;j++){
      const along=(j+.5+.26*(rng()-.5))*len/n
      const x=start[0]+dx*along,z=start[1]+dz*along
      const side=inArea(x-dz*.08,z+dx*.08,a)?1:-1
      for(let row=0;row<(civic?2:1);row++){
        const t=side*((civic?.89:.59)+row*.46+rng()*.18)
        const q:Point=[x-dz*t,z+dx*t]
        if(!inArea(...q,a))continue
        if(rings.some(r=>r.some((v,k)=>distance(q,nearest(...q,v,r[(k+1)%r.length]))<.33)))continue
        const color=hues[(seed+i+row*2+Math.floor(j/12))%hues.length]
        // A single card survives at mid range. Face it across the border
        // and retain the same random draw so the planting positions stay fixed.
        const turn=rng()
        const angle=civic?turn*Math.PI:-Math.atan2(dz,dx)+(turn-.5)*.6
        ps.push({x:q[0],z:q[1],angle,size:.75+rng()*.45,color})
      }
    }
  }
  cache.set(a,ps)
  return ps
}

const protectedSurfaces=new Set(['sand','pedestrian','parking','square','pitch'])
export function blocksTufts(areas:Area[],x:number,z:number){
  return areas.some(a=>protectedSurfaces.has(a.type)&&inArea(x,z,a))
}
