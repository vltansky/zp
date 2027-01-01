import type {Area,Building,Point} from '../../types.ts'

// The two sides of the entrance follow Charivna. The rear strip
// faces the inner aisle. Only roof lines visible in the archive are traced.
export const foodRow=840760375
export const west=-840760375,east=-98730500,inner=-155025261
function strip(id:number,x:number,z:number,length:number,depth:number):Building{
  const u=.831,v=-Math.sqrt(1-u*u)
  const at=(a:number,d:number):Point=>[x+a*u-d*v,z+a*v+d*u]
  return {id,type:'retail',roof:'flat',...(id===inner?{}:{levels:1,height:3.45}),
    p:[at(0,0),at(length,0),at(length,depth),at(0,depth)]}
}
export const stalls=[
  strip(west,8240.6,1246.4,26.5,5.4),
  strip(east,8265.4,1226.2,39,4.3),
  strip(inner,8262,1259,59,5)
]
export const court:Area={id:west,type:'pedestrian',use:'forecourt',surface:'asphalt',
  p:[[8234.8,1243],[8297,1200],[8313,1225],[8298,1236],[8261,1261],[8254,1261]]}
