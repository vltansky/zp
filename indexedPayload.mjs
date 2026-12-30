import {gunzipSync,gzipSync} from 'node:zlib'
import {World} from './src/geography.ts'
import {avenueLayout} from './src/avenueLayout.ts'
import {institutions} from './src/institutionPlan.ts'
import {cityObject} from './cityPayload.mjs'

// Keep shared wire ends and pole ties shared after JSON decoding.
function packWires(wired){
  const pairs=[],joints=[],edges=[],ids=new Map()
  function ordinal(value,list){
    if(!ids.has(value)){
      ids.set(value,list.length)
      list.push(value)
    }
    return ids.get(value)
  }
  wired.forEach((e,i)=>{
    if(e.wires)edges.push([i,e.wires.map(span=>({
      ...span,a:ordinal(span.a,pairs),b:ordinal(span.b,pairs),
      poles:span.poles.map(p=>p.tie?{...p,tie:{...p.tie,mid:ordinal(p.tie.mid,joints)}}:p)
    }))])
  })
  return {pairs,joints,edges}
}

// Store the four extremal vertex indices, avoiding another copy of the
// coordinates and preserving full precision for collision tests.
function corners({p}){
  let l=0,t=0,r=0,b=0
  for(let i=1;i<p.length;i++){
    if(p[i][0]<p[l][0])l=i
    if(p[i][1]<p[t][1])t=i
    if(p[i][0]>p[r][0])r=i
    if(p[i][1]>p[b][1])b=i
  }
  return [l,t,r,b]
}

// Compute once per production snapshot instead of once per JS realm.
// Work on a separate parse so no plan mutation leaks into the raw survey.
export function indexedPayload(payload,capture){
  let raw,input
  if(payload===undefined){
    raw=JSON.stringify(cityObject())
    input=JSON.parse(raw)
  }else{
    raw=gunzipSync(Buffer.from(payload,'base64')).toString()
    input=JSON.parse(raw)
    if(input.surveyIndex){
      delete input.surveyIndex
      raw=JSON.stringify(input)
    }
  }
  const {world,wired,rail,tracks,parked,gardens,counters,bulbs}=World.precompute(input)
  const {city,campus}=world
  const hosts=[]
  city.buildings.forEach((building,i)=>{
    const institution=institutions.get(building)
    if(!institution)return
    const {campus:site,...info}=institution
    hosts.push([i,site?city.campuses.indexOf(site):-1,info])
  })
  const cells=[...world.cells.values()]
  const buildings=new Map(city.buildings.map((b,i)=>[b,i]))
  const roads=new Map(city.roads.map((r,i)=>[r,i]))
  const byRoad=records=>Array.from(records,([r,profile])=>[roads.get(r),profile])
  const entrances=new Set(world.approaches.map(a=>a.buildingId))
  const geometry={
    cells:cells.map(c=>[c.i,c.j]),
    corners:city.buildings.flatMap(corners),
    entrances:city.buildings.flatMap((b,i)=>entrances.has(b.id)?[i]:[]),
    doors:Array.from(world.walkPlans,([b,doors])=>[buildings.get(b),world.doors.has(b),doors]),
    parked,gardens,counters,bulbs,
    avenue:[...avenueLayout(world)],
    bridges:byRoad(world.bridges),decks:byRoad(world.deckProfiles),rail:byRoad(rail),
    wires:packWires(wired),
    trams:cells.filter(c=>c.tramTies).map(c=>[c.i,c.j,c.tramTies])
  }
  const surveyIndex=JSON.stringify({tracks,hosts,campus,geometry})
  capture?.(world)
  return gzipSync(raw.slice(0,-1)+',"surveyIndex":'+surveyIndex+'}',{level:9}).toString('base64')
}
