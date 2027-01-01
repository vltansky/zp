import {existsSync,globSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {cityDistrict} from '../src/cityDistrict.ts'
import {above,area,centre,check,flatten,inside,links,lonLat} from './cityFacts.mjs'
import {archives,facadePhotos,indexPhotos,periodPhotos} from './cityReferences.mjs'
import {loadDecisions} from './gapDecisions.mjs'
import {packedCity} from './packedCity.ts'
import {survey} from './reconstruction.ts'

const root=resolve(import.meta.dirname,'..')
const read=file=>JSON.parse(readFileSync(file,'utf8'))

// Repeatable survey windows, not administrative boundaries. See docs/places/
// baburka.md, kichkas-heights.md and pisky.md for the independent surveys.
const windows={
  baburka:[34.990,47.795,35.069,47.854],
  kichkas:[35.115,47.876,35.177,47.917],
  pisky:[35.1610,47.7645,35.1990,47.7900]
}
export function region(name){
  const id=name.toLowerCase().trim().replace(/ район$/,'')
  const key=({'бабурка':'baburka','кічкас':'kichkas','павло-кічкас':'kichkas','піски':'pisky'})[id]??id
  if(Object.hasOwn(windows,key))return point=>{
    const [w,s,e,n]=windows[key],[lon,lat]=lonLat(point)
    return lon>=w&&lon<=e&&lat>=s&&lat<=n
  }
  return point=>cityDistrict(...point)?.toLowerCase()===id+' район'
}

export function selection(target,{list,district},buildings){
  if([target,list,district].filter(Boolean).length!==1)
    throw Error('Choose a way, x,z, --list ids.json or --district name')
  if(district){
    const inRegion=region(district)
    const ids=buildings.filter(b=>inRegion(centre(b.p))).map(b=>b.id)
    if(!ids.length)throw Error('Empty or unknown district: '+district)
    return new Set(ids)
  }
  if(target?.includes(',')){
    const at=target.split(',')
    if(at.length!==2||at.some(s=>!s.trim()||!Number.isFinite(+s)))throw Error('Expected x,z')
    const point=at.map(Number)
    let nearest,distance=Infinity
    for(const b of buildings){
      const [x,z]=centre(b.p)
      const d=inside(point,b.p)?0:Math.hypot(x-point[0],z-point[1])
      if(d<distance){nearest=b.id;distance=d}
    }
    return new Set([nearest])
  }
  const ids=list?read(list):[Number(target)]
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>!Number.isSafeInteger(id)||id===0))
    throw Error('Expected a nonempty array of integer building IDs')
  return new Set(ids)
}

// One pass through implementation, tests and notes for all IDs. Keep the
// first line per file. Numeric matches are pointers, not proof of identity.
function locations(houses){
  const index=new Map()
  for(const path of globSync(['src/**/*.ts','qa/*.spec.ts','docs/places/*.md'],{cwd:root}).sort()){
    const lines=readFileSync(join(root,path),'utf8').split('\n'),found=new Set()
    for(const [i,line] of lines.entries())for(const token of line.match(/-?\d{4,}/g)??[]){
      const id=Number(token)
      if(!houses.has(id)||found.has(id))continue
      found.add(id)
      if(!index.has(id))index.set(id,{code:[],tests:[],notes:[]})
      const kind=path.startsWith('src/')?'code':path.startsWith('qa/')?'tests':'notes'
      index.get(id)[kind].push(path+':'+(i+1))
    }
  }
  return index
}

function examples(houses,index){
  const groups=new Map()
  for(const [way,{code,tests}] of index){
    const path=code.find(p=>p.startsWith('src/places/'))
    if(!path)continue
    const {b,wall,levels}=houses.get(way)
    if(!groups.has(b.type))groups.set(b.type,[])
    groups.get(b.type).push({way,path,test:tests[0],wall,levels,size:area(b.p)})
  }
  return ({b,wall,levels})=>{
    const size=area(b.p)
    let best,score=Infinity
    for(const item of groups.get(b.type)??[]){
      if(item.way===b.id)continue
      const delta=Math.abs(levels-item.levels)+Number(item.wall!==wall)+Math.abs(Math.log((item.size+1)/(size+1)))
      if(delta<score){score=delta;best=item}
    }
    return best
  }
}

function addresses(){
  const {streets,addresses}=read(join(root,'data/addresses.json'))
  const names=new Map(),pins=new Map()
  for(const [street,n,x,z,id,guess] of addresses){
    const [name,,,aliases=[]]=streets[street]
    const labels=[name,...aliases].map(label=>label+', '+n)
    if(!pins.has(n))pins.set(n,[])
    pins.get(n).push({point:[x,z],id,guess,labels})
    if(!/^w\d+$/.test(id)||guess)continue
    const way=Number(id.slice(1))
    if(!names.has(way))names.set(way,new Set())
    for(const label of labels)names.get(way).add(label)
  }
  return {names,pins}
}

export function findings(observations,house){
  const unknown=observations.filter(o=>o.value!==null&&house[o.fact]==null)
  const result=check(observations.filter(o=>!unknown.includes(o)),new Map([[house.b.id,house]]))
  return {unknown,discrepancies:result.differ,conflicts:result.split,unreadable:result.unseen,
    later:result.late,accepted:result.accepted}
}
export const differs=r=>!!(r.missing||r.ambiguous||r.unknown.length||r.discrepancies.length||r.conflicts.length)

