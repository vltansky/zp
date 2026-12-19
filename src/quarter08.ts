import type {City,Point,Road} from './types.ts'

export const dobrolubova19=529064384
export const fanatska21=163557389
export const fanatska21Stair={edge:2,center:.3,width:1.47,landing:.66,count:3,rise:0,flare:0}

const firstWalk=-80500
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Cross-reference the visible segments in the 2013 and 2017 imagery
// against the mapped lanes. The short joints under the canopy are fitted.
const walks=[
  walk(0,1.8,[[-622.8,-998.9],[-595.5,-976.2],[-580.7,-964]]),
  walk(1,2.05,[[-691.2,-943.1],[-657.5,-985.2],[-631.7,-1017.6]]),
  walk(2,2.1,[[-687.3,-884.2],[-680.15,-892.9],[-673.2,-902.55]]),
  walk(3,1.8,[[-786.9,-826.1],[-754.1,-866.9],[-727.4,-900.5]]),
  walk(4,1.85,[[-660,-957.7],[-636,-939.2],[-613.2,-921.9]]),
  walk(5,1.8,[[-738.5,-862.1],[-716.5,-844],[-695.6,-826.8]])
]

// Mature crowns visible on both sides of the 2015 pruning report.
// Stems and heights are estimates within the planted strips.
export const quarter08Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [-619.6,-979.5,9.2,7],[-608.3,-970.5,9.5,7.9],[-598.8,-958.9,8.8,7.4],
  [-663.8,-970.8,10.5,8.1],[-672,-960.8,8.9,7.1],[-648.5,-944.1,9.5,7.6],
  [-695.7,-884.4,10.5,8.1],[-681.6,-876.7,10.3,7.6],[-670.1,-887.5,8.3,7.2],
  [-737.5,-868.6,10.2,8.2],[-767.8,-841.1,8.2,6.1],[-756.5,-838.1,9.6,7.8],
  [-711.4,-833.4,9.1,7.8],[-697.9,-817.9,8.4,6.2]
]

export function addQuarter08(city:City):City{
  if(!city.buildings.some(b=>b.id===dobrolubova19))return city
  const buildings=city.buildings.map(b=>{
    // The clinic opened in 2021 and its mapped customer entrance dates to
    // 2025. Retain the older shell before institutional planning indexes it.
    if(b.id===dobrolubova19&&b.amenity==='clinic'){
      const {amenity,entrances,name,...shell}=b
      return {...shell,type:'yes',roof:'hipped'}
    }
    if(b.id===fanatska21)return {...b,material:'brick',colour:'#b9aa91'}
    return b
  })
  const roads=city.roads.some(r=>r.id===firstWalk)?city.roads:[...city.roads,...walks]
  return {...city,buildings,roads}
}
