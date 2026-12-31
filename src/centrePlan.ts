import type {Building} from './types.ts'

// Start vertex on the outward-facing ring, approximate frontage fraction
// and parapet height in metres. See docs/retail-footprints.md for evidence.
export const centres=new Map<number,readonly [start:number,fraction:number,height:number]>([
  [768655275,[13,.5,14.7]],
  [235295090,[2,.54,13.1]],
  [162939766,[3,.59,11.8]],
  [199519495,[1,.30,10.7]],
  [199519505,[8,.49,11.3]],
  [311086456,[1,.5,5.3]], // Avanhard faces the planted square, docs/places/avanhard.md
  [300598215,[2,.253,23]],
  [112577418,[2,.58,8.6]],
  [785827982,[1,.66,8.4]],
  [432338037,[0,.5,10.6]] // Parking side, closing edge. See docs/places/silpoKhortytske.md.
])

// Shopping centres tagged by their anchor tenant. See docs/places/fortuna.md and varus-samsona.md.
const anchorCentres=new Set([163559953,195056679])

// Ukraina and Athena own their curtain walls and their tenant signs.
export function commercialWall(b:Building){
  // Chaika was a local grocery before the 2018 rebuild.
  const mall=b.shop==='mall'||(b.shop==='department_store'||b.shop==='supermarket')&&anchorCentres.has(b.id)
  return b.id!==112565554&&mall&&!centres.has(b.id)&&b.id!==60908531&&b.id!==312042813
}
