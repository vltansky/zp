import {kichkas,line8Stops} from './tram8.ts'
import {line16} from './tram16.ts'

// Supplement to the node-only OSM export. See docs/trams.md for the
// locations, the two directional corrections and the 2015 park opening.
type Estimate=readonly [road:number,x:number,z:number,name:string]
const shared=['3','16']
const common:Estimate[]=[
  [813891110,5477.08,5702.11,'ЗАЗ'],
  [163288118,5498.90,5768.08,'ЗАЗ'],
  [813891110,5496.26,5292.52,'Автовокзал'],
  [163288118,5493.89,5292.03,'Автовокзал'],
  [813891122,5306.62,4264.14,'вул. Троїцька'],
  [813891122,5039.49,3913.55,'майдан Волі'],
  [334670110,4713.72,3516.69,'вул. 1-а Ливарна'],
  [813891113,4474.62,3216.27,'вул. Фортечна'],
  [334670110,4427.66,3161.86,'вул. Фортечна'],
  [813891113,4092.76,2737.46,'Малий ринок'],
  [334670110,4062.55,2703.36,'Малий ринок'],
  [334670110,3728.36,2285.71,'Майдан Вернадського'],
  [1006431811,2926.87,2116.75,'Парк "Перемоги"'],
  [162943132,1581.12,1095.95,'Вул. Якова Новицького'],
  [839629293,1613.30,-650.61,'вул. Діагональна'],
]

const line3:Estimate[]=[
  [1193126005,5080.05,-1689.78,'Завод Штучних шкір'],
  [82398884,3499.70,-882.11,'Доменна'],
]

function halts(points:readonly Estimate[],only:string[]){
  return points.map(([road,x,z,name])=>({id:`${only.join('+')}/${road}/${x}`,road,p:[x,z],name,only}))
}

export const additionalStops=[
  ...halts(common,shared),
  ...halts(line3,['3']),
  ...halts(line8Stops,['8']),
  ...halts(line16.filter(([way])=>kichkas.includes(way)),['8','16']),
  ...halts(line16.filter(([way])=>!kichkas.includes(way)),['16']),
]

// Keep the raw marks for other services sharing these tracks.
export const stopExceptions=new Map([7123022642,7123022644,4788872122].map(id=>[id,shared]))
export const tramStopNames=new Map([[5109093594,'вул. Патріотична']])
