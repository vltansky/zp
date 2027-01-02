// Review aid only. The generator and city fact store never consume these estimates.
import {readFileSync} from 'node:fs'
import {candidate,shape} from '../src/floorGuess.ts'

const flats=type=>type==='apartments'||type==='residential'
function profile(b){
  const {x,z,area,long}=shape(b.p)
  return {id:b.id,levels:b.levels,x,z,area,long,depth:area/long,
    square:Math.floor(x/250)+','+Math.floor(z/250)}
}

// Only raw map labels can vote. Multiple outlines sharing a way are ambiguous.
// Load the city once, lazily, only for eligible cards in this CLI invocation.
export function floorIndex(buildings){
  const byWay=new Map(),examples=[]
  for(const b of buildings)byWay.set(b.id,byWay.has(b.id)?null:b)
  for(const b of byWay.values()){
    if(!b||!flats(b.type)||!Number.isInteger(b.levels)||b.levels<=0)continue
    const p=profile(b)
    if(p.area>0&&p.long>0)examples.push(p)
  }
  return {byWay,examples}
}

let rawIndex
export function floorReview(card,index){
  if(!flats(card.type)||!['default','neighbours'].includes(card.floorsFrom)||
    card.missing||card.ambiguous||card.observations.some(o=>o.fact==='levels'&&o.value!=null))return
  index??=rawIndex??=floorIndex(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')).buildings)
  const b=index.byWay.get(card.way)
  if(!b||!flats(b.type)||!candidate(b))return
  const t=profile(b)
  if(!t.area||!t.long)return

  // Same ratios, held-out square and distance penalty as tools/place-trials/family.mjs.
  const matches=[]
  for(const n of index.examples){
    if(n.id===t.id||n.square===t.square)continue
    const a=Math.abs(Math.log(t.area/n.area)),l=Math.abs(Math.log(t.long/n.long)),d=Math.abs(Math.log(t.depth/n.depth))
    if(Math.max(a,l,d)>Math.log(1.15))continue
    matches.push({id:n.id,levels:n.levels,score:l+d+a+Math.hypot(t.x-n.x,t.z-n.z)/15000})
  }
  const nearest=matches.sort((a,b)=>a.score-b.score||a.id-b.id).slice(0,3)
  if(nearest.length!==3||!nearest.every(n=>n.levels===nearest[0].levels))return
  return {suggestedLevels:nearest[0].levels,examples:nearest.map(n=>n.id),
    uncertainty:'Unverified footprint match. Check an independent source before any change.'}
}
