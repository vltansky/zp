import {key,nearest,size,type World} from './geography.ts'

// The streaming key changes once per 20 m square. Query from its centre
// with a half-diagonal margin so even a corner retains 24 m of facade.
export const stride=20
const near=24+stride*Math.SQRT1_2
export function closeFacades(world:World,x:number,z:number,extra=0){
  const radius=near+extra,cx=(Math.floor(x/stride)+.5)*stride,cz=(Math.floor(z/stride)+.5)*stride
  const result=new Set<number>()
  for(let i=Math.floor((cx-radius)/size);i<=(cx+radius)/size;i++){
    for(let j=Math.floor((cz-radius)/size);j<=(cz+radius)/size;j++){
      // Walls are indexed in every intersected cell. Geometry uploads
      // belong only to the cell containing the footprint bounds' centre.
      const cell=world.cells.get(key(i,j))
      if(!cell)continue
      for(const building of cell.walls){
        const owner=world.owners.get(building)
        if(owner===undefined||result.has(owner))continue
        const ring=building.p
        for(let n=0;n<ring.length;n++){
          const [u,v]=nearest(cx,cz,ring[n],ring[(n+1)%ring.length])
          if((u-cx)**2+(v-cz)**2>radius*radius)continue
          result.add(owner)
          break
        }
      }
    }
  }
  return result
}
