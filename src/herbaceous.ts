import {random} from './geography.ts'
import {tyreCentres} from './courtPlan.ts'
import type {Point} from './types.ts'

export type Species='plantain'|'foxtail'|'daisy'|'cosmos'|'marigold'
interface Plant {x:number;z:number;lift:number;patch:number;species:Species;angle:number;scale:number}

// The painted ground vetoes paving before this call. Restrict wild plants
// to the grass side of a break, leaving uninterrupted lawns short.
export function vergeSpecies(pixels:Uint8Array,k:number,stride:number,seed:number){
  if((seed&255)>42)return
  if(pixels[k-3]&&pixels[k+3]&&pixels[k-stride*3]&&pixels[k+stride*3])return
  return (seed&255)<5?'daisy':(seed&255)<21?'plantain':'foxtail'
}

export function courtyardFlowers(ring:Point[]){
  const result:Plant[]=[]
  // Match the local axes of the two vineBeds faces. Their tyre rims and
  // steel edging are on the building page, independent of the lawn mask.
  function patch(edge:number,u:number,d:number,r:number,n:number,species:Species,lift=0){
    const [x,z]=ring[edge+1],[endX,endZ]=ring[edge]
    const length=Math.hypot(endX-x,endZ-z),du=(endX-x)/length,dv=(endZ-z)/length
    const patch=Math.round(u*871+d*437),rnd=random(patch)
    for(let i=0;i<n;i++){
      const a=i*2.4+rnd()*.51,t=r*Math.sqrt((i+.25)/n)
      const along=u+t*Math.cos(a),depth=d+t*Math.sin(a)
      result.push({x:x+du*along-dv*depth,z:z+dv*along+du*depth,patch,lift,species,
        scale:(.83+.37*rnd())*(1-.14*t/r),angle:a+rnd()*1.62})
    }
  }
  for(const [i,[u,d]] of tyreCentres.entries()){
    patch(0,u,d,.147,8,i===0?'cosmos':i===1?'marigold':'daisy',.124)
  }
  for(const [u,d,species] of [
    [7.75,3.67,'marigold'],[8.52,3.84,'cosmos'],[9.44,3.65,'daisy'],
    [10.61,3.84,'cosmos'],[15.86,3.82,'marigold'],[16.53,3.68,'daisy'],
    [17.06,3.94,'cosmos'],[18.67,3.68,'marigold']
  ] as const)patch(0,u,d,.27,9,species)
  for(const [u,d,species] of [
    [1.35,2.15,'marigold'],[1.84,3.53,'cosmos'],[3.04,3.72,'daisy'],
    [3.22,2.43,'cosmos'],[4.86,3.53,'marigold'],[5.7,3.21,'cosmos']
  ] as const)patch(1,u,d,.4,13,species)
  return result
}
