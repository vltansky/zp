import type {City,Point} from './types.ts'

// Ordered from the avenue towards Kombat. Insets keep the transverse paths
// clear even where the angle of the paving changes.
const walks=[556894066,556894062,556894063,556894064,556894065]
export function gloryBeds(city:City){
  const centers=new Map<number,Point>()
  for(const {id,p} of city.roads){
    if(id<556894062||id>556894066||p.length!==2)continue
    centers.set(id,[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2])
  }
  return walks.slice(1).flatMap((id,i)=>{
    const a=centers.get(walks[i]),b=centers.get(id)
    if(!a||!b)return []
    const dx=a[0]-b[0],dz=a[1]-b[1],length=Math.hypot(dx,dz)-4.8
    if(length<5)return []
    return [{x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,length,angle:Math.atan2(dx,dz)}]
  })
}

