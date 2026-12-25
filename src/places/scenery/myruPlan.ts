import type {MapDetail} from '../../mapDetail.ts'
import type {City,Point} from '../../types.ts'

// вулиця Миру beside the electrotechnical college (#70, #71), read from the
// August 2016 panoramas: the laboratory wing and the fence on a low wall.
export const labWingId=5674899
const street='osm/w1354160775#'
/** Brick piers stand about 5.5 m apart, the mapped line carries the bars. */
const pierStep=5.5

export function withMyru(city:City):City{
  const details=(city.details??[]).flatMap((d):MapDetail[]=>{
    if(!d.id.startsWith(street))return [d]
    const out:MapDetail[]=[{...d,fenceType:'metal_bars',height:1.7,plinth:.5}]
    for(let i=1;i<d.p.length;i++){
      const [a,b]=[d.p[i-1],d.p[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
      const n=Math.max(1,Math.round(l/pierStep))
      for(let k=i===1?0:1;k<=n;k++){
        const s=l*k/n,at=(o:number):Point=>[a[0]+u*(s+o),a[1]+v*(s+o)]
        out.push({id:`myru/pier${d.id.at(-1)}-${i}-${k}`,kind:'wall',estimated:true,height:2.35,p:[at(-.24),at(.24)]})
      }
    }
    return out
  })
  return {...city,details}
}
