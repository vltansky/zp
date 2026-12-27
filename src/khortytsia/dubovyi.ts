import type {Boulder} from '../talus.ts'

export const dubovyi=154912347

// The DEM preserves the low southern incline. Leave its spine walkable and
// concentrate the exposed ribs on the northern head and both flanks.
export function dubovyiRidge(blocks:Boulder[],water:number,emit:(b:Boulder)=>void){
  for(const rock of blocks){
    const {x,y,z,r,height}=rock
    const across=(x+z+3550)*Math.SQRT1_2
    const along=(x-z+800)*Math.SQRT1_2
    const cleft=Math.sin(across*.34+.37*Math.sin(along*.25))+.36*Math.sin(along*.41)
    const north=Math.min(1,Math.max(0,(-z-1335)/76))
    const split=Math.abs(across+1.7*Math.sin(along*.19))
    if(z> -1390&&split<r+2.2)continue
    if(cleft<.66-1.6*north)continue
    // A common undulating crown links adjacent blocks. Preserve low ledges
    // at the toe where a full-height face would cover the sloping bedrock.
    const crest=4.75+.85*Math.cos(along*.115)+.52*Math.sin(across*.21)
    const relief=Math.min(height*.82,crest)*(.15+.85*north)*(.92+.12*cleft)
    // The terrain drops out at distance. Root each slab in the water plane
    // but require a visible crown above the local walkable surface.
    const rise=Math.min(1.95*r,y-water+relief)
    if(rise<=y-water+.5)continue
    emit({...rock,y:water,height:rise,slab:true})
  }
}
