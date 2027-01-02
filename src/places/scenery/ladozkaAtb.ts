import type {Area,Building,City,Item,Point} from '../../types.ts'

export const atb=154151532,block=5674896,tenant=4329050691

// August 2016 relation 5674896. Way 381107268 separates the two heights.
// The 2026 edit uses it in place of the shop's outer way 154151532.
export function withLadozkaAtb(city:City):City{
  const b=city.buildings.find(b=>b.id===block)
  if(!b||b.p.length!==6||b.p[0][0]!==-3049.25||city.buildings.some(o=>o.id===atb))return city
  const p:Point[]=[b.p[0],b.p[5],[-3018.07,-4105.44],[-3042.12,-4122.05],[-3044.93,-4121.74],
    [-3061.64,-4133.28],[-3061.76,-4135.61],[-3063.8,-4137.02],[-3058.18,-4145.11],
    [-3064.77,-4149.67],[-3050.7,-4169.92],[-3035.36,-4159.33]]
  const wing:Building={id:atb,p,type:'retail',levels:1,height:4.15,roof:'flat',material:'cladding'}
  const [x,z]=p[0],w=Math.hypot(p[1][0]-x,p[1][1]-z),u=(p[1][0]-x)/w,v=(p[1][1]-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const apron:Area={id:-atb,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[p[10],p[9],p[8],p[7],p[6],p[5],p[4],p[3],p[2],at(46.5,10.2),at(46.5,19.7),
      at(-16,19.2),at(-25,6),at(-24,-7),at(-21,-24)]}
  // The old pin was on the interior seam. Match its shop to the blue
  // entrance on the west end, not to the advertising frames facing the road.
  return {...city,buildings:[...city.buildings,wing],areas:[...city.areas,apron],
    items:city.items.map((i):Item=>{
      // Two other pins only moved into this wing in 2018. Their old
      // positions in the apartment block establish neither street sign.
      if(i.node===4343123590)return {type:'frontage',node:i.node,p:[-3008.35,-4185.96]}
      if(i.node===4343160890)return {type:'frontage',node:i.node,p:[-3023.42,-4167.79]}
      return i.node===tenant?{...i,p:at(-18.42,-2.52)}:i
    })}
}
