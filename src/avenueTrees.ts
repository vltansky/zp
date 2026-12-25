import rows from '../data/avenueTrees.json' with {type:'json'}
import {key,size} from './grid.ts'
import {quayTrees} from './places/shore/plan.ts'
import type {Point,Road} from './types.ts'

// Crowns read off the canopy raster beside Sobornyi, with the species of
// each block judged from the August 2016 street views. See docs/avenue-trees.md.
export type AvenueTree=[x:number,z:number,height:number,diameter:number,species:number]
export const avenueTrees=new Map<number,AvenueTree[]>()
for(const row of rows as AvenueTree[]){
  const k=key(Math.floor(row[0]/size),Math.floor(row[1]/size))
  if(!avenueTrees.has(k))avenueTrees.set(k,[])
  avenueTrees.get(k)!.push(row)
}

/** Everything planted by hand in one page: the avenue and the river walk. */
export const plantedTrees=(page:number)=>[...avenueTrees.get(page)??[],
  ...quayTrees.filter(([x,z])=>key(Math.floor(x/size),Math.floor(z/size))===page)]

// The survey covers this strip outside both kerbs and the median. Every
// other source of trees yields to it here, including where it found a gap.
export const avenueReach=11
export const onAvenue=(r:Pick<Road,'name'|'type'>)=>r.name==='Соборний проспект'&&r.type==='primary'
export function besideAvenue(edges:Iterable<{r:Road;a:Point;b:Point}>,x:number,z:number){
  for(const {r,a,b} of edges){
    if(!onAvenue(r))continue
    const u=b[0]-a[0],v=b[1]-a[1],reach=r.w/2+avenueReach
    const t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)))
    if((x-a[0]-t*u)**2+(z-a[1]-t*v)**2<reach*reach)return true
  }
  return false
}

export function nearAvenueTree(x:number,z:number,r:number){
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++){
    for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
      if(avenueTrees.get(key(i,j))?.some(([u,v])=>(x-u)**2+(z-v)**2<r*r))return true
    }
  }
  return false
}
