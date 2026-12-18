import {forecourt} from '../src/culturePlan.ts'
import {frontCourt} from '../src/civicPlan.ts'
import {restaurantCourt} from '../src/restaurantCourt.ts'
import {inArea,distance,nearest,key,size} from '../src/geography.ts'
import type {Area,Point} from '../src/types.ts'

type Gap={start:Point;end:Point;back:Point;toward:Point;middle:Point;length:number;entrance:boolean}

// Four-metre intervals straddle bends without restarting at every vertex.
// Only count complete intervals. Short remainders cannot extend a gap.
export function walkGaps(path:Point[],empty:(p:Point)=>boolean){
  const gaps:Gap[]=[]
  let samples:Point[]=[],offset=2
  function flush(){
    if(samples.length>=6){
      const mid=Math.floor((samples.length-1)/2)
      const a=samples[mid],b=samples[samples.length-1-mid]
      // A protected apron can cross just one end. Keep the complete gap
      // for inspection without recommending furniture across the doors.
      const entrance=samples.some(([x,z])=>forecourt(x,z)||frontCourt(x,z)||restaurantCourt(x,z))
      // Reflecting the first pose about the midpoint cuts across buildings on bends.
      // A midpoint sightline can cross a wall on a dogleg. Back up to
      // the last straight 16 m in the second half, or look 8 m down a short bend.
      const last=samples.length-1
      let back=samples[last],toward=samples[last-2]
      for(let k=last;k>=Math.max(4,mid+1);k--){
        if(distance(samples[k],samples[k-4])<15.96)continue
        back=samples[k]
        toward=samples[k-4]
        break
      }
      gaps.push({entrance,start:samples[0],end:samples[last],back,toward,middle:[(a[0]+b[0])/2,(a[1]+b[1])/2],length:samples.length*4})
    }
    samples=[]
  }
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const length=Math.hypot(dx,dz)
    if(!length)continue
    while(offset<=length){
      const p:Point=[x+dx*offset/length,z+dz*offset/length]
      if(empty(p))samples.push(p)
      else flush()
      offset+=4
    }
    offset-=length
  }
  if(offset>2)samples.pop()
  flush()
  return gaps
}

// Preserve every candidate. A wide mapped apron can contain a tagged
// sidewalk, so use its surrounding surface before the centreline tag.
export function gapContext([x,z]:Point,footway:string|undefined,areas:Area[]){
  if(areas.some(a=>a.type==='pedestrian'&&!a.use&&
    [[0,0],[4,0],[-4,0],[0,4],[0,-4]].every(([u,v])=>inArea(x+u,z+v,a))))return 'apron'
  return footway==='sidewalk'?'sidewalk':'walk'
}

type Section={road:number;anchor:string;middle:Point;length:number}

const separation=45
type Edit={x:number;z:number}

// A neighbouring visit can suppress the same camera as the original visit.
// Invalidate both on the first sweep only. The half-length covers the ends
// of a long section, including a bend outside the midpoint's viewing radius.
export function surveyHistory(rows:Section[],history:Point[],changes:{added:Edit[];removed:Edit[]}){
  const edits=[...changes.added,...changes.removed]
  if(edits.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))throw Error('Expected finite map coordinates for every edit')
  const changed=rows.filter(({middle:[x,z],length})=>
    edits.some(p=>Math.hypot(x-p.x,z-p.z)<=separation+length/2))
  return history.filter(([x,z])=>!changed.some(({middle:[u,v]})=>Math.hypot(x-u,z-v)<separation))
}

// A shifted start on the same pavement is not another visit. Keep the
// 45 m separation across sweeps, even when the list is re-ranked.
export function nextGaps<T extends Section>(candidates:T[],history:Point[]){
  const selected:T[]=[]
  for(const row of candidates.toSorted((a,b)=>b.length-a.length||a.road-b.road)){
    const near=([x,z]:Point)=>Math.hypot(x-row.middle[0],z-row.middle[1])<separation
    if(history.some(near))continue
    if(selected.some(s=>s.anchor===row.anchor||s.road===row.road||near(s.middle)))continue
    selected.push(row)
  }
  return selected
}

type Fixture=[string,Point]