export function inspect(target,options,{game,entrances,batches,sight,poses}){
  const {out,district,list,refs,top}=options
  const single=!district&&!list
  if(!single&&!out)throw Error('Batch inspection requires --out dir to preserve full coverage')
  if(!Number.isSafeInteger(+top)||+top<1)throw Error('--top must be a positive integer')
  if(out){
    mkdirSync(out,{recursive:true})
    const path=realpathSync(out)
    if(path===root||path.startsWith(root+sep))throw Error('Keep the inspection outside this repository')
    if(['inspect.json','poses.json'].some(name=>existsSync(join(out,name))))throw Error('Choose a new inspection directory')
  }
  const {world,houses}=game(packedCity()),buildings=world.city.buildings
  const ids=selection(target,options,buildings),parts=buildings.filter(b=>ids.has(b.id))
  const records=survey(parts),byId=Map.groupBy(records,r=>r.id)
  const selected=batches.filter(b=>b.items.some(o=>ids.has(o.way)))
  const sources=new Map(selected.map(b=>[b.batch,b]))
  const facts=Map.groupBy(flatten(selected),o=>o.way)
  const measured=[...ids].filter(id=>id>0&&byId.get(id)?.length===1&&
    (single||list||facts.get(id)?.some(o=>o.fact==='entrances'&&o.value!==null)))
  entrances(measured.map(way=>({way,fact:'entrances',value:0})),houses,true)
  const roots=archives(refs),local=indexPhotos(roots,ids)
  const index=locations(houses),similar=examples(houses,index),{names,pins}=addresses()
  const gaps=loadDecisions().places,view=district?null:sight(world),frames=[]
  const items=[...ids].map(way=>{
    const shells=byId.get(way)??[],observations=(facts.get(way)??[]).map(o=>({
      ...o,rights:sources.get(o.batch).rights,batchNote:sources.get(o.batch).note}))
    const base={way,addresses:[...names.get(way)??[]],observations,local:local.get(way)??[],...index.get(way)}
    if(shells.length!==1){
      if(single)throw Error(shells.length?'Ambiguous way. Inspect its parts via --list.':'No such building: '+way)
      return {...base,missing:!shells.length,ambiguous:shells.length>1,shells}
    }
    const [{key,family,evidence}]=shells
    const house=houses.get(way),{b,...style}=house,at=centre(b.p)
    // A point in a footprint gives useful search terms but is not a way match.
    const addressPins=(pins.get(b.number)??[]).filter(p=>p.id!=='w'+way&&inside(p.point,b.p))
    const views=view?.views(b,house.levels,{alternate:true}).slice(0,3)??[]
    const cameras=poses(views,way)
    frames.push(...cameras)
    return {...base,key,family,at,addressPins,type:b.type,name:b.name,number:b.number,outline:b.p,
      area:Math.round(area(b.p)),...style,entrances:house.entrances??null,
      ...findings(observations,house),references:evidence.filter(e=>e.kind!=='mapped'),
      photos:[...periodPhotos(roots,key),...facadePhotos(roots,way)],similar:similar(house),
      gaps:gaps.filter(g=>Math.hypot(g.p[0]-at[0],g.p[1]-at[1])<80),
      aerial:above(b.p),views:views.map((v,i)=>({id:cameras[i].id,wall:v.wall,street:v.street,panorama:links(v).panorama}))}
  })
  const differences=items.filter(differs)
  if(out){
    const report=single?items[0]:{district,total:items.length,differences:differences.map(r=>r.way),items}
    writeFileSync(join(out,'inspect.json'),JSON.stringify(report,null,1)+'\n',{flag:'wx'})
    writeFileSync(join(out,'poses.json'),JSON.stringify(frames,null,1)+'\n',{flag:'wx'})
  }
  console.log(`${items.length} buildings, ${differences.length} need comparison, ${frames.length} poses`+(out?' · '+resolve(out,'inspect.json'):''))
  const shown=options.discrepancies?differences:items
  for(const row of shown.slice(0,+top)){
    const {way,addresses,levels,floorsFrom,wall,entrances,observations,local,photos,similar}=row
    const pin=row.addressPins?.[0]
    const label=addresses[0]??row.name??(pin?'pin? '+pin.labels[0]:row.number??row.type??'')
    const status=row.missing?'missing':row.ambiguous?'multiple shells':
      `${levels} (${floorsFrom}) · ${wall} · facade entries ${entrances??'?'} · facts ${observations.length} · photos ${local.length+photos.length}`
    console.log(`${way} ${label} · ${status}${differs(row)?' · review':''}`)
    if(!single||row.missing||row.ambiguous)continue
    const aliases=(addresses.length?addresses:pin?.labels??[]).slice(1,4)
    if(aliases.length)console.log('  Search:',aliases.join(' · '))
    for(const o of row.unknown)console.log(`  Unmeasured: ${o.fact} observed ${o.value}`)
    for(const o of row.discrepancies)console.log(`  Mismatch: ${o.fact} observed ${o.value} vs drawn ${o.drawn}`)
    for(const [a,b] of row.conflicts)console.log(`  Conflict: ${a.fact} ${a.value} (${a.batch}) vs ${b.value} (${b.batch})`)
    const sources=[...local,...photos,...row.references.filter(e=>e.kind==='reference')]
    for(const p of sources.slice(0,3))console.log('  Reference:',p.captured??'date?',p.local??p.manifest??p.source?.slice(0,130))
    for(const o of observations.slice(0,8))console.log(`  ${o.fact} ${o.value??'?'} · ${o.captured} · qa/seen/${o.batch}.json ${o.note?.slice(0,100)??''}`)
    for(const key of ['code','tests','notes'])if(row[key]?.length)console.log('  '+row[key].slice(0,3).join(' '))
    if(similar)console.log('  Similar:',similar.way,similar.path)
    if(!out&&!options.compact)for(const v of row.views)console.log('  '+v.panorama)
  }
}
