import {lyceum79,lyceum79Annexes} from './quarter20.ts'
import {sonechkoBuilding} from './sonechkoPlan.ts'
import {gorobchikBuilding} from './gorobchikPlan.ts'
import {eduFinishes,eduLabels,eduSchoolNumbers,eduWings} from './edu/index.ts'
import type {Building,City,Point} from './types.ts'

// Building way, school number. Never use addr:housenumber as the school
// number. The campus polygon and the classroom block often have separate IDs.
export const schools=new Map<number,number>([
  [118932679,89],[163552842,30],[163553702,31],[164362734,79],
  [103801287,28],[164367166,71],[164447526,20],[214166884,14],
  [214171481,83],[214175263,17],[273097791,23],[60905820,44],
  [60905891,76],[127568418,11],[163207055,18],[158445532,42],
  [478605155,60],[111976387,66],[60905852,25],[117092419,27],
  [1195063276,36],[311086256,46],[98977339,49],[161851503,12],[163552838,62],
  // Campus way 154388619 «Гімназія №50» has no building tag; the classroom block is 901653413.
  [901653413,50],
  [158438473,93], // Полякова, 9, docs/places/poliakova-9.md
  [378530127,70],[60905951,1],[60908526,72],[103801283,78],[112577405,94],[475669939,39],
  // Match the separate school POI to its host block, never to the site boundary.
  [353802200,15],[354789990,52],[379096451,65],
  // src/edu workstreams come last so they can correct a number above.
  ...eduSchoolNumbers
])

// Named schools and attached classroom wings with building=yes in the extract.
// A second block must not create a second numbered map label.
const wings=new Set([163553753,164367211,164367178,164041904,194727930,98977341,98977352,300805624,300805625,...lyceum79Annexes,...eduWings])

export function isSchool(b:Building){
  return b.type==='school'||schools.has(b.id)||wings.has(b.id)
}

// Finishes from the exterior references in docs/schools.md. Colours are
// estimates under daylight. Preserve explicit material and survey overrides.
export const schoolFinishes=new Map<number,{wall:number,base:number,brick:boolean,entry?:{frame:number;title:string}}>([
  [163207055,{wall:0xc0beb7,base:0x8a837e,brick:true,entry:{frame:0xb099dd,title:'ШКОЛА ФІЗИЧНОЇ КУЛЬТУРИ №18'}}],
  [sonechkoBuilding,{wall:0xc9b79a,base:0x8d7b65,brick:true}],
  [gorobchikBuilding,{wall:0xc8b593,base:0x42745d,brick:true}],
  [1551796994,{wall:0xb2d5e2,base:0x778b99,brick:true}],
  [379096451,{wall:0xe1d6bb,base:0x225580,brick:true}],
  [103801287,{wall:0xc9c6b9,base:0x957f82,brick:true}],
  [273097791,{wall:0xdac6b1,base:0x965136,brick:false}],
  [163552842,{wall:0xa88969,base:0x746354,brick:true}],
  [163553702,{wall:0xb9a78e,base:0x767670,brick:true}],
  [163553753,{wall:0xb9a78e,base:0x767670,brick:true}], // №31, Фанатська, 4
  [164367178,{wall:0xcfb899,base:0x9b8872,brick:true}],
  [lyceum79,{wall:0xc5b598,base:0x8a624c,brick:true}],
  [lyceum79Annexes[0],{wall:0xb9bfc3,base:0x8f979d,brick:false}],
  [lyceum79Annexes[1],{wall:0xbca88c,base:0x897362,brick:true}],
  ...eduFinishes
])

export function civicLabels(city:City){
  const names=new Map([
    [475839945,'ЗІЕІТ'],[47497166,'ОРТ Алеф'],[52501586,'ДК Дніпроспецсталь'],[5390583,'РАЦС'],
    [428980449,'McDonald’s'],[680080215,'Думка'],[163553722,'Соборний, 220'],
    [311086247,'Запорізьке ВІПУ'],
    [82513303,'Музична школа №4'],
    ...eduLabels
  ])
  const labels:[Point,string][]=[]
  for(const b of city.buildings){
    const n=schools.get(b.id)
    const label=n?'№'+n:names.get(b.id)
    if(!label)continue
    const centre:Point=[0,0]
    for(const [x,z] of b.p){centre[0]+=x/b.p.length;centre[1]+=z/b.p.length}
    labels.push([centre,label])
  }
  return labels
}

// Use the clockwise facade ring used by Face. Prefer the widest clear
// elevation, then the bay nearest its centre. Ring order breaks ties.
export function schoolEntry(ring:Point[],blocked?:(x:number,z:number,r:number)=>boolean):Point|undefined{
  let best=0,door:Point|undefined
  for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)
    if(length<=best||length<10)continue
    const dx=(u-x)/length,dz=(v-z)/length
    const count=Math.floor(length/2.7),pitch=length/count
    for(let j=0;j<count;j++){
      const bay=Math.floor(count/2)+(j%2?-(j+1)/2:j/2)
      const t=(bay+.5)*pitch
      if(t<2.65||t>length-2.65)continue
      const a=x+dx*t,b=z+dz*t
      if(blocked&&[1.2,2.4,3.6].some(d=>blocked(a-dz*d,b+dx*d,.85)))continue
      best=length
      door=[a,b]
      break
    }
  }
  return door
}
