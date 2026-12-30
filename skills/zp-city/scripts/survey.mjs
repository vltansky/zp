// Run from the root of the checkout being inspected. Keep stdout as JSON.
import {existsSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const [mode='places',...ids]=process.argv.slice(2)
const usage='node skills/zp-city/scripts/survey.mjs places [festival home …] | addresses [aw163559972 …]'
if(mode==='--help'){console.log(usage);process.exit(0)}
if(!['places','addresses'].includes(mode))throw Error(usage)
const addresses=mode==='addresses'
if(addresses&&!existsSync('src/surveyAddresses.ts')){
  console.error('This checkout lacks src/surveyAddresses.ts. Use places, or switch to a checkout with address lookup.')
  process.exit(2)
}
const load=file=>import(pathToFileURL(file).href)
const {packedWorld}=await load('qa/packedWorld.ts')
const {streetPlan}=await load('src/streetProfile.ts')
const world=packedWorld.world
const api=addresses?await load('src/surveyAddresses.ts'):undefined
const index=addresses?api.surveyAddresses(JSON.parse(readFileSync('data/addresses.json','utf8'))).byId:
  new Map(world.city.places.map(p=>[p.id,p]))
const selected=ids.length?[...new Set(ids)]:[...index.keys()]
if(!selected.length)throw Error('Empty survey index')
const summary={checked:0,failed:0}
const count=key=>summary[key]=(summary[key]??0)+1
const rows=[]
for(const id of selected){
  const place=index.get(id)
  if(!place)throw Error('Unknown survey id: '+id)
  const plan=streetPlan(world,place,place.street)
  const [x,y]=plan.project(plan.arrival.p)
  // Mirror the address padding in streetSurvey.ts. This is a geometry
  // check only. Browser QA covers pins, cards, taps and restored hashes.
  const dx=addresses?Math.max(0,Math.abs(x-plan.middle)-190):0
  const dy=addresses?Math.max(0,-137-y,y-155):0
  const inside=([u,v])=>Math.abs(u-plan.middle)<200+dx&&v> -147-dy&&v<165+dy
  const shells=addresses?api.addressOutlines(place,plan.buildings):[]
  const visible=shells.length?shells.some(b=>b.p.some(p=>inside(plan.project(p)))):inside([x,y])
  const end=Math.floor(plan.len+1e-7)
  const station=Math.max(0,Math.min(end,id==='festival'?76:Math.round(x)))
  const cuts=addresses?[station]:[...new Set([0,station,Math.floor(plan.middle),end])]
  const errors=[]
  if(!visible)errors.push('outside frame')
  if(plan.road.bridge||!plan.roads.some(r=>r.id===plan.road.id))errors.push('missing ground road')
  for(const cut of cuts){
    const spans=plan.section(cut)
    if(spans[0]?.from!==-40||spans.at(-1)?.to!==52||
      !spans.some(s=>s.kind===plan.road.id&&s.from<=0&&s.to>0)||
      !spans.every((s,i)=>s.to>s.from&&(!i||s.from===spans[i-1].to)))errors.push('invalid section at '+cut)
  }
  const row={id,name:place.name,url:'/zp/?survey#'+id+'/'+station,road:plan.road.id,street:plan.road.name,cuts,errors}
  if(addresses){
    row.sameStreet=plan.road.name===place.street
    count(row.sameStreet?'sameStreet':'nearby')
    row.outlines=shells.length
    count(!shells.length?'point':shells.length===1?'single':'multiple')
    if(shells.length){
      row.storeys=api.addressStoreys(shells)
      if(row.storeys.differs)count('differentStoreys')
    }
  }
  rows.push(row)
  if(errors.length)summary.failed++
  if(++summary.checked%500===0)console.error(summary.checked+'/'+selected.length)
}
console.log(JSON.stringify({mode,summary,rows},null,2))
if(summary.failed)process.exitCode=1
