import {sobornyiTrades} from './sobornyiKiosks.ts'
import {patriotychnaKiosk} from './centre/notesPlan.ts'
import type {MapDetail} from './mapDetail.ts'

// Street kiosk types seen around the centre in 2015-2016. The registry gives
// only a point, an area and a kind, so the trade is inferred from the area,
// the setting and a stable hash of the record. See docs/kiosks.md.
export type KioskType='press'|'tobacco'|'grocery'|'pavilion'|'shawarma'|'flowers'|'coffee'|'legacy'
export const coffeePin=14189004472
export const coffeeBooth='osm/n'+coffeePin
export const universityShawarma='osm/n442092766'
// Booths under a dated pre-2017 OSM fast-food pin sold shawarma: the named
// University Square pin, and three anonymous 2010 pins over the registry row
// at the 6-та міська лікарня stop (622289887, 622289888, 622289896).
// Values are the source nodes; qa/kiosks.spec.ts keeps the list complete.
export const shawarmaKiosks=new Map([[universityShawarma,442092766],['ts/1301',622289887],['ts/1346',622289888],['ts/1259',622289896]])
// The fourth counter already sold shawarma in the scene by seeded
// assignment. It has no dated fast-food pin and keeps a generic map label.
export const inferredGrill='ts/1324'
// Two stalls before the eastbound shelter. The only newsstand is ts/1284.
export const hospitalDrinks=new Set(['osm/n1296268817','osm/n1296268886'])
export type KioskSetting={stop:boolean,row:number}

export function kioskHash(id:string){
  let h=2166136261
  for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619)
  return (h>>>0)/4294967296
}

function pick(h:number,weights:[KioskType,number][]){
  const total=weights.reduce((s,[,w])=>s+w,0)
  let t=h*total
  for(const [type,w] of weights)if((t-=w)<0)return type
  return weights.at(-1)![0]
}

export function kioskType(r:MapDetail,{stop,row}:KioskSetting):KioskType{
  const surveyed=sobornyiTrades.get(r.id)
  if(surveyed)return surveyed
  if(r.id===patriotychnaKiosk||hospitalDrinks.has(r.id))return 'grocery'
  if(r.id===coffeeBooth)return 'coffee'
  if(r.id===inferredGrill||shawarmaKiosks.has(r.id))return 'shawarma'
  if(r.pavilion)return 'pavilion'
  if(r.id==='osm/n1515188502')return 'press'
  const area=r.area??8,h=kioskHash(r.id)
  // Park and beach counters sold coffee, ice cream and bottled drinks.
  if(r.id.startsWith('terrace/'))return h<.55?'coffee':'tobacco'
  // Rows of three or more booths are market or station rows of shops.
  if(row>=2)return area>=16?pick(h,[['pavilion',6],['grocery',2],['shawarma',1]]):
    area<6.5?pick(h,[['tobacco',3],['flowers',1]]):pick(h,[['grocery',4],['tobacco',3],['flowers',1],['shawarma',1]])
  // Lottery and top-up sales were stickers on press and tobacco booths, not a kiosk type.
  if(area<6.5)return pick(h,stop?[['press',4],['coffee',3],['tobacco',2]]:[['coffee',3],['tobacco',3],['legacy',2]])
  if(area<11)return pick(h,stop?[['press',4],['tobacco',5],['shawarma',1],['legacy',1]]:
    [['tobacco',5],['press',2],['flowers',2],['grocery',2],['legacy',2]])
  if(area<17)return pick(h,stop?[['tobacco',3],['grocery',3],['shawarma',2],['press',1],['flowers',1]]:
    [['grocery',5],['tobacco',2],['shawarma',2],['flowers',2]])
  return pick(h,stop?[['pavilion',4],['shawarma',2],['grocery',2]]:[['pavilion',6],['grocery',2],['shawarma',1]])
}
