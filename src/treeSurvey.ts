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

export function treeForm(form:string,seed:number){
  // Unknown genera get a stable broadleaf silhouette, not an inventory label.
  if(form==='needleleaved'||form==='Picea')return 4
  if(form==='Quercus')return 0
  return (seed>>>0)%4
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
  const clearance=Math.min(row?1.75:1.4,h*(form===1?.083:.192))
  return {clearance,width:Math.min(d,h*(row?.72:.83))}
}
