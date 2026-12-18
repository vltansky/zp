import {size} from '../src/grid.ts'
import type {PeriodPhoto} from './fieldPack.ts'
import {districtOf} from '../src/neighbourhood.ts'
import {createHash} from 'node:crypto'
import {avenueTower} from '../src/aprilPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {HOME,delegated,quarterColors} from '../src/profiles.ts'
import type {Building,Point} from '../src/types.ts'
import cameras from './cameras.json' with {type:'json'}
import photos from './facadePhotos.json' with {type:'json'}

type Evidence={kind:'mapped'|'observed'|'remembered'|'inferred'|'reference',claim:string,source:string,view?:string,date?:string,rights?:string,credit?:string}
const home:Evidence[]=[
  {kind:'observed',claim:'Arch, vine and balcony facing the school lane',view:'home',source:'docs/courtyard.md',date:'published July 2015',rights:'reference only'},
  {kind:'observed',claim:'Chalk marks and broken plinth. Recording date unknown',source:'docs/yard-update.md',view:'view2019',date:'aired 2019-02-28',rights:'reference only'},
  {kind:'remembered',claim:'Second entrance number',source:'docs/yard-update.md',view:'second'},
  {kind:'inferred',claim:'Second door fittings and planting layout',source:'docs/courtyard.md',view:'second'}
]
const towers=new Map([[312042971,'tower214'],[87150230,'tower214'],[91461846,'tower173'],[92417267,'twins']])
const yardIds=new Set([164372326,118587612,118587485,312042783,118587614,118587617,118587608])
const photoIndex=new Map<number,Evidence[]>()
const subjects=new Map(Object.entries(photos.buildings))
for(const c of cameras){
  const id=subjects.get(c.id)
  if(id)photoIndex.set(id,[{kind:'reference',claim:c.check,source:c.source,view:c.id,rights:'reference only',credit:c.credit}])
}
for(const p of photos.extras){
  if(typeof p.building!=='number')continue
  const list=photoIndex.get(p.building)??[]
  list.push({kind:'reference',claim:p.name,source:p.source,view:p.id,rights:'reference only',credit:p.credit})
  photoIndex.set(p.building,list)
}

// Keep keys compatible with facade_rows.shell_key even after reordering
// rings or changing the first vertex. Split relations share an OSM number.
function shellKey({id,p}:Building){
  const ordered=p.toSorted(([x,z],[a,b])=>x-a||z-b)
  const points=JSON.stringify(ordered).replaceAll(',',', ')
  return id+'-'+createHash('sha256').update(points).digest('hex').slice(0,12)
}

function familyOf(b:Building,s:ReturnType<typeof buildingStyle>){
  if(b.id===HOME)return 'home'
  if(towers.has(b.id))return 'towers'
  if(yardIds.has(b.id))return b.id===118587608||b.id===118587617?'yard-low':'yard-wing'
  if(quarterColors.has(b.id))return 'courtyard-loggia'
  // A ground-floor shop does not turn the upper flats into a retail
  // building. The renderer shares public-hall trim across several uses.
  if(s.market||b.type==='retail'||b.type==='market'||b.type==='yes'&&b.shop&&!s.estimated&&!s.profile)return 'retail'
  if(b.type==='commercial')return 'commercial'
  if(b.type==='industrial'||b.type==='warehouse')return 'industrial'
  if(s.publicHall)return 'civic'
  if(s.small)return 'outbuilding'
  if(s.profile||delegated.has(b.id))return 'individual'
  if(b.type==='apartments'||b.type==='residential'||s.estimated){
    const height=s.levels<=3?'low':s.levels<=5?'mid':'high'
    return height+'-'+(s.tiled?'panel':s.brick?'brick':'plaster')
  }
  return b.type==='yes'?'unknown':b.type
}

type Observation={key:string,evidence:Evidence}

function additions(entries:Observation[]){
  const index=new Map<string,Evidence[]>()
  for(const entry of entries){
    const {key,evidence:e}=entry
    if(!key||!e||!['observed','remembered','inferred','reference'].includes(e.kind)||
      ![e.claim,e.source,e.date,e.view,e.rights].every(v=>typeof v==='string'&&v.trim())){
      throw Error('Expected a dated source, view, rights and claim for '+key)
    }
    const list=index.get(key)??[]
    list.push(e)
    index.set(key,list)
  }
  return index
}

