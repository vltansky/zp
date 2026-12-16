import {chainFor} from './chains.ts'
import type {Building,Item} from './types.ts'

export const kinds=['general','pharmacy','bank','clothes','market','bake','cafe','studio'] as const
export type Display=typeof kinds[number]
const uses=new Map<string,Display>()
function group(kind:Display,types:string[]){
  for(const type of types)uses.set(type,kind)
}
group('pharmacy',['pharmacy','medical_supply'])
group('bank',['bank'])
group('clothes',['shoes','clothes','sports','boutique','outdoor','fashion'])
group('market',['supermarket','alcohol','convenience','deli','beverages','greengrocer','butcher','wine'])
group('bake',['confectionery','bakery','pastry'])
group('cafe',['cafe','restaurant','fast_food','coffee','ice_cream'])
group('studio',['hairdresser','beauty','cosmetics','optician','chemist'])

export function displayKind(source:Building|Item):Display{
  const tagged='id' in source?source.shop:source.retail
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

export function retailStyle(source:Building|Item,seed:number){
  const chain=chainFor(source)
  const kind=chain?.id==='eva'?'studio':displayKind(source),swatches=signs[kind]
  const bright=kind==='pharmacy'||kind==='studio'||kind==='bank'
  return {chain,kind,index:kinds.indexOf(kind),tone:chain?.tone??swatches[seed%swatches.length],
    metal:chain?.metal??(bright?0xd8d9ce:seed%3?0x414241:0xd5cebd),
    base:bright?0x867e70:0x55504b}
}

// Where grade rises into a low projecting balcony, put the lettering on
// the front of the entrance canopy, clear of the concrete slab above.
export function fascia(clearance:number){
  return clearance<3.04?{base:2.23,height:.48,projection:1.31}:{base:2.39,height:.57,projection:.49}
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
