import {isFlagman,type Frontage} from './storefronts.ts'
import {chainFor,tenantTag} from './chains.ts'
import type {Building,Item} from './types.ts'

export const kinds=['general','pharmacy','bank','clothes','market','bake','cafe','studio'] as const
export type Display=typeof kinds[number]
// Preserve the indices of the eight hand-authored rooms and the exterior
// palette. The extra rooms change only what is visible behind the glass.
export const interiors=[...kinds,'office','devices','jewelry','showroom',
  'post','auto','tools','cosmetics','optics','books','toys','shoes','deli','drinks','flowers','salon'] as const
export type Interior=typeof interiors[number]
const layouts=new Map<string,Interior>([
  ['travel_agency','office'],['copyshop','office'],['pawnbroker','office'],
  ['mobile_phone','devices'],['mobile_phone_accessories','devices'],['computer','devices'],['internet_cafe','devices'],
  ['jewelry','jewelry'],['furniture','showroom']
])
function stock(layout:Interior,...types:string[]){
  for(const type of types)layouts.set(type,layout)
}
// Every trade tag of the snapshot with goods of its own. Mixed trades
// (general, variety and department stores) keep the general shelves.
stock('post','post_office','outpost')
stock('auto','car_repair','car_parts','tyres','car','car_wash','fuel')
stock('tools','hardware','doityourself','electrical','bathroom_furnishing','tiles','houseware')
stock('cosmetics','cosmetics','chemist')
stock('optics','optician')
stock('books','books','art','craft','stationery')
stock('toys','toys','baby_goods')
stock('shoes','shoes','bag')
stock('deli','butcher','seafood','cheese','frozen_food','deli','farm')
stock('drinks','alcohol','wine','beverages')
stock('flowers','florist','garden_centre')
stock('salon','hairdresser','beauty')
stock('devices','electronics','video_games')
stock('clothes','second_hand','curtain','carpet','tailor')
stock('bake','chocolate')
stock('office','hotel','lottery','photo')
const uses=new Map<string,Display>()
function group(kind:Display,types:string[]){
  for(const type of types)uses.set(type,kind)
}
group('pharmacy',['pharmacy','medical_supply'])
group('bank',['bank'])
group('clothes',['shoes','clothes','sports','boutique','outdoor','fashion'])
group('market',['supermarket','alcohol','convenience','deli','beverages','greengrocer','butcher','wine'])
group('bake',['confectionery','bakery','pastry'])
group('cafe',['cafe','restaurant','fast_food','coffee','ice_cream','pub','bar'])
group('studio',['hairdresser','beauty','cosmetics','optician','chemist','dentist','doctors'])

// Display choices for named buildings without shop tags stay local to
// the renderer. The map retains its original, less specific classification.
const displays=new Map<number,string>([
  [162939766,'supermarket'],[300567272,'furniture'],[300567274,'supermarket'],
  [683515338,'convenience'],[1350722194,'cafe'],[1441597776,'confectionery']
])
function merchandise(source:Building|Item){
  return tenantTag(source)??('id' in source?displays.get(source.id):undefined)
}

export function displayKind(source:Building|Item):Display{
  const tagged=merchandise(source)
  return uses.get(tagged??'')??'general'
}

// Swatches suggest a type of business. They do not establish historic
// brand colours or the date the business occupied a particular address.
const signs:Record<Display,number[]>={
  general:[0x683a35,0x294357,0x41423d,0x943b29],pharmacy:[0x227356,0x15725b,0x237962],
  bank:[0x256053,0x1c4051,0x48523b],clothes:[0x453838,0x242831,0x684549],
  market:[0x934331,0xa4312f,0x39623e],bake:[0x413229,0x68452e,0x523129],
  cafe:[0x54352a,0x303c3a,0x493126],studio:[0x824157,0x9c394e,0x3b414d]
}

// The 2025 view along Sobornyi 190 shows one continuous shop. Only
// consume the gap if both pins still sit together on this wall.
export function citrusPair(shops:readonly Frontage[]){
  const a=shops.find(s=>'node' in s.source&&s.source.node===4433275889&&s.name==='Citrus')
  const b=shops.find(s=>'node' in s.source&&s.source.node===4407435589&&s.name==='Цитрус')
  if(!a||!b)return
  const distance=b.center-a.center
  if(distance<5||distance>8||shops.some(s=>s!==a&&s!==b&&s.center>a.center&&s.center<b.center))return
  return {a,b,center:(a.center+b.center)/2,width:distance+(a.width+b.width)/2}
}

export function retailStyle(source:Building|Item,seed:number){
  const chain=chainFor(source)
  const kind=chain?.id==='eva'?'studio':chain?.id==='econom'?'market':displayKind(source),swatches=signs[kind]
  const bright=kind==='pharmacy'||kind==='studio'||kind==='bank'
  const tag=merchandise(source)
  const citrus='node' in source&&source.node===4407435589&&source.name==='Цитрус'
  const interior=citrus?'devices':chain?.id==='eva'?'cosmetics':layouts.get(tag??'')??kind
  return {chain,kind,index:interiors.indexOf(interior),tone:chain?.tone??('fascia' in source?source.fascia?.tone:undefined)??swatches[seed%swatches.length],
    metal:chain?.metal??(bright?0xd8d9ce:seed%3?0x414241:0xd5cebd),
    base:bright?0x867e70:0x55504b}
}

// Where grade rises into a low projecting balcony, put the lettering on
// the front of the entrance canopy, clear of the concrete slab above.
export function fascia(clearance:number){
  return clearance<3.04?{base:2.23,height:.48,projection:1.31}:{base:2.39,height:.57,projection:.49}
}

// The building floors use the mean terrain elevation. Uphill shops sit
// higher, so each overlapping bay needs the actual top of the canopy.
export function frontageTop(bands:readonly {center:number;width:number;grade:number;source?:Frontage['source']}[],x:number,width:number,second:number){
  let top=-Infinity
  for(const band of bands){
    if(Math.abs(x-band.center)>(band.width+width)/2+.08)continue
    const {base,height}=fascia(second+.1-band.grade)
    const cap=band.source&&isFlagman(band.source)?4.49:base+height
    top=Math.max(top,band.grade+cap+.057)
  }
  return top
}

// A short gap between adjacent shop aprons is usually a pier, not a lawn.
// Sorting a copy keeps the source order (and the seeded finish of each shop).
export function pavedRuns(shops:readonly {center:number;width:number}[]){
  const runs:[number,number][]=[]
  let start=0,end=-Infinity,count=0
  for(const {center,width} of [...shops].sort((a,b)=>a.center-b.center)){
    const left=center-width*.5-.225
    if(left-end>3.15){
      if(count>1)runs.push([start,end])
      start=left;count=0
    }
    end=center+width*.5+.225
    count++
  }
  if(count>1)runs.push([start,end])
  return runs
}
