import type {MapDetail} from './mapDetail.ts'
import type {City,Point} from './types.ts'

type Strip=readonly [lane:number,first:number,last:number]
type Site={origin:Point,angle:number,trade:'produce'|'clothes'|'mixed',strips:Strip[]}

// Estimated runs in surveyed clear space, not an extrapolation to every
// market pin. Each run leaves cross aisles and a gap at the site boundary.
const sites=new Map<string,Site>([
  ['w162824582',{origin:[1435,1974],angle:2.23,trade:'clothes',
    strips:[[-1,-2,4],[-3,-1,6],[-5,-1,5],[-4,8,14],[-6,7,13]]}],
  ['w179278321',{origin:[4064,2805],angle:2.28,trade:'produce',
    strips:[[0,0,3],[1,0,4],[-1,0,3],[-2,0,2],[2,5,7]]}],
  ['w418518344',{origin:[6375,4275],angle:.14,trade:'clothes',
    strips:[[-1,-4,6],[0,-4,6],[1,-1,5],[-3,5,10],[-4,7,10],[3,-5,0]]}],
  ['w890726461',{origin:[-203,-1507],angle:1.39,trade:'mixed',
    strips:[[-1,-2,2],[0,-2,1],[1,-1,0]]}]
])

export const rowSize={width:12,depth:1.6}

export function* bazaarRows(city:City):Generator<MapDetail>{
  for(const campus of city.campuses??[]){
    const site=sites.get(campus.id)
    if(!site||campus.type!=='marketplace')continue
    const {origin:[x,z],angle,trade,strips}=site,c=Math.cos(angle),s=Math.sin(angle)
    for(const [lane,first,last] of strips)for(let i=first;i<=last;i++)for(const side of [-1,1]){
      const u=18*i,v=13*lane+side*2.9
      // Both counters face the same clear aisle. Stable grid addresses
      // keep the merchandise unchanged when another strip is extended.
      const id='bazaar/'+campus.id+'/'+lane+'/'+i+'/'+side
      const produce=trade==='produce'||trade==='mixed'&&lane>=0
      const seed=(Math.abs(lane+13)*67+(i+20)*17+side*5)
      yield {id,kind:'bazaar',p:[[x+u*c-v*s,z+u*s+v*c]],angle:angle+(side>0?Math.PI:0),
        estimated:true,bazaar:{produce,seed,entryEnd:i===first?side*5.8:0,quiet:campus.id==='w162824582'}}
    }
  }
}
