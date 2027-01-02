// Research leads only. Neither a nearby camera nor a matching name proves
// visibility. OSM tags are raw mapping evidence, not a measurement of 2016.
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import addressBook from '../data/addresses.json' with {type:'json'}
import {area,centre,inside,lonLat,project} from './cityFacts.mjs'
import {archives,facadePhotos,indexPhotos} from './cityReferences.mjs'

function terms({id,name}){
  const ref='w'+id,names=new Set(name?[name]:[])
  for(const [label,,,,aliases,key] of addressBook.landmarks)
    if(key===ref)for(const s of [label,...aliases])names.add(s)
  for(const [street,n,,,key,guess] of addressBook.addresses){
    if(key!==ref||guess)continue
    const [label,,,aliases]=addressBook.streets[street]
    for(const s of [label,...aliases])names.add(s+', '+n)
  }
  return [...names]
}

const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v)
function geometry({id,tags,geometry}){
  if(!Array.isArray(geometry)||geometry.length<4||!geometry.every(g=>Number.isFinite(g?.lon)&&Number.isFinite(g?.lat)))return
  const p=geometry.map(({lon,lat})=>project([lon,lat]).map(v=>+v.toFixed(2)))
  if(distance(p.pop(),p[0])||area(p)<1)return
  const relevant=Object.entries(tags??{}).filter(([k])=>/^(building:(part|levels|min_level|height)|height|min_height|roof:.+)$/.test(k))
  if(relevant.length)return {id,source:'https://www.openstreetmap.org/way/'+id,p,tags:Object.fromEntries(relevant)}
}

// Test points inside the part itself: a centroid can lie in a courtyard,
// and counting shared boundary vertices picks up the neighbouring house.
function overlaps(part,ring){
  if(!part.tags['building:part']||part.tags['building:part']==='no')return false
  const bounds=[0,1].map(i=>part.p.map(p=>p[i]))
  const [[x,w],[z,h]]=bounds.map(a=>[Math.min(...a),(Math.max(...a)-Math.min(...a))/16])
  let total=0,hits=0
  for(let i=.5;i<16;i++)for(let j=.5;j<16;j++){
    const point=[x+w*i,z+h*j]
    if(inside(point,part.p)){
      total++
      if(inside(point,ring))hits++
    }
  }
  return total>0&&hits>=total*.8
}

const commons=params=>'https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({
  action:'query',format:'json',formatversion:2,prop:'coordinates|imageinfo',iiprop:'extmetadata|mime',
  iiextmetadatafilter:'DateTimeOriginal|LicenseShortName',...params
})
function query(buildings){
  const boxes=buildings.map(({p})=>{
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1])
    const [west,south]=lonLat([Math.min(...xs)-3,Math.max(...zs)+3])
    const [east,north]=lonLat([Math.max(...xs)+3,Math.min(...zs)-3])
    return 'way["building:part"]('+[south,west,north,east].map(n=>n.toFixed(6))+');'
  })
  const ids=buildings.map(b=>b.id).filter(id=>id>0)
  if(ids.length)boxes.push('way(id:'+ids.join(',')+');')
  return 'https://overpass-api.de/api/interpreter?'+new URLSearchParams({data:'[out:json][timeout:10];('+boxes.join('')+');out geom;'})
}

async function lookup(url,{cache,offline,request=fetch},deadline){
  const path=cache&&join(cache,'discover-'+createHash('sha256').update(url).digest('hex')+'.json')
  function valid(body){
    return url.startsWith('https://overpass-api.de/')?Array.isArray(body?.elements)&&!body.remark:
      body&&!body.error&&(Array.isArray(body.query?.pages)||body.batchcomplete===true&&!body.query)
  }
  if(path)try{
    const {body,date}=JSON.parse(await readFile(path,'utf8'))
    if(valid(body))return {body,date,status:'cached'}
  }catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e}
  if(offline)return {status:'offline'}
  const budget=Math.min(14000,deadline-Date.now())
  if(budget<=0)return {status:'timeout'}
  let body
  try{
    const response=await request(url,{signal:AbortSignal.timeout(budget),headers:{'User-Agent':'MistoUA/1.0 (https://github.com/vltansky/zp)'}})
    if(!response.ok)return {status:'http-'+response.status}
    body=await response.json()
    if(!valid(body))return {status:body?.error?.code??'invalid'}
  }catch(e){return {status:e.name==='TimeoutError'?'timeout':'unavailable'}}
  const date=new Date().toISOString()
  if(path)await writeFile(path,JSON.stringify({body,date}))
  return {body,date,status:'ok'}
}

