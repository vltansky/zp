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
  // Економ+ on Tsytrusova. The stock shop door sits 1.109 m left of bay centre.
  [293589176,[3,.51636,5.11]],
  [300598215,[2,.253,23]],
  [112577418,[2,.58,8.6]],
  [785827982,[1,.66,8.4]],
  [164033390,[1,.55,11.1]], // Fortechna and Serhiienka, docs/places/silpo-halls.md
  [231018582,[2,.5,12.2]],
  [432338037,[0,.5,10.6]] // Parking side, closing edge. See docs/places/silpoKhortytske.md.
])

// Retail buildings not tagged shop=mall. Each has its own note in docs/places.
const retailOutlines=new Set([
  163559953, // fortuna.md
  195056679, // varus-samsona.md
  82509828,  // pavlokichkaska-eva.md
])

// Ukraina and Athena own their curtain walls and their tenant signs.
export function commercialWall(b:Building){
  if(b.tradeHall)return false
  // Chaika was a local grocery before the 2018 rebuild.
  const mall=b.shop==='mall'||retailOutlines.has(b.id)
  return b.id!==112565554&&mall&&!centres.has(b.id)&&b.id!==60908531&&b.id!==312042813
}
