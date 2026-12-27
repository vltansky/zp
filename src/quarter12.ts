import type {Staircase} from './entrances.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Area,Building,City,Point,Road} from './types.ts'

export const sobornyi175=163559970
export const metal17a=488736974
export const virnyiWidth=4.3,virnyiScreen=3.68
export const metal15a=163559987
export const metal17aStair:Staircase={edge:0,center:.52,width:3.18,landing:1.02,count:3,rise:0,flare:0}
type Door=Staircase&{head:'segment'|'round'|'square';tint:number}

// Orient along the reversed source edges, as Face and Approach do. The
// 2013 yard frame supplies the pair on the south wing and the tall bend
// portal. The fountain view locates the three stair towers on the north.
export const sobornyi175Doors:Door[]=[
  {edge:11,center:.77,width:2.05,landing:.72,count:2,rise:0,flare:0,head:'segment',tint:0x51463c},
  {edge:11,center:.46,width:1.86,landing:.61,count:0,rise:0,flare:0,head:'segment',tint:0x5a4a3f},
  {edge:13,center:.18,width:1.86,landing:.68,count:0,rise:0,flare:0,head:'segment',tint:0x62564a},
  {edge:13,center:.44,width:1.97,landing:.72,count:0,rise:0,flare:0,head:'segment',tint:0x4d3c3c},
  {edge:13,center:.709,width:1.71,landing:.61,count:0,rise:0,flare:0,head:'square',tint:0x51655a},
  {edge:13,center:.902,width:2.36,landing:.74,count:0,rise:0,flare:0,head:'round',tint:0x604137}
]
export const sobornyi175Risalits=[.18,.44,.709] as const

const firstWalk=-120600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// The open strips are shared by the two summer aerials. Fit the joins
// around the existing passages without replacing the earlier yard aprons.
const walks=[
  walk(0,1.6,[[-391.17,-726.25],[-380.4,-733.4],[-369.1,-746.9],[-354.8,-763.7],[-353.6,-775]]),
  walk(1,1.55,[[-369.1,-746.9],[-362.1,-740.3],[-355.3,-743.1],[-349.7,-756.4]]),
  walk(2,1.7,[[-428.02,-627.54],[-421.8,-636.2],[-415.8,-639.3],[-414.3,-638.5],[-400,-628.5],[-391.8,-631.6]]),
  walk(3,1.7,[[-327,-676.1],[-340.9,-681.2],[-353.2,-681],[-361.3,-680.4],[-372.7,-665]])
]

// The 2016 view from Verkhna shows a broken line of shrubs through the
// trunks. Keep it outside the yard access and behind the street apron.
const shrubs:MapDetail[]=[
  {id:'quarter12/verkhna-shrubs-west',kind:'fence',fenceType:'hedge',height:1.12,p:[[-365.8,-621.1],[-359.9,-625.6]]},
  {id:'quarter12/verkhna-shrubs-east',kind:'fence',fenceType:'hedge',height:.92,p:[[-348.2,-640.1],[-343.1,-640.4]]}
]
// Both 2016 frontages stand behind a paved apron flush with the avenue
// walkway. Fit that outer edge to the local setback while retaining the kerb.
function metalApron(b:Building,id:number,depth:number):Area{
  const [x,z]=b.p[1],[u,v]=b.p[0],w=Math.hypot(u-x,v-z),dx=(u-x)/w,dz=(v-z)/w
  const at=(a:number,d:number):Point=>[x+a*dx-d*dz,z+a*dz+d*dx]
  return {id,type:'pedestrian',use:'footway',surface:'paving_stones',
    p:[at(-.86,.06),at(w+.86,.06),at(w+1.3,depth),at(-1.3,depth)]}
}
const colours=new Map([[163559984,'#b3a18b'],[163559995,'#b7a290']])

export function addQuarter12(city:City):City{
  if(!city.buildings.some(b=>b.id===sobornyi175)||city.roads.some(r=>r.id===firstWalk))return city
  const buildings=city.buildings.map(b=>{
    const colour=colours.get(b.id)
    return colour?{...b,material:'brick',colour}:b
  })
  const aprons=buildings.flatMap(b=>b.id===metal17a?[metalApron(b,-120610,13.57)]:
    b.id===metal15a?[metalApron(b,-120611,13.18)]:[])
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,...aprons],
    details:[...city.details??[],...shrubs]}
}