export async function discover(buildings,options={}){
  if(!buildings.length||buildings.length>20)throw Error('Expected 1–20 buildings')
  const roots=archives(options.refs),local=indexPhotos(roots,new Set(buildings.map(b=>b.id)))
  if(options.cache)await mkdir(options.cache,{recursive:true})
  const rows=buildings.map(b=>{
    const photos=[...local.get(b.id)??[],...facadePhotos(roots,b.id)].map(p=>({...p,via:'archive'}))
    return {way:b.id,names:terms(b),photos,parts:[],search:[],uncertainty:'Candidates only. Verify identity, view, date and geometry.'}
  })
  const deadline=Date.now()+35000
  const osm=query(buildings)
  const mapping=lookup(osm,options,deadline)
  const tasks=new Map()
  for(const [i,b] of buildings.entries()){
    const at=centre(b.p),grid=at.map(v=>Math.round(v/500)*500)
    const [lon,lat]=lonLat(grid)
    const geo=commons({generator:'geosearch',ggscoord:lat.toFixed(6)+'|'+lon.toFixed(6),ggsradius:600,ggsnamespace:6,ggslimit:50})
    const names=rows[i].names.map(s=>s.replace(/, .+$/,'').replaceAll('"','')).slice(0,5)
    const searches=[['geo',geo]]
    if(names.length)searches.push(['name',commons({generator:'search',gsrnamespace:6,gsrlimit:10,
      gsrsearch:names.map(s=>'Запоріжжя "'+s+'"').join(' OR ')})])
    for(const [via,url] of searches){
      if(!tasks.has(url))tasks.set(url,[])
      tasks.get(url).push({via,at,row:rows[i]})
    }
  }
  const queue=[...tasks]
  await Promise.all(Array.from({length:2},async()=>{
    while(queue.length){
      const [url,targets]=queue.shift()
      let result=await lookup(url,options,deadline)
      const first=result.status
      if(first==='cirrussearch-too-busy-error'&&deadline-Date.now()>2500){
        await new Promise(resolve=>setTimeout(resolve,1500))
        result=await lookup(url,options,deadline)
        result.retryAfter=first
      }
      const {body,status,date,retryAfter}=result
      for(const {via,at,row} of targets){
        row.search.push({via,url,status,date,retryAfter})
        for(const page of body?.query?.pages??[]){
          const info=page.imageinfo?.[0],meta=info?.extmetadata,c=page.coordinates?.[0]
          if(!/^image\/(jpeg|png|webp)$/.test(info?.mime))continue
          const distanceM=c?Math.round(distance(at,project([c.lon,c.lat]))):undefined
          if(!(distanceM<=230||via==='name'&&distanceM===undefined))continue
          const source='https://commons.wikimedia.org/?curid='+page.pageid
          if(!row.photos.some(p=>p.source===source))row.photos.push({source,title:page.title,via,distanceM,
            captured:meta?.DateTimeOriginal?.value,rights:meta?.LicenseShortName?.value})
        }
      }
    }
  }))
  const {body,status,date}=await mapping
  const shapes=(body?.elements??[]).filter(e=>e.type==='way').map(geometry).filter(Boolean)
  for(const [i,row] of rows.entries()){
    row.search.sort((a,b)=>a.via.localeCompare(b.via))
    row.search.push({via:'osm',url:'https://overpass-api.de/api/interpreter',status,date,rights:'© OpenStreetMap contributors, ODbL'})
    row.shell=shapes.find(s=>s.id===row.way)
    row.parts=shapes.filter(s=>s.id!==row.way&&overlaps(s,buildings[i].p))
    row.photos.sort((a,b)=>(a.distanceM??0)-(b.distanceM??0)||a.source.localeCompare(b.source))
    row.photos=row.photos.filter(p=>p.via==='archive').concat(row.photos.filter(p=>p.via!=='archive').slice(0,6))
  }
  return rows
}
