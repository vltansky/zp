import type {Building} from '../../types.ts'

// Surveyed roofs inside the 2012 children's railway zoo, way 198770373.
// Keep the centre path and the platforms outside both solid enclosures.
export const emus=93_000_025_454,deer=93_000_035_061
export function zooShelter(b:Building){
  if(b.type!=='house'||b.p.length!==4||b.levels||b.height||b.name||b.roof)return b
  const [x,z]=b.p[0]
  if(b.id===emus&&x===5190.3&&z===6599.8||b.id===deer&&x===5169.4&&z===6592.2)
    return {...b,type:'stable',levels:1,height:3.2,roof:'skillion'}
  return b
}
