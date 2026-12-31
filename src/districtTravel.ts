import {size} from './grid.ts'

type Tile={i:number;j:number}
type Region=(i:number,j:number)=>string
export const districtSupport=2
export const mapApproach=120
export const landingTolerance=28
// Include the three-circle car hull and the street fixtures whose owner
// page is across a seam.
export const landingCollisionReach=landingTolerance+5
export const landingPackRadius=districtSupport+1
const mapPackRadius=landingPackRadius+Math.ceil(mapApproach/size)

export function predictedTile(x:number,z:number,vx:number,vz:number):Tile|undefined{
  const speed=Math.hypot(vx,vz)
  if(speed<.35)return
  // Stay within a neighbouring 8×8 district even at top speed. Slow movement
  // still warms the district one page ahead rather than at the boundary.
  const distance=Math.min(size*4,Math.max(size,speed*7)),time=distance/speed
  return {i:Math.floor((x+vx*time)/size),j:Math.floor((z+vz*time)/size)}
}

export function landingPacks(required:ReadonlySet<number>,region:Region):Tile[]{
  const chosen=new Map<string,Tile>()
  for(const address of required){
    const i=Math.round(address/65536),j=address-i*65536
    // The eight-page span can touch at most two districts per axis. Its
    // four corners enumerate all support packs, including diagonal ones.
    for(const a of [i-mapPackRadius,i+mapPackRadius])for(const b of [j-mapPackRadius,j+mapPackRadius]){
      const id=region(a,b)
      if(!chosen.has(id))chosen.set(id,{i:a,j:b})
    }
  }
  return [...chosen.values()]
}
