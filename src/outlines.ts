import {baburkaSchoolWings} from './places/scenery/baburkaSchoolCourts.ts'
import {splitBabury10} from './places/scenery/babury10.ts'
import {marketId,marketSite} from './places/scenery/molodizhnaMarket.ts'
import {alignGallery} from './galleryPlan.ts'
import {coveredHallId,marketTerritoryId} from './bazaarGrounds.ts'
import type {Building,Point} from './types.ts'

const same=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1]
const matches=(a:Building,b:Building,count:number)=>a.p.slice(0,count).every((p,i)=>same(p,b.p[i]))
const plain=(b:Building)=>!b.entrances?.length&&!b.height&&!b.shop&&!b.name&&!b.roof&&!b.material&&!b.colour

export const hotelId=1489174938,podiumId=-1489174938

// Only reviewed pairs from data/outline_audit.py. Containment alone is
// ambiguous for markets, canopies and elevated floors. Never edit raw GIS.
export function resolvedOutlines(buildings:Building[]){
  const byId=new Map(buildings.map(b=>[b.id,b]))
  const omit=new Set<Building>()
  const a=byId.get(60905919),b=byId.get(506983650)
  if(a&&b&&a.type==='yes'&&b.type==='apartments'&&a.number==='110-А'&&a.number===b.number&&
    a.levels===5&&b.levels===5&&plain(a)&&a.p.length===4&&b.p.length===4&&matches(a,b,4))omit.add(a)

  // The two Peremohy relations share OSM way 60905947. The inner
  // building:part reaches the same storey as the enclosing shell.
  const part=byId.get(5674897),shell=byId.get(5674894)
  if(part&&shell&&part.type===shell.type&&part.number==='115-Б'&&shell.number===part.number&&
    plain(part)&&part.levels===9&&shell.levels===9&&part.p.length===8&&shell.p.length===10&&
    matches(part,shell,2)&&same(part.p[4],[2412.29,2178.37]))omit.add(part)

  // Two sections of Volodymyra Ukraintsia 36-А. OSM drew both as
  // building:part in the changeset that drew the block (123768537) and a
  // later edit retagged them as buildings. Every corner lies on the block's
  // own ring, so a second shell doubles its walls and hangs a second door
  // 1.9 m from the real one.
  const court=buildings.find(b=>b.id===14364830&&b.p.length===16)
  for(const id of [14364832,14364833]){
    const section=byId.get(id)
    if(court&&section&&court.number==='36-А'&&section.type===court.type&&!section.number&&!section.levels&&
      plain(section)&&section.p.length===4&&section.p.every(p=>court.p.some(q=>same(p,q))))omit.add(section)
  }

  // OSM draws the whole Krytyi rynok block as one building=market. The
  // hall is the separate way inside it, the rest are open rows (bazaars.ts).
  const territory=byId.get(marketTerritoryId),hall=byId.get(coveredHallId)
  if(territory&&hall&&territory.type==='market'&&hall.type==='market'&&territory.name==='Критий ринок'&&
    hall.p.every(([x,z])=>x>1190&&x<1460&&z>-36&&z<185))omit.add(territory)

  const market=byId.get(marketId)
  if(market&&marketSite(market))omit.add(market)

  const bare=byId.get(354665480),shop=byId.get(877446072)
  if(bare&&shop&&bare.type==='yes'&&!bare.number&&!bare.levels&&plain(bare)&&shop.type==='commercial'&&
    shop.levels===1&&shop.number==='83-А'&&bare.p.length===6&&shop.p.length===6&&matches(bare,shop,5)&&
    Math.hypot(bare.p[5][0]-shop.p[5][0],bare.p[5][1]-shop.p[5][1])<1.4)omit.add(bare)

  // Keep both address identities. The detached outline follows the short
  // return of 156 within 1 cm. Retain its lane-facing entrance plan.
  const block=byId.get(112577443),wing=byId.get(1285137003)
  const revised=new Map<Building,Building>()
  splitBabury10(byId,revised)
  // Both school relations retrace an outer way tagged as a separate
  // school. Keep the address-bearing relation and the only mapped count.
  for(const [owner,outer,number,count,levels,name] of [
    [10918594,192423832,'15',22,3,'Школа 32'],
    [21682487,1568762903,'73-А',4,undefined,undefined]
  ] as const){
    const school=byId.get(owner),wall=byId.get(outer)
    if(!school||!wall||school.type!=='school'||wall.type!=='school'||school.number!==number||
       wall.number||wall.name!==name||wall.levels!==levels||school.levels||school.height||
       !plain({...wall,name:undefined})||wall.amenity||wall.tourism||wall.startDate||wall.roofLevels||wall.abandoned||
       school.p.length!==count||wall.p.length!==count||!matches(wall,school,count))continue
    omit.add(wall)
    if(levels)revised.set(school,{...school,levels})
  }

  const north=byId.get(87150230),tower=byId.get(312042971)
  if(north&&tower){
    const fitted=alignGallery(north,tower)
    if(fitted)revised.set(north,fitted)
  }
  if(block&&wing&&block.number==='156'&&wing.number==='4'&&block.type==='apartments'&&
    wing.type==='apartments'&&!block.entrances?.length&&block.p.length===6&&wing.p.length===4&&
    wing.p.slice(0,3).every((p,i)=>same(p,block.p[i+2]))){
    const [a,b,c,,,end]=block.p,d=wing.p[3]
    const [x,z]=block.p[4]
    const len=(p:Point)=>Math.hypot(p[0]-x,p[1]-z)
    if(len(d)<len(end)&&Math.abs((end[0]-x)*(d[1]-z)-(end[1]-z)*(d[0]-x))<.01*len(end)){
      revised.set(block,{...block,p:[a,b,c,d,end],party:[c,d]})
      revised.set(wing,{...wing,party:[c,d]})
    }
  }
  const schoolWings=baburkaSchoolWings(byId,revised)
  const result=buildings.filter(b=>!omit.has(b)).map(b=>revised.get(b)??b)
  result.push(...schoolWings)
  // The extract omits building:part without a parent. Anchor this single
  // recovery to the shared vertex with No. 4 and yield to a resurvey.
  if(byId.get(6178517)?.p.some(p=>same(p,[2015.66,1214.03]))&&!byId.has(hotelId)&&
    !buildings.some(b=>b.p.some(p=>same(p,[2062.6,1180.69]))||
      (b.number==='135'||b.type==='hotel')&&b.p.some(([x,z])=>Math.hypot(x-2042,z-1187)<75))){
    result.push({id:hotelId,type:'hotel',number:'135',name:'Інтурист',levels:12,height:39,
      p:[[2015.66,1214.03],[2039.56,1185.42],[2021.26,1170.88],[2033.12,1156.35],[2062.6,1180.69],[2023.26,1224.84]]})
    // The glass podium carries on past the avenue end of the tower. Bearings
    // from two August 2016 panoramas put its corner 11 to 14 m out.
    const [a,b]:Point[]=[[2062.6,1180.69],[2033.12,1156.35]],[u,v]=[.665,-.747]
    result.push({id:podiumId,type:'hotel',levels:2,height:9,
      p:[a,b,[b[0]+11*u,b[1]+11*v],[a[0]+11*u,a[1]+11*v]]})
  }
  return result
}
