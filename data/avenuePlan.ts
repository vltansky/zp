// Gives each crown from avenue_trees.py a species and a free trunk footprint.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {besideAvenue,onAvenue,type AvenueTree} from '../src/avenueTrees.ts'
import {grown,halfMetre,spread,trunkGround,trunkSteps} from './trunkGround.ts'
import {Species} from '../src/treeSurvey.ts'
import type {City,Point} from '../src/types.ts'

const {linden,lindenAlt,chestnut,fir,acacia,elm,maple,poplar}=Species
type Mix=[species:number,percent:number][]
type Stretch=[to:number,mix:Mix,tall?:[species:number,from:number]]
const lime:Mix=[[linden,60],[lindenAlt,40]]
const lime80:Mix=[[linden,45],[lindenAlt,35],[chestnut,20]]
const half:Mix=[[linden,30],[lindenAlt,20],[chestnut,50]]
const horse:Mix=[[chestnut,90],[linden,10]]
const mixed:Mix=[[elm,45],[chestnut,20],[linden,25],[acacia,10]]
const wild:Mix=[[acacia,45],[elm,35],[maple,20]]
// Read in the street views of August 2016, block by block. Each entry ends
// at that X on the avenue. The order of trees inside a block is not known,
// nor is anything past 4492: the last mix simply continues.
const northEast:Stretch[]=[
  [-970,horse],[-600,lime],[-560,[[acacia,50],[elm,50]]],[-330,mixed],[-190,[[linden,50],[lindenAlt,30],[acacia,20]]],
  [200,mixed],[540,half],[760,lime],[950,[[linden,50],[lindenAlt,20],[acacia,20],[chestnut,10]]],[1207,lime],
  [2060,lime80],[2700,lime,[poplar,14]],[3300,wild,[poplar,17]],[3450,[[elm,60],[linden,40]],[poplar,15]],
  [3700,[[fir,85],[linden,15]],[poplar,19]],[3960,lime],[4250,[[linden,55],[lindenAlt,35],[fir,10]]],[4440,half],[Infinity,lime80]
]
const southWest:Stretch[]=[
  [-1000,[[fir,100]]],[-600,lime],[-190,[[linden,60],[elm,40]]],[150,mixed],[760,horse],[2350,lime],
  [2500,half,[poplar,16]],[3300,wild,[poplar,17]],[3500,[[fir,50],[linden,50]],[poplar,13]],
  [3900,lime,[poplar,16]],[4250,lime80],[Infinity,half]
]
function speciesAt([x,z]:Point,h:number,east:boolean){
  const [,mix,tall]=(east?northEast:southWest).find(([to])=>x<to)!
  if(tall&&h>=tall[1])return tall[0]
  let pick=(Math.round(x*917+z*311)>>>0)%100
  for(const [species,share] of mix){
    if(pick<share)return species
    pick-=share
  }
  return mix[0][0]
}

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
const free=trunkGround(world)
const clear=(p:Point)=>besideAvenue(world.near(...p).edges,...p)&&free(p)

const raw:[number,number,number][]=JSON.parse(readFileSync(0,'utf8'))
// Trunks in the 2016 street views that the 2018 raster does not show, from
// the bearing of the trunk crossed with the line of its row. Heights are estimates.
const seen:[number,number,number][]=[
  [-1059.4,-1422.5,7],[-1105.2,-1409.9,8],[-1092.6,-1399.3,8],[-929.8,-1316.4,6],[-339.6,-840.1,6],[-238.4,-757.2,6],
  [-221.8,-743.1,6],[-205.8,-729.5,6],[530.1,-130.6,7],[714.6,20.9,5],[1620.4,794.3,7],[3891,2312.6,4],
  [3921.2,2408.4,9],[3929.8,2418.9,9]
]
const kept:AvenueTree[]=[]
let dropped=0
// Tall crowns choose first.
for(let [x,z,h] of [...seen,...raw].sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1])){
  const at=trunkSteps.map(([u,v])=>halfMetre(x+u,z+v))
    .find(p=>clear(p)&&kept.every(t=>distance(p,[t[0],t[1]])>=3.6))
  if(!at){dropped++;continue}
  const {edge}=world.street(...at,false,true)
  const road=edge&&onAvenue(edge.r)?edge:world.near(...at).edges.filter(e=>onAvenue(e.r))
    .sort((a,b)=>distance(at,nearest(...at,a.a,a.b))-distance(at,nearest(...at,b.a,b.b)))[0]
  const [a,b]=nearest(...at,road.a,road.b)
  const north=(at[0]-a)-(at[1]-b)>0
  const species=speciesAt(at,h,north)
  // Narrow spruces nearly vanish from the raster. Two by the station came
  // out at 12 and 17 m in the street views.
  h=species===fir?Math.max(h,x<0?12:10):grown(h)
  kept.push([...at,Math.min(31,h),spread(species,h),species])
}
kept.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
console.error('raw',raw.length,'seen',seen.length,'kept',kept.length,'no room',dropped)
process.stdout.write('['+kept.map(row=>JSON.stringify(row)).join(',\n')+']\n')
