import type {Area,City,Point} from '../../types.ts'

// Only low kiosks confirmed on the August 2016 map and visible in a
// street view. Edge i faces from p[i] to p[i-1]. See retail-kiosks.md.
export type Booth={
  id:number;front:number;side?:number;cap?:number;stripe?:number
  shutter?:boolean;awning?:boolean;skirt?:boolean;apron?:number
}
export const booths:Booth[]=[
  {id:155004980,front:3,shutter:true,apron:1.5},
  {id:338852280,front:1,side:0,cap:0xeeeae1,awning:true,apron:2.6},
  {id:357792376,front:3,awning:true},
  {id:363299138,front:2,cap:0x625756},
  {id:363299255,front:3,side:0,cap:0x356e96,awning:true,apron:2.4},
  {id:378211363,front:3,awning:true},
  {id:378838164,front:0,skirt:true},
  {id:383628269,front:1,side:0,cap:0x9cb4bc,apron:1.9},
  {id:386800950,front:2,shutter:true},
  {id:386800952,front:0,awning:true},
  {id:387320237,front:0,side:3,cap:0xd7d8cd,apron:2},
  {id:387320353,front:0,cap:0x914954,apron:1.9},
  {id:387911896,front:0,cap:0xc13e3d,apron:2.6},
  {id:420051257,front:1,side:0,cap:0x314b87,stripe:0xb83539},
  {id:871571761,front:0,side:1,shutter:true,cap:0xe4e3d9,apron:1.3}
]
const plans=new Map(booths.map(o=>[o.id,o]))

export function withRetailKiosks(city:City):City{
  let buildings=city.buildings
  const paving:Area[]=[]
  for(const [i,b] of buildings.entries()){
    const plan=plans.get(b.id)
    if(!plan||b.shop!=='kiosk'||b.p.length!==4||b.levels!=null||b.height!=null)continue
    if(buildings===city.buildings)buildings=buildings.slice()
    buildings[i]={...b,type:'retail',levels:1,height:plan.skirt?3.25:2.5,roof:'flat'}
    // The Rustavi stop and the ice cream window share the same pad.
    if(b.id===420051257){
      paving.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
        p:[b.p[1],b.p[0],b.p[3],[-6885.2,-3630.8],[-6898.85,-3633],[-6894.42,-3647],[-6886,-3644.7]]})
      continue
    }
    if(!plan.apron)continue
    const a=b.p[plan.front],c=b.p[(plan.front+3)%4]
    const dx=c[0]-a[0],dz=c[1]-a[1],k=plan.apron/Math.hypot(dx,dz)
    const out=([x,z]:Point):Point=>[x-k*dz,z+k*dx]
    paving.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:[a,c,out(c),out(a)]})
  }
  return buildings===city.buildings?city:{...city,buildings,areas:[...city.areas,...paving]}
}
