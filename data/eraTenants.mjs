// Date the tenants this slice newly signs: bars, pubs, post offices,
// clinics, cinemas, hotels, unnamed tenants and tenants tagged on building
// outlines. A point or outline created after 2016 is hidden by its id in
// src/eraShops.ts; this script reads the OSM history of the older ones and
// records what each looked like on 2016-12-31.
//
//   node data/eraTenants.mjs            refresh data/eraTenants.json (OSM API, about 3 min)
//
// later:   no version up to 2016 carried a tenant tag, so the tenant is later
// renamed: the 2016 name of a tenant renamed since ('' when it was unnamed)
import {readFileSync,writeFileSync} from 'node:fs'

export const NODE_ERA=4.6e9,WAY_ERA=4.65e8
const CUTOFF='2017-01-01T00:00:00Z'
// Tags already signed before this pass. Their points keep the earlier rules.
const SIGNED=new Set(['cafe','pharmacy','restaurant','fast_food','bank'])
const TENANT=new Set([...SIGNED,'bar','pub','post_office','dentist','doctors','cinema','ice_cream'])

export function tenantTag(t){
  if(TENANT.has(t.amenity))return t.amenity
  if(t.tourism==='hotel')return 'hotel'
}

// The tenant as of the cutoff from one element's version list.
export function atCutoff(versions){
  const old=versions.filter(v=>v.timestamp<CUTOFF).at(-1)
  if(!old||old.visible===false)return {later:true}
  const tag=tenantTag(old.tags??{})
  if(!tag)return {later:true}
  return {name:old.tags.name??''}
}

async function history(kind,id){
  for(let attempt=0;attempt<4;attempt++){
    const res=await fetch(`https://api.openstreetmap.org/api/0.6/${kind}/${id}/history.json`,{headers:{'User-Agent':'zp-era-tenants/1.0'}})
    if(res.ok)return (await res.json()).elements
    if(res.status===404||res.status===410)return
    await new Promise(r=>setTimeout(r,2000*(attempt+1)))
  }
  throw Error(`${kind} ${id}: OSM API unavailable`)
}

async function main(){
  const city=JSON.parse(readFileSync(new URL('city.json',import.meta.url),'utf8'))
  // Names tied to Russia are replaced: docs/no-russian-content.md.
  const publicNames=JSON.parse(readFileSync(new URL('publicNames.json',import.meta.url),'utf8'))
  const targets=[
    ...city.items.filter(i=>i.type==='shop'&&i.node<NODE_ERA&&(!SIGNED.has(i.retail)||!i.name)&&(TENANT.has(i.retail)||i.retail==='hotel'))
      .map(i=>({kind:'node',id:i.node,name:i.name??''})),
    ...city.buildings.filter(b=>b.id<WAY_ERA&&!b.shop&&tenantTag(b))
      .map(b=>({kind:'way',id:b.id,name:b.name??''}))
  ]
  const unique=[...new Map(targets.map(t=>[t.kind+t.id,t])).values()]
  const later=[],renamed={}
  for(const [n,t] of unique.entries()){
    const versions=await history(t.kind,t.id)
    if(!versions)continue
    const then=atCutoff(versions),key=t.kind[0]+t.id
    if(then.later)later.push(key)
    else if(then.name!==t.name)renamed[key]=publicNames[then.name]??then.name
    if(n%20===0)console.error(`${n}/${unique.length}`)
    await new Promise(r=>setTimeout(r,200))
  }
  const out={checked:new Date().toISOString().slice(0,10),cutoff:CUTOFF,source:'https://api.openstreetmap.org/api/0.6/<type>/<id>/history',
    tested:unique.length,later:later.sort(),renamed}
  writeFileSync(new URL('eraTenants.json',import.meta.url),JSON.stringify(out,null,1)+'\n')
  console.log(`${unique.length} tenants checked, ${later.length} later, ${Object.keys(renamed).length} renamed`)
}

if(import.meta.main)await main()
