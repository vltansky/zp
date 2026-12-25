// Fills the gaps in the rows beside the streets of src/streetSpecies.ts with
// crowns from street_trees.py. Species come from the street at run time.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {besideAvenue} from '../src/avenueTrees.ts'
import {blockBands} from '../src/blockSidewalk.ts'
import {paved} from '../src/groundGrid.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import {streetLimits} from '../src/streetPlan.ts'
import {roadsideAds} from '../src/roadsideAds.ts'
import {roadsideSpecies} from '../src/streetSpecies.ts'
import {grown,halfMetre,spread,trunkGround,trunkSteps} from './trunkGround.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city),free=trunkGround(world)
const raw:[number,number,number][]=JSON.parse(readFileSync(0,'utf8'))
// Everything already standing. Dump it with streetCrowns.json emptied to [].
const bins=new Map<string,number[][]>()
const reserve=(p:number[])=>{
  const k=Math.floor(p[0]/8)+','+Math.floor(p[1]/8)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k)!.push(p)
}
for(const p of JSON.parse(readFileSync(process.argv[2],'utf8')) as number[][])reserve(p)
// Street views show 4 to 7 m between trunks of one row.
const apart=5.5,tree=9
function open(p:Point){
  const i=Math.floor(p[0]/8),j=Math.floor(p[1]/8)
  for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)
    if(bins.get(u+','+v)?.some(b=>Math.hypot(b[0]-p[0],b[1]-p[1])<(b[2]===tree?apart:1.6)))return false
  const c=world.near(...p)
  if(besideAvenue(c.edges,...p)||!free(p)||world.wall(...p,1)||roadsideAds.some(o=>distance(p,o.p)<6))return false
  // Unlike the avenue's wide pavements, these side paths are kept clear, and
  // a walker keeping to a painted pavement must pass every trunk.
  if(c.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+.7))return false
  if(c.roads.some(r=>blockBands(r).some(b=>distance(p,nearest(...p,b.a,b.b))<1.1)))return false
  if(polyakWalk.some((q,i)=>i&&distance(p,nearest(...p,polyakWalk[i-1],q))<1.1))return false
  if(paved(...p)||onPaving(pavement(world,c).walks,...p))return false
  const {onWalk,onPlatform}=streetLimits(c,world)
  if(onWalk(...p)||onPlatform(...p))return false
  // Only the verge a street view shows, not a yard or a wood behind it.
  return roadsideSpecies(c.edges,...p,9,0)!==undefined
}
const kept:number[][]=[]
for(const [x,z,low] of raw.sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1])){
  const at=trunkSteps.map(([u,v])=>halfMetre(x+u,z+v)).find(open)
  if(!at)continue
  const h=Math.min(31,grown(low)),seed=Math.round(at[0]*917+at[1]*311)
  const species=roadsideSpecies(world.near(...at).edges,...at,h,seed)!
  reserve([...at,tree])
  kept.push([...at,h,spread(species,h),4])
}
kept.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
console.error('raw',raw.length,'added',kept.length)
process.stdout.write('['+kept.map(row=>JSON.stringify(row)).join(',\n')+']\n')
