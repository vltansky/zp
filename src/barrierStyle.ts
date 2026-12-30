import type {MapDetail} from './mapDetail.ts'

const solidTypes=new Set(['cement_block','concrete','stone','wall'])
const solidMaterials=new Set(['brick','concrete','reinforced_concrete','stone'])
const isSolid=(r:MapDetail)=>solidTypes.has(r.fenceType??'')||solidMaterials.has(r.material??'')
export const halfWidth=(r:MapDetail)=>r.fenceType==='hedge'?.43:r.plinth ? .18 : r.kind==='wall'||isSolid(r)?.15:.065

// Top edge above the ground, undefined for anything that is not a fence.
export function barrierHeight(r:MapDetail){
  if(r.kind==='fence'||r.kind==='wall')return barrierStyle(r).height+(r.plinth??0)
}

export function barrierStyle(record:MapDetail){
  const wall=record.kind==='wall'
  const solid=isSolid(record)
  return {
    height:record.height??(wall?1.8:1.69),
    wood:record.material==='wood'||record.fenceType==='wood'||record.fenceType==='split_rail',
    hedge:record.fenceType==='hedge',
    solid,
    mesh:record.material==='wire'||['chain','chain_link','wire','wire_mesh'].includes(record.fenceType??''),
    railing:['railing','metal_bars','diamond_railing','pipe_railing'].includes(record.fenceType??''),
  }
}

// What a car can knock over: light, ground-level mesh, wood and sheet, low
// hedges and the knee-high borders of lawns and front gardens. Deck rails,
// masonry and concrete bases hold.
const borders=new Set(['garden','arched_railing','pipe_railing'])
export function givesWay(r:MapDetail){
  if(r.kind!=='fence'||r.plinth)return false
  const {solid,height,hedge,wood,mesh}=barrierStyle(r)
  return !solid&&height<=2&&(height<=1.1&&borders.has(r.fenceType??'')||
    hedge||wood||r.fenceType==='corrugated'||mesh&&r.material!=='green')
}