// Match occupied positions by kind at millimetre precision. Generator
// iteration order and floating point noise must not reopen a whole city.
export function fixtureChanges(previous:Fixture[],current:Fixture[]){
  const byPosition=(items:Fixture[])=>new Map(items.map(([kind,[x,z]])=>
    [JSON.stringify([kind,Math.round(x*1000),Math.round(z*1000)]),{kind,x,z}]))
  const a=byPosition(previous),b=byPosition(current)
  const difference=(from:typeof a,to:typeof a)=>[...from].filter(([key])=>!to.has(key)).map(([,item])=>item)
  return {added:difference(b,a),removed:difference(a,b)}
}

// Keep each point within 60 m along the way of a search origin. This
// leaves room in the 100 m survey radius for paths beside a boulevard.
export function routeSamples(path:Point[]){
  if(!path.length)return []
  const result:Point[]=[path[0]]
  let next=120
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const length=Math.hypot(dx,dz)
    while(next<length){
      result.push([x+dx*next/length,z+dz*next/length])
      next+=120
    }
    next-=length
  }
  if(next<120)result.push(path[path.length-1])
  return result
}

type NamedEdge={a:Point;b:Point;r:{name?:string}}

// Only label close carriageways. A distant boulevard is a search origin,
// not evidence that a path in the neighbouring courtyard belongs to it.
export function nearbyStreet(p:Point,edges:NamedEdge[]){
  let best=24,name=''
  for(const {a,b,r} of edges){
    if(!r.name)continue
    const d=distance(p,nearest(...p,a,b))
    if(d<best||d===best&&(!name||r.name<name)){best=d;name=r.name}
  }
  return name?{name,metres:Math.round(best)}:undefined
}

type SurveyCamera={id:string;x:number;z:number;label?:string}

// A furnished boulevard can have no empty section. Include its cameras
// after the route so existing section ids and page order stay stable.
export function canopyStops(gaps:{road:number;middle:Point;name:string}[],views:SurveyCamera[]){
  const stops=gaps.map(({road,middle:[x,z],name},i)=>({id:'road-'+road+'-'+i,x,z,name}))
  const seen=new Set(stops.map(s=>s.id))
  for(const {id,x,z,label} of views){
    if(seen.has(id))throw Error('Duplicate canopy camera '+id)
    seen.add(id)
    stops.push({id,x,z,name:label??id})
  }
  return stops
}

// When nothing needs a new frame, keep only the already validated
// positions left after invalidating edits. Never count suppressed views.
export function finishSweep(round:string,history:Point[],links:string[]){
  const lines=links.length?links:['Новых ракурсов нет.']
  const report=['# Осмотр дорожек','',...lines,'',
    '[Все участки]('+round+'/sections.md) · В истории обхода — '+history.length,''].join('\n')
  return {visited:history,report}
}

// Check the complete 19 m neighbourhood before treating missing trunks as
// evidence. A page absent from the render is an incomplete survey.
export function bareWalks<T extends {middle:Point;context:string;entrance:boolean}>(rows:T[],audit:{keys:number[];trunks:Point[]}){
  const pages=new Set(audit.keys)
  return rows.filter(({middle:[x,z],context,entrance})=>{
    if(entrance||context==='apron')return false
    for(const u of [x-19,x+19])for(const v of [z-19,z+19]){
      if(!pages.has(key(Math.floor(u/size),Math.floor(v/size))))throw Error('Missing canopy coverage at '+x+','+z)
    }
    return !audit.trunks.some(([a,b])=>(x-a)**2+(z-b)**2<=19**2)
  })
}

type Evidence={id:string;x:number;z:number;rendered:number;unmatched:number[][]}

export function circuitStops(rows:Pick<Section,'road'|'middle'>[],queue:Evidence[],history:string[],limit:number){
  const seen=new Set(history),roads=new Set<number>()
  const batch=[]
  // A way can have several bare stretches. Reject a queue from a different
  // route export before it can mark the wrong stretch as inspected.
  for(const {id,x,z,rendered,unmatched} of queue.toSorted((a,b)=>a.rendered-b.rendered||b.unmatched.length-a.unmatched.length)){
    const match=/^road-(\d+)-(\d+)$/.exec(id)
    if(!match)continue
    const road=Number(match[1]),index=Number(match[2]),row=rows[index]
    if(!row||row.road!==road||row.middle[0]!==x||row.middle[1]!==z)throw Error('Stale survey '+id)
    const signature=JSON.stringify([road,x,z,rendered,unmatched])
    if(!unmatched.length||roads.has(road)||seen.has(signature)||batch.length>=limit)continue
    roads.add(road)
    batch.push({index,signature,rendered,unmatched:unmatched.length})
  }
  return batch
}