export function survey(buildings:Building[],raw=buildings,entries:Observation[]=[]){
  const added=additions(entries)
  const mapped=new Set<string>(),original=new Map<number,string|undefined>()
  // An adjusted footprint can be linked by id only if that id has a
  // single source shell. An ambiguous relation needs manual attribution.
  for(const b of raw){
    const key=shellKey(b)
    mapped.add(key)
    original.set(b.id,original.has(b.id)?undefined:key)
  }
  const counts=new Map<number,number>()
  for(const b of buildings)counts.set(b.id,(counts.get(b.id)??0)+1)
  const rows=buildings.map(b=>{
    const s=buildingStyle(b),family=familyOf(b,s)
    const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1])
    const centre:Point=[(Math.max(...xs)+Math.min(...xs))/2,(Math.max(...zs)+Math.min(...zs))/2]
    const district=towers.has(b.id)?'poliak':districtOf(...centre)
    const key=shellKey(b)
    const sourceKey=mapped.has(key)?key:original.get(b.id)
    const evidence:Evidence[]=[{kind:'mapped',claim:'Source outline'+(b.levels?' and floor count':''),source:'data/SOURCES.md',rights:'OpenStreetMap contributors, ODbL'}]
    if(!mapped.has(key))evidence.push({kind:'inferred',claim:'Adjusted exterior, compare with original footprint',source:'src/geography.ts'})
    const tower=towers.get(b.id)
    if(counts.get(b.id)===1){
      evidence.push(...photoIndex.get(b.id)??[])
      if(b.id===HOME)evidence.push(...home)
      if(yardIds.has(b.id))evidence.push({kind:'inferred',claim:'Courtyard elevations, frames and planting by analogy',source:'docs/polyak-yards.md'})
      if(b.id===164372326||b.id===118587485)evidence.push({kind:'observed',claim:'Street elevation only',source:'docs/courtyard.md',date:'published July 2015',rights:'reference only'})
      if(tower)evidence.push({kind:'observed',claim:'Square silhouette. Moulding dimensions estimated',source:'docs/april-update.md',view:tower,date:'2012–2014',rights:'see Commons records'})
    }
    if(!b.levels)evidence.push({kind:'inferred',claim:'Rendered floor estimate '+s.levels,source:'src/buildingStyle.ts'})
    // Never transfer old visual evidence to a different street frontage
    // solely because the map editor kept the same building number.
    if(added.has(key)){
      evidence.push(...added.get(key)!)
      added.delete(key)
    }
    const documented=evidence.some(e=>e.kind==='observed')
    const linked=evidence.some(e=>e.kind==='reference')
    const action=documented?'inspect':linked?'match':'source'
    const distance=Math.min(...b.p.map(([x,z])=>Math.hypot(x,z+150)))
    const score=(b.id===HOME?5000:0)+(district==='pravdy'||district==='poliak'?1000:0)+
      (tower?400:0)+(linked?180:0)+(s.publicHall?120:0)+(b.name?60:0)+
      Math.min(s.levels,12)*5+Math.round(150/(1+distance/150))
    const styleSource=tower?'src/april.ts':b.id===HOME?'docs/home-entry.md':yardIds.has(b.id)?'docs/polyak-yards.md':
      s.profile?'src/profiles.ts':'src/buildingStyle.ts'
    // An edge patch is tied to the ordered vertices, even though the stable
    // shell key intentionally survives a rotation or reversal of the ring.
    const tile=Math.floor(centre[0]/size)+','+Math.floor(centre[1]/size)
    return {key,sourceKey,id:b.id,centre,tile,outline:b.p,photos:[] as PeriodPhoto[],number:b.number,name:b.name,district,family,action,score,evidence,
      baseLevels:s.levels,towerLevels:avenueTower(b)?.storeys,taggedLevels:b.levels,styleSource}
  })
  if(added.size)throw Error('Evidence needs a current shell key: '+[...added.keys()].join(', '))
  // Sorting tied scores by the persistent key keeps independent batches identical.
  return rows.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key,'en'))
}
export type RecordRow=ReturnType<typeof survey>[number]

// Coordinates are centres of bounding boxes, not surveyed front doors.
// Invert the same local projection as data/prepare.py. GeoJSON uses lon,lat.
export function coverageMap(rows:RecordRow[]){
  return {type:'FeatureCollection',attribution:'© OpenStreetMap contributors, ODbL. See data/SOURCES.md',
    features:rows.map(({centre:[x,z],key,id,number,name,score,district,family,action,sourceKey,tile,photos})=>({
      type:'Feature',id:key,properties:{id,number,name,score,district,family,action,sourceKey,tile,periodPhotos:photos.length},
      geometry:{type:'Point',coordinates:[+(35.11+x/74800).toFixed(7),+(47.85-z/111180).toFixed(7)]}
    }))}
}
