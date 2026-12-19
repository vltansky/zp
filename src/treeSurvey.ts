import type {Point} from './types.ts'

type Stem=[x:number,z:number,height:number,diameter:number]
export type TreeRow={id:number;form:string;p:Point[];stems:Stem[]}
export type LowCover=[x:number,z:number,decimetres:number,density:number]
export type GardenPatch=[x:number,z:number,kind:-2|-1|1|2]
export interface Survey {
  recovered?:Point[]
  woodland?:[number,number,string][]
  gardens?:GardenPatch[]
  low?:LowCover[]
  rows?:TreeRow[]
  pages:[i:number,j:number,encoded:string][]
  nodes:[x:number,z:number,form:string,id:number,height:number|null][]
}

// Crown cards, in the order of foliage.leaves and canopyCards. Beech stays
// for authored scenes only: it is not a street tree of steppe Zaporizhzhia.
export const Species={oak:0,linden:1,lindenAlt:2,beech:3,fir:4,chestnut:5,acacia:6,maple:7,elm:8,poplar:9,birch:10,mulberry:11} as const
export type Setting='street'|'yard'|'wood'
const {oak,linden,lindenAlt,fir,chestnut,acacia,maple,elm,poplar,birch,mulberry}=Species
// Mix by setting, in percent. Not an inventory: the city has no open count
// by species. The species and the settings they favour follow the sources
// in docs/crown-rendering.md (city greening programme 2019, horse chestnut
// plantings across the city, the poplar replacement programme, Robinia,
// elm and maple dominating self-sown yards, shelterbelts and gullies).
const mixes:Record<Setting,[number,number][]>={
  street:[[chestnut,26],[linden,14],[lindenAlt,12],[maple,17],[acacia,13],[elm,10],[birch,4],[mulberry,4]],
  yard:[[acacia,22],[maple,18],[elm,16],[mulberry,12],[chestnut,9],[birch,8],[linden,6],[lindenAlt,4],[oak,5]],
  wood:[[acacia,30],[elm,18],[mulberry,14],[maple,12],[oak,12],[birch,6],[linden,4],[lindenAlt,4]]
}
const genera:Record<string,number>={Picea:fir,needleleaved:fir,Pinus:fir,Quercus:oak,Aesculus:chestnut,
  Robinia:acacia,Acer:maple,Ulmus:elm,Populus:poplar,Tilia:linden,Betula:birch,Morus:mulberry,
  // The mapped catalpa uses the broad rounded linden as a visual proxy.
  Catalpa:lindenAlt}
// A mapped genus wins; street.ts picks the setting from roadways, woods and
// parks, or else courtyards. Otherwise a tall crown much narrower than its height
// in the canopy survey is a pyramidal poplar; the rest draws from the mix.
export function treeForm(form:string,seed:number,setting:Setting='yard',height=0,diameter=0){
  if(form in genera)return genera[form]
  if(height>=12&&diameter>0&&diameter<height*.38)return poplar
  let pick=(seed>>>0)%100
  for(const [species,share] of mixes[setting]){
    if(pick<share)return species
    pick-=share
  }
  return linden
}

export function* decodeCrowns(i:number,j:number,encoded:string):Generator<[number,number,number,number]>{
  const bytes=atob(encoded)
  if(bytes.length%3)throw Error('Incomplete canopy page')
  // Byte coordinates encode half-metre bins within a 128 m streaming cell.
  // Decode at the bin centre so negative city coordinates stay in their cell.
  for(let k=0;k<bytes.length;k+=3){
    const dimensions=bytes.charCodeAt(k+2)
    yield [i*128+bytes.charCodeAt(k)*.5+.25,j*128+bytes.charCodeAt(k+1)*.5+.25,
      dimensions&31,3+(dimensions>>>5)]
  }
}

// Pruned street crowns leave room for passing pedestrians. Keep the full
// measured height. Neither a short shrub nor a distant wood gets a bare stem.
export function streetCrown(h:number,d:number,form:number,row:boolean,recovered=false){
  if(form===4)return {clearance:0,width:Math.min(d,h*.68)}
  // Near hard surfaces adjacent peaks can merge into one broad blob.
  // Retain its measured height, lifting only the estimated lower branches.
  if(recovered&&!row)return {clearance:Math.min(3,h*.235),width:Math.min(d,h*.61)}
  const clearance=Math.min(row?1.75:1.4,h*(form===1||form===Species.poplar?.083:.192))
  return {clearance,width:Math.min(d,h*(row?.72:.83))}
}

// Keep both main axes fixed through every LOD. Only a shorter, oblique
// spray disappears at the foreground boundary. Order matches canopyCards.
const crossed=[0,Math.PI/2] as const
const detailed=[.69,.88,.79,.63,.78,.74,.61,.83,.67,.52,.71,.58].map(angle=>[...crossed,angle] as const)
export function crownPlanes(species:number,near:boolean){
  return near?detailed[species]:crossed
}
