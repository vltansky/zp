import trades from '../data/wallTrades.json' with {type:'json'}
// Gap audit: what real places inside the playable rectangle does the game
// drop, flatten to a generic box or leave without a sign? Compares a compact
// OSM snapshot (qa/gapAuditOsm.json) against the game's own World: resolved
// outlines, floor rules, era filter and storefront matcher, not copies.
//
//   node qa/gapAudit.mjs                  offline, bundled snapshot
//   node qa/gapAudit.mjs --overpass       live Overpass query, diffed against the snapshot
//   node qa/gapAudit.mjs --json           machine-readable report (combines with --overpass)
//   node qa/gapAudit.mjs --overpass --write-snapshot   refresh qa/gapAuditOsm.json
//   node qa/gapAudit.mjs --overpass-file saved.json            replay a saved Overpass response
//   --top N                               rows in each ranked list (default 15)
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'

const root=new URL('../',import.meta.url)
const snapshotUrl=new URL('qa/gapAuditOsm.json',root)
const EAST=74800,SOUTH=111180
export const ENDPOINTS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://lz4.overpass-api.de/api/interpreter']

// group, OSM key, values, how the player would recognise it:
// building = the host volume itself, sign = a tenant behind a shopfront,
// object = a free-standing street object, ground = an open area.
const TABLE=[
  ['education','amenity',['school','kindergarten','university','college','library'],'building'],
  ['education','building',['school','kindergarten','university','college'],'building'],
  ['healthcare','amenity',['hospital','clinic'],'building'],
  ['healthcare','amenity',['doctors','pharmacy','dentist'],'sign'],
  ['healthcare','building',['hospital'],'building'],
  ['culture','amenity',['cinema','theatre','arts_centre','community_centre','townhall','public_building','courthouse','police','fire_station','place_of_worship'],'building'],
  ['culture','historic',['monument','memorial'],'object'],
  ['culture','tourism',['museum','hotel'],'building'],
  ['culture','tourism',['attraction'],'object'],
  ['culture','building',['civic','public','church','cathedral','chapel'],'building'],
  ['commerce','amenity',['bank','post_office','cafe','restaurant','fast_food','bar','pub'],'sign'],
  ['commerce','shop',['bakery','supermarket'],'sign'],
  ['commerce','shop',['mall','department_store'],'building'],
  ['commerce','amenity',['marketplace'],'ground'],
  ['commerce','amenity',['fuel'],'building'],
  ['commerce','building',['commercial','retail','supermarket'],'building'],
  ['transit','railway',['station'],'building'],
  ['transit','railway',['tram_stop'],'object'],
  ['transit','amenity',['bus_station'],'building'],
  ['parks','leisure',['pitch','stadium','sports_centre','playground','park'],'ground'],
  ['parks','amenity',['fountain'],'object']
]
export const GROUPS=['education','healthcare','culture','commerce','transit','parks']
const KEYS=['amenity','shop','historic','tourism','railway','leisure','building']

export function category(t){
  for(const key of KEYS)for(const [group,k,values,kind] of TABLE)
    if(k===key&&values.includes(t[key]))return {group,cat:t[key],key,kind}
}

export function overpassQuery([x0,z0,x1,z1]){
  const s=(47.85-z1/SOUTH).toFixed(5),n=(47.85-z0/SOUTH).toFixed(5)
  const w=(35.11+x0/EAST).toFixed(5),e=(35.11+x1/EAST).toFixed(5)
  const bb=`(${s},${w},${n},${e})`
  const byKey=new Map()
  for(const [,k,values] of TABLE)byKey.set(k,[...byKey.get(k)??[],...values])
  const lines=[...byKey].map(([k,v])=>`  nwr["${k}"~"^(${v.join('|')})$"]${bb};`)
  return `[out:json][timeout:180];\n(\n${lines.join('\n')}\n)->.all;\nnode.all;out body;\nway.all;out tags geom;\nrel.all;out tags bb;`
}

// Keep only the tags the ingest mirror and the report read.
const KEEP=['name','name:uk','amenity','shop','historic','tourism','railway','leisure','building','building:levels','height',
  'highway','natural','landuse','area','place','addr:street','addr:housenumber','start_date','opening_date']
const xy=(lon,lat)=>[Math.round((lon-35.11)*EAST*10)/10,Math.round((47.85-lat)*SOUTH*10)/10]
export function ringArea(p){
  let s=0
  for(let i=0;i<p.length;i++){const [x,z]=p[i],[u,v]=p[(i+1)%p.length];s+=x*v-z*u}
  return Math.abs(s)/2
}

export function normalize(json){
  const rows=[]
  for(const e of json.elements){
    const t=e.tags??{}
    if(!category(t))continue
    const tags=Object.fromEntries(KEEP.filter(k=>t[k]!==undefined).map(k=>[k,t[k]]))
    const row={id:e.type[0]+e.id,tags}
    if(e.type==='node')[row.x,row.z]=xy(e.lon,e.lat)
    else if(e.geometry?.length>2){
      const ring=e.geometry.map(g=>xy(g.lon,g.lat))
      if(ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop()
      row.ring=ring.map(([x,z])=>[Math.round(x),Math.round(z)])
      ;[row.x,row.z]=[ring.reduce((s,p)=>s+p[0],0)/ring.length,ring.reduce((s,p)=>s+p[1],0)/ring.length].map(v=>Math.round(v*10)/10)
    }else if(e.bounds){
      const [a,b]=xy(e.bounds.minlon,e.bounds.maxlat),[c,d]=xy(e.bounds.maxlon,e.bounds.minlat)
      row.ring=[[a,b],[c,b],[c,d],[a,d]].map(([x,z])=>[Math.round(x),Math.round(z)])
      ;[row.x,row.z]=[(a+c)/2,(b+d)/2].map(v=>Math.round(v*10)/10)
    }else continue
    // Mapped buildings are matched by id; only sites need their outline.
    if(ingested(row)==='building')delete row.ring
    rows.push(row)
  }
  return rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
}

// Mirror of data/prepare.py: item_type (nodes), area_type and the building
// filter in process() (closed ways and multipolygons). Returns what survives
// into city.json, or undefined when the ingest drops the feature.
const DROPPED_BUILDINGS=new Set(['no','roof','construction','ruins','greenhouse'])
export const TENANTS=['cafe','pharmacy','restaurant','fast_food','bank','bar','pub','post_office','dentist','doctors','cinema','ice_cream']
export const UNNAMED_TENANTS=['cafe','pharmacy','restaurant','fast_food','bank','bar','pub','post_office','dentist']
export function itemType(t,node){
  if(t.natural==='tree')return 'tree'
  if(['bus_stop','crossing','street_lamp'].includes(t.highway))return t.highway
  if(['bench','fountain','clock'].includes(t.amenity))return t.amenity
  if(t.historic==='monument'||t.historic==='memorial')return 'monument'
  if(t.name==='Годинник закоханих')return 'clock'
  if(t.name&&(t.shop||TENANTS.includes(t.amenity)||t.tourism==='hotel'))return 'shop'
  if(UNNAMED_TENANTS.includes(t.amenity)||trades.some(r=>r.node===node&&r.shop===t.shop))return 'shop'
  if(t.tourism==='attraction'&&t.name)return 'attraction'
}
export function areaType(t){
  const {natural:n,landuse:lu,leisure}=t
  if(n==='water'||lu==='reservoir'||lu==='basin')return 'water'
  if(lu==='flowerbed')return 'flowerbed'
  if(n==='wood'||lu==='forest')return 'wood'
  if(['park','garden','nature_reserve'].includes(leisure))return 'park'
  if(['grassland','scrub','heath'].includes(n)||['grass','meadow','village_green','recreation_ground'].includes(lu))return 'grass'
  if(n==='sand'||n==='beach')return 'sand'
  if(leisure==='pitch'||leisure==='playground')return 'pitch'
  if(t.amenity==='parking')return 'parking'
  if(t.highway==='pedestrian'&&t.area==='yes'||t.place==='square')return 'pedestrian'
}
// Grounds without a building tag kept as city.campuses (prepare.py CAMPUS).
export const CAMPUS={amenity:['school','kindergarten','hospital','clinic','university','college','marketplace'],leisure:['stadium','sports_centre'],railway:['station']}
export function campusType(t){
  for(const [k,values] of Object.entries(CAMPUS))if(values.includes(t[k]))return t[k]
}
// Use the generator's reviewed exceptions so the audit can detect when one
// is missing from the committed building layer.
const buildingIds=readFileSync(new URL('data/prepare.py',root),'utf8')
  .match(/^BUILDING_IDS = \{\n([\s\S]*?)^\}/m)[1]
const buildingOverrides=new Map([...buildingIds.matchAll(/^\s*(\d+): "([^"]+)",/gm)].map(([,id,type])=>[Number(id),type]))
export function ingested(row){
  const t=row.tags
  if(row.id[0]==='n'){const k=itemType(t,Number(row.id.slice(1)));return k?'item:'+k:undefined}
  const building=buildingOverrides.get(Number(row.id.slice(1)))??t.building
  if(building&&!DROPPED_BUILDINGS.has(building))return 'building'
  if(!building&&campusType(t))return 'campus'
  const k=areaType(t)
  if(k)return 'area:'+k
  if(t.amenity==='fountain')return 'item:fountain'
}

// Sign tenants mapped after 2016 (node id above ~4.6e9, outline above
// ~4.65e8, see src/eraShops.ts), dated later by their OSM history
// (data/eraTenants.json) or with a start date after 2016 are probably not
// 2015–2016 places.
const eraTenants=new Set(JSON.parse(readFileSync(new URL('data/eraTenants.json',root),'utf8')).later)
export function later(row){
  const year=parseInt(row.tags.start_date??row.tags.opening_date??'',10)
  if(year>2016)return true
  if(category(row.tags)?.kind!=='sign')return false
  const id=Number(row.id.slice(1))
  return eraTenants.has(row.id)||(row.id[0]==='n'?id>4.6e9:row.id[0]==='w'&&id>4.65e8)
}

function inside(x,z,p){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[u,v]=p[j]
    if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)c=!c
  }
  return c
}
function segment(x,z,[a,b],[u,v]){
  const dx=u-a,dz=v-b,l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/l)):0
  return Math.hypot(x-a-k*dx,z-b-k*dz)
}
const edgeDistance=(x,z,p)=>p.reduce((d,a,i)=>Math.min(d,segment(x,z,a,p[(i+1)%p.length])),Infinity)

class Grid{
  constructor(size){this.size=size;this.cells=new Map()}
  add(value,x0,z0,x1,z1){
    const s=this.size
    for(let i=Math.floor(x0/s);i<=Math.floor(x1/s);i++)for(let j=Math.floor(z0/s);j<=Math.floor(z1/s);j++){
      const k=i*65536+j
      if(!this.cells.has(k))this.cells.set(k,[])
      this.cells.get(k).push(value)
    }
  }
  at(x,z){
    return this.cells.get(Math.floor(x/this.size)*65536+Math.floor(z/this.size))
  }
  near(x,z,r){
    const s=this.size,out=new Set()
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++)
      for(const v of this.cells.get(i*65536+j)??[])out.add(v)
    return out
  }
}
function bbox(p){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(let i=0;i<p.length;i++){
    const x=p[i][0],z=p[i][1]
    if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z
  }
  return [x0,z0,x1,z1]
}
function centre(p){
  let sx=0,sz=0
  for(let i=0;i<p.length;i++){sx+=p[i][0];sz+=p[i][1]}
  return [sx/p.length,sz/p.length]
}

// Corridors in priority order; a point belongs to the first that matches.
export const ZONES=[
  {id:'mayakovsky',name:'Площа Маяковського',at:[1454,457],r:230},
  {id:'sobornyi',name:'Соборний проспект',roads:/^(Соборний проспект|проспект Соборний)$/,r:75},
  {id:'metalurhiv',name:'Проспект Металургів',roads:/^проспект Металургів$/,r:75},
  {id:'shevchenko',name:'Бульвар Шевченка',roads:/^бульвар Шевченка$/,r:75},
  {id:'khortytsia',name:'Хортиця і правий берег',west:-1300},
  {id:'avenues',name:'Інші магістралі',types:/^(trunk|primary|secondary|tertiary)$/,r:60},
  {id:'yards',name:'Бічні вулиці та двори'}
]

// Every numeric literal in src that names a building way marks a bespoke
// treatment: survey profile, landmark renderer, facade or sign override.
// Registries that only add a floor reading, a map label, an era filter or an
// outline fix leave the generic shell and do not count. The inspector
// also lists obscured floors without changing the model.
export const REGISTRIES=new Set(['housingReadings.ts','schoolSites.ts','eraShops.ts','outlines.ts','surveyBuildings.ts'])
function sourceIds(){
  const ids=new Set()
  for(const f of readdirSync(new URL('src/',root)))if(f.endsWith('.ts')&&!REGISTRIES.has(f))
    for(const m of readFileSync(new URL('src/'+f,root),'utf8').matchAll(/\b\d{6,11}\b/g))ids.add(Number(m[0]))
  return ids
}

export async function loadGame(){
  const [{World},{shopfronts},{buildingStyle},{estimatedFloors},{monuments},{profiles},{cafeCatalogue,lateFood,unnamedFood},{isLarge,hipShape},{genericMonuments,excludedMonuments,formOf},{institutions}]=await Promise.all([
    import('../src/geography.ts'),import('../src/storefronts.ts'),import('../src/buildingStyle.ts'),
    import('../src/residential.ts'),import('../src/monumentPlan.ts'),import('../src/profiles.ts'),import('../src/cafeCatalogue.ts'),
    import('../src/massing.ts'),import('../src/genericMonumentPlan.ts'),import('../src/institutionPlan.ts')])
  const read=name=>JSON.parse(readFileSync(new URL('data/'+name+'.json',root),'utf8'))
  const raw=read('city')
  const city=World.storefrontSurvey(raw)
  // Ingest checks compare with city.json before outline fixes drop a shell.
  const rawById=new Map(raw.buildings.map(b=>[b.id,b]))
  const literals=sourceIds()
  const custom=new Set(city.buildings.filter(b=>literals.has(b.id)||b.id>=426020119&&b.id<=426020139).map(b=>b.id))
  for(const p of city.places)if(p.way)custom.add(p.way)
  const depots=new Set(['garage','garages','shed','industrial','warehouse','hut','roof','kiosk'])
  const buildings=city.buildings.map(b=>{
    const style=buildingStyle(b),estimate=estimatedFloors(b)
    const fallback=b.levels??estimate??(b.height?Math.round(b.height/3.2):depots.has(b.type)?1:b.type==='apartments'?5:b.type==='school'?3:2)
    const civic=institutions.get(b)
    // 'massing' = storeys from use and plan depth (massing.ts), a rule rather than evidence.
    // A typical-project storey count (institutionPlan.ts typology) is a rule, not a survey.
    const typology=!!civic&&!style.mass&&!profiles.has(b.id)&&b.levels==null&&estimate==null&&!b.height
    const source=profiles.has(b.id)?'survey':style.mass?'massing':typology?'typology':style.levels!==fallback?'survey':b.levels!=null?'osm':estimate!=null?'housing':b.height?'height':'default'
    const signs=[...shopfronts.get(b)?.values()??[]].flat()
    // Mirrors buildBuildings: roofline() hips a narrow rectangle under five storeys unless a parapet or roof tag owns it.
    const hipped=!b.roof&&!style.flat&&!civic&&!style.small&&style.levels<5&&!!hipShape(b.p)
    return {b,area:ringArea(b.p),levels:style.levels,rise:style.rise,source,depot:depots.has(b.type),large:isLarge(b),hipped,signs,c:centre(b.p),civic}
  })
  const byId=new Map(buildings.map(r=>[r.b.id,r]))
  // A market block mapped as one building is drawn by the hall and rows inside it.
  for(const b of raw.buildings)if(!byId.has(b.id)&&b.amenity==='marketplace'){
    const hall=buildings.filter(r=>inside(r.c[0],r.c[1],b.p)).sort((p,q)=>q.area-p.area)[0]
    if(hall)byId.set(b.id,hall)
  }
  const grid=new Grid(64)
  for(const r of buildings){const [a,b,c,d]=bbox(r.b.p);grid.add(r,a,b,c,d)}
  const signedNodes=new Set(),signedNames=new Set()
  for(const r of buildings)for(const s of r.signs){
    if(s.source?.node)signedNodes.add(s.source.node)
    signedNames.add(s.name)
  }
  const areas=new Grid(128)
  const details=read('details').concat(read('playgrounds').sites)
  for(const a of city.areas){const [x0,z0,x1,z1]=bbox(a.p);areas.add({type:a.type,p:a.p},x0,z0,x1,z1)}
  for(const d of details)if(d.p.length>2&&(d.kind==='playground'||d.kind==='pitch')){const [x0,z0,x1,z1]=bbox(d.p);areas.add({type:d.kind,p:d.p,id:d.id},x0,z0,x1,z1)}
  const detailIds=new Set(details.map(d=>d.id))
  // A street lookup needs named segments. For zone membership, classify
  // roads once and index each segment out to its corridor's exact reach.
  const roads=new Grid(64)
  const corridors=new Map(ZONES.filter(z=>z.roads||z.types).map(z=>[z,new Grid(64)]))
  for(const r of city.roads){
    const zones=[...corridors.keys()].filter(z=>z.roads?z.roads.test(r.name??''):z.types.test(r.type))
    if(!r.name&&!zones.length)continue
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],s={a,b,name:r.name}
      const x0=Math.min(a[0],b[0]),z0=Math.min(a[1],b[1]),x1=Math.max(a[0],b[0]),z1=Math.max(a[1],b[1])
      if(r.name)roads.add(s,x0,z0,x1,z1)
      for(const zone of zones)corridors.get(zone).add(s,x0-zone.r,z0-zone.r,x1+zone.r,z1+zone.r)
    }
  }
  const items=city.items
  const itemNodes=new Set(items.filter(i=>i.node).map(i=>i.node))
  const itemGrid=new Grid(64)
  for(const i of items)itemGrid.add(i,i.p[0],i.p[1],i.p[0],i.p[1])
  return {city,bounds:city.bounds,buildings,byId,rawById,grid,custom,signedNodes,signedNames,areas,detailIds,roads,corridors,itemNodes,itemGrid,
    monuments:monuments.map(m=>({node:m.node,p:m.p})),places:city.places,
    // Archetype plinths, and ingested points left out of the 2015–2016 city.
    generic:new Map(genericMonuments.map(m=>[m.node,formOf(m)])),excludedMonuments:new Map(excludedMonuments.map(m=>[m.node,m])),
    // Dated venues with a bespoke front, and food points whose name (or venue) is later.
    catalogued:new Set(cafeCatalogue.map(c=>c.node).filter(Boolean)),lateFood:new Set([...lateFood,...unnamedFood])}
}

function host(game,x,z,r=2.5){
  let best,bestD=Infinity
  for(const h of game.grid.near(x,z,r)){
    const d=inside(x,z,h.b.p)?0:edgeDistance(x,z,h.b.p)
    if(d<=r&&(d<bestD||d===bestD&&h.area>best.area)){best=h;bestD=d}
  }
  return best
}
function areaAt(game,x,z,types){
  for(const a of game.areas.near(x,z,0))if(types.includes(a.type)&&inside(x,z,a.p))return a
}

// Status of a mapped building volume as a player would see it.
export function buildingStatus(game,h){
  if(game.custom.has(h.b.id))return 'custom'
  if(isFlattened(h))return 'flattened'
  // The public-building archetype (institution.ts) or the school wall rules.
  if(h.civic||h.b.type==='school')return 'typed'
  return 'generic'
}
// The Gymnasium №50 pattern: a large non-utility footprint whose storeys
// come from a default or a single tagged level, drawn as a 1–2 storey box.
// A use/depth rule counts only if its walls clear two ordinary storeys,
// or one hall storey (4.5 m and more) for a supermarket or market hall.
export function isFlattened(h){
  if(h.depot||h.area<350)return false
  if(h.source==='massing')return h.levels===1?h.rise<4.5:h.levels*h.rise<7
  return h.levels<=2&&(h.source==='default'||h.source==='osm'&&h.levels<=1)
}

export function zoneOf(game,x,z){
  for(const zone of ZONES){
    if(zone.at&&Math.hypot(x-zone.at[0],z-zone.at[1])<=zone.r)return zone.id
    if(zone.west!==undefined&&x<zone.west)return zone.id
    const nearby=game.corridors.get(zone)?.at(x,z)
    if(nearby?.some(s=>segment(x,z,s.a,s.b)<=zone.r))return zone.id
    if(!zone.at&&!zone.roads&&!zone.types&&zone.west===undefined)return zone.id
  }
}
function street(game,row){
  if(row.tags['addr:street'])return row.tags['addr:street']+(row.tags['addr:housenumber']?', '+row.tags['addr:housenumber']:'')
  let best,d=120
  for(const s of game.roads.near(row.x,row.z,d))if(s.name){const e=segment(row.x,row.z,s.a,s.b);if(e<d){d=e;best=s.name}}
  return best??''
}

export function classify(game,row){
  const c=category(row.tags),kept=ingested(row),id=Number(row.id.slice(1))
  const out={id:row.id,group:c.group,cat:c.cat,kind:c.kind,name:row.tags.name??row.tags['name:uk']??'',x:row.x,z:row.z,ingest:kept??'dropped',
    // The cafe catalogue dates its venues; that outranks the node-id heuristic.
    later:row.id[0]==='n'&&game.catalogued.has(id)?false:later(row)||row.id[0]==='n'&&game.lateFood.has(id)}
  const set=(status,reason,h)=>Object.assign(out,{status,reason},h?{building:h.b.id,type:h.b.type,levels:h.levels,levelSource:h.source,area:Math.round(h.area)}:{})
  // The feature is itself a mapped building.
  if(row.id[0]!=='n'&&kept==='building'){
    const h=game.byId.get(id)
    if(!h)return set('missing','building way not in city.json (clipped or re-mapped)')
    if(c.kind==='sign'&&!game.custom.has(id))return h.signs.length?set('typed','signed building',h):set('missing','building drawn, tenant unsigned',h)
    const lost=row.tags.amenity&&row.tags.building!==row.tags.amenity&&h.b.amenity!==row.tags.amenity
    return set(buildingStatus(game,h),lost?'amenity='+row.tags.amenity+' dropped from building':h.civic?h.civic.kind+' archetype':'',h)
  }
  // A site polygon (campus, hospital grounds) without a building tag: judge its main building.
  if(row.ring&&(c.kind==='building'||c.kind==='sign')){
    const [x0,z0,x1,z1]=bbox(row.ring)
    const within=[...game.grid.near((x0+x1)/2,(z0+z1)/2,Math.max(x1-x0,z1-z0)/2)].filter(h=>inside(h.c[0],h.c[1],row.ring)&&!h.depot)
    if(!within.length)return set('missing','site polygon dropped, no building inside')
    const main=within.find(h=>game.custom.has(h.b.id))??within.sort((a,b)=>b.area-a.area)[0]
    if(c.kind==='sign')return main.signs.length?set('typed','signed site',main):set('missing','site dropped, tenant unsigned',main)
    return set(buildingStatus(game,main),kept==='campus'?'campus kept; main block judged':'site polygon dropped at ingest; main block judged',main)
  }
  if(c.kind==='sign'){
    const h=host(game,row.x,row.z,9)
    if(row.id[0]==='n'&&game.catalogued.has(id))return set('custom','dated cafe catalogue',h)
    if(game.signedNodes.has(id)||row.tags.name&&game.signedNames.has(row.tags.name)&&h?.signs.some(s=>s.name===row.tags.name))return set('typed','storefront sign',h)
    if(h&&game.custom.has(h.b.id))return set('custom','landmark owns signage',h)
    if(!kept)return set('missing',row.tags.name?'dropped at ingest: '+c.key+'='+c.cat+' not kept':'dropped at ingest: unnamed',h)
    if(out.later)return set('missing','ingested, hidden as post-2016 tenant',h)
    return set('missing',h?'ingested, no wall match':'ingested, no host building',h)
  }
  if(c.kind==='building'){
    // Station nodes sit on the tracks; look for the passenger building nearby.
    const hall=c.cat==='station'&&[...game.grid.near(row.x,row.z,80)].find(h=>h.b.type==='train_station'||game.custom.has(h.b.id)&&edgeDistance(row.x,row.z,h.b.p)<80)
    const h=hall||host(game,row.x,row.z)
    if(!h)return set('missing','no building at point')
    return set(buildingStatus(game,h),'POI node dropped; host building judged',h)
  }
  if(c.kind==='object'){
    if(c.cat==='monument'||c.cat==='memorial'||c.cat==='attraction'){
      if(game.monuments.some(m=>m.node===id||Math.hypot(m.p[0]-row.x,m.p[1]-row.z)<12))return set('custom','monumentPlan sculpture')
      if(row.id[0]==='n'&&game.generic.has(id))return set('typed','generic '+game.generic.get(id)+' plinth')
      const gone=row.id[0]==='n'&&game.excludedMonuments.get(id)
      if(gone){out.later||=!!gone.late;return set('missing','excluded: '+gone.reason)}
      const h=host(game,row.x,row.z,1)
      if(h&&game.custom.has(h.b.id))return set('custom','inside landmark',h)
      if(game.places.some(p=>!p.way&&Math.hypot(p.p[0]-row.x,p.p[1]-row.z)<40))return set('custom','landmark place')
      if(h)return set(buildingStatus(game,h),'building at point',h)
      return set('missing',kept?'ingested as item, no renderer':'dropped at ingest')
    }
    if(c.cat==='fountain'){
      if(kept==='area:water')return set('typed','drawn as a water basin')
      for(const i of game.itemGrid.near(row.x,row.z,15))if(i.type==='fountain'&&Math.hypot(i.p[0]-row.x,i.p[1]-row.z)<15)return set('typed','generic fountain')
      return set('missing','no fountain item')
    }
    for(const i of game.itemGrid.near(row.x,row.z,30))if(i.type==='bus_stop'&&Math.hypot(i.p[0]-row.x,i.p[1]-row.z)<30)return set('typed','shares a bus stop')
    return set('missing','tram_stop not ingested')
  }
  // ground
  if(game.detailIds.has('osm/'+row.id))return set('typed','supplementary survey')
  const types=c.cat==='park'?['park','wood','grass']:c.cat==='marketplace'?['pedestrian','parking']:['pitch','playground']
  if(game.places.some(p=>!p.way&&Math.hypot(p.p[0]-row.x,p.p[1]-row.z)<60)||c.cat==='stadium'&&host(game,row.x,row.z,0)&&game.custom.has(host(game,row.x,row.z,0).b.id))return set('custom','landmark place')
  if(areaAt(game,row.x,row.z,types))return set('typed','ground area')
  if(c.cat==='marketplace'){const h=host(game,row.x,row.z,5);if(h)return set(buildingStatus(game,h),'market hall',h)}
  return set('missing',kept?'area kept, centre outside it':'dropped at ingest')
}

const STATUSES=['custom','typed','generic','flattened','missing']
function tally(rows){
  const t={total:rows.length,...Object.fromEntries(STATUSES.map(s=>[s,0])),later:0}
  for(const r of rows){t[r.status]++;if(r.later&&r.status==='missing')t.later++}
  return t
}

export function audit(game,snapshot,{top=15}={}){
  const [x0,z0,x1,z1]=game.bounds
  const features=snapshot.filter(r=>r.x>x0&&r.x<x1&&r.z>z0&&r.z<z1).map(r=>{
    const out=classify(game,r)
    out.zone=zoneOf(game,r.x,r.z)
    out.street=street(game,r)
    return out
  })
  // A school is often a campus, a building=school way and a node. Count one
  // place per category and drawn building; prefer the named feature.
  const places=new Map()
  for(const r of [...features].sort((a,b)=>Number(!a.name)-Number(!b.name))){
    const key=r.building&&r.kind!=='sign'?r.cat+'/'+r.building:r.id
    if(places.has(key))r.dupOf=places.get(key).id
    else places.set(key,r)
  }
  const rows=[...places.values()]
  const categories=[]
  for(const group of GROUPS){
    const cats=[...new Set(rows.filter(r=>r.group===group).map(r=>r.cat))]
    for(const cat of cats.sort())categories.push({group,cat,...tally(rows.filter(r=>r.group===group&&r.cat===cat))})
  }
  const groups=GROUPS.map(group=>({group,...tally(rows.filter(r=>r.group===group))}))
  // Pipeline: what each stage loses.
  const dropped=snapshot.filter(r=>!ingested(r))
  const pipeline={
    snapshot:snapshot.length,
    droppedAtIngest:dropped.length,
    droppedNodes:dropped.filter(r=>r.id[0]==='n').length,
    droppedUnnamedTenants:dropped.filter(r=>r.id[0]==='n'&&category(r.tags).kind==='sign'&&!r.tags.name).length,
    droppedNamedNonShop:dropped.filter(r=>r.id[0]==='n'&&r.tags.name).length,
    droppedSitePolygons:dropped.filter(r=>r.id[0]!=='n').length,
    // data/prepare.py keeps amenity and tourism on building outlines.
    amenityOnBuilding:snapshot.filter(r=>r.id[0]!=='n'&&r.tags.amenity&&ingested(r)==='building').length,
    amenityOnBuildingLost:snapshot.filter(r=>r.id[0]!=='n'&&r.tags.amenity&&ingested(r)==='building'&&game.rawById.get(Number(r.id.slice(1)))?.amenity!==r.tags.amenity).length,
    campusesKept:game.city.campuses?.length??0,
    amenityBuildings:game.city.buildings.filter(b=>b.amenity).length,
    archetypes:game.buildings.filter(h=>h.civic).length,
    monumentItems:game.city.items.filter(i=>i.type==='monument').length,
    monumentsDrawn:game.monuments.length+game.generic.size,
    signsDrawn:game.buildings.reduce((s,h)=>s+h.signs.length,0),
    namedShopItems:game.city.items.filter(i=>i.type==='shop').length
  }
  // Buildings: floor evidence and the flattened footprints.
  const big=game.buildings.filter(h=>h.area>=350&&!h.depot)
  const floors={buildings:game.buildings.length,large:big.length,
    ...Object.fromEntries(['survey','osm','housing','height','massing','typology','default'].map(s=>[s,game.buildings.filter(h=>h.source===s).length])),
    // Large public, commercial and unknown-use footprints still under a hipped residential roof.
    hippedLarge:game.buildings.filter(h=>h.large&&h.hipped).length,
    flatLarge:game.buildings.filter(h=>h.large&&!h.hipped&&!h.b.roof).length,
    flattened:game.buildings.filter(isFlattened).length,
    flattenedDefault:game.buildings.filter(h=>isFlattened(h)&&h.source==='default').length,
    flattenedOneLevel:game.buildings.filter(h=>isFlattened(h)&&h.source==='osm').length,
    oneStoreyLarge:big.filter(h=>h.levels<=1).length}
  // Which notable sites contain each flattened block (Gymnasium №50 had a school campus around it).
  const sites=features.filter(r=>r.building).reduce((m,r)=>m.set(r.building,[...m.get(r.building)??[],r]),new Map())
  const flat=game.buildings.filter(h=>isFlattened(h)&&!game.custom.has(h.b.id)).map(h=>{
    const uses=sites.get(h.b.id)??[]
    const civic=uses.some(r=>r.kind==='building'&&r.group!=='commerce')
    const label=uses.find(r=>r.name)?.name??h.b.name??''
    const row={id:h.b.id,area:Math.round(h.area),type:h.b.type,levels:h.levels,levelSource:h.source,name:label,
      uses:[...new Set(uses.map(r=>r.cat))],x:Math.round(h.c[0]),z:Math.round(h.c[1]),zone:zoneOf(game,...h.c),
      street:street(game,{tags:{},x:h.c[0],z:h.c[1]})}
    // Cap the area so plant halls do not bury a named school or hospital block.
    return {...row,civic,score:Math.min(h.area,5000)*(1+(civic?3:0)+(row.name?1:0)+(row.zone!=='yards'?1:0))}
  }).sort((a,b)=>b.score-a.score)
  const rank={culture:3,education:3,healthcare:3,commerce:2,transit:2,parks:1}
  const seen=new Set()
  const unmodeled=rows.filter(r=>r.kind==='building'&&r.name&&(r.status==='generic'||r.status==='flattened'||r.status==='missing')&&!r.later)
    .sort((a,b)=>rank[b.group]-rank[a.group]||(b.area??0)-(a.area??0))
    // One row per drawn building: a campus, its block and a POI node often name the same volume.
    .filter(r=>!r.building||!seen.has(r.building)&&seen.add(r.building))
  // Run the road proximity search once per building, preserving source order within each zone.
  const byZone=Map.groupBy(game.buildings,h=>zoneOf(game,...h.c))
  const zones=ZONES.map(zone=>{
    const z=rows.filter(r=>r.zone===zone.id),hs=byZone.get(zone.id)??[]
    const t=tally(z)
    // era: the same share among places not hidden as post-2016 tenants.
    return {zone:zone.id,name:zone.name,...t,score:t.total?Math.round(100*(t.custom+t.typed)/t.total):0,
      era:t.total>t.later?Math.round(100*(t.custom+t.typed)/(t.total-t.later)):0,
      buildings:hs.length,bespoke:hs.filter(h=>game.custom.has(h.b.id)).length,
      evidenceFloors:hs.length?Math.round(100*hs.filter(h=>h.source!=='default'&&h.source!=='massing').length/hs.length):0,
      flatBuildings:hs.filter(h=>isFlattened(h)&&!game.custom.has(h.b.id)).length}
  })
  // What each systemic pass would close at once (places, not OSM features).
  const count=f=>rows.filter(f).length
  const memorial=r=>r.cat==='memorial'||r.cat==='monument'
  const passes=[
    {id:'floors',title:'Evidence-based storeys and flat roofs for large non-utility footprints',
      places:count(r=>r.status==='flattened'),buildings:flat.length},
    {id:'institutions',title:'Keep site polygons and amenity tags; school/kindergarten/clinic/hospital archetype',
      places:count(r=>r.kind==='building'&&(r.group==='education'||r.group==='healthcare')&&(r.status==='generic'||r.status==='flattened'))},
    {id:'signs',title:'Keep unnamed and bar/pub/post/dentist tenants and amenity-tagged outlines as signs',
      places:count(r=>r.kind==='sign'&&r.status==='missing'&&!r.later)},
    {id:'monuments',title:'Generic plinth/stele/bust renderer for ingested monument items',
      places:count(r=>memorial(r)&&r.status==='missing'&&!r.later),ingested:count(r=>memorial(r)&&r.status==='missing'&&!r.later&&r.ingest.startsWith('item'))},
    {id:'transit',title:'Tram stops, stadium stands and market stalls',
      places:count(r=>['tram_stop','stadium','sports_centre','marketplace'].includes(r.cat)&&r.status==='missing')}
  ]
  return {bounds:game.bounds,places:rows.length,passes,duplicates:features.length-rows.length,pipeline,floors,groups,categories,flattened:flat.slice(0,top),flattenedTotal:flat.length,
    unmodeled:unmodeled.slice(0,top),unmodeledTotal:unmodeled.length,zones,features}
}

export function snapshotDiff(before,after){
  const a=new Set(before.map(r=>r.id)),b=new Set(after.map(r=>r.id))
  return {added:after.filter(r=>!a.has(r.id)).map(r=>r.id),removed:before.filter(r=>!b.has(r.id)).map(r=>r.id)}
}

async function overpass(bounds){
  const data='data='+encodeURIComponent(overpassQuery(bounds))
  let last
  // Each endpoint gets a second try: the main instance answers 502 under load.
  for(const url of ENDPOINTS.flatMap(u=>[u,u])){
    try{
      if(last)await new Promise(r=>setTimeout(r,5000))
      const res=await fetch(url,{method:'POST',body:data,signal:AbortSignal.timeout(200000),
        headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'zp-gap-audit/1.0','Accept':'application/json'}})
      if(!res.ok)throw Error(url+' HTTP '+res.status)
      return {url,rows:normalize(await res.json())}
    }catch(e){last=e;console.error('Overpass failed:',e.message)}
  }
  throw last
}

const pad=(s,n)=>String(s).padEnd(n),num=(s,n)=>String(s).padStart(n)
const place=r=>`${r.street||'—'} (${Math.round(r.x)},${Math.round(r.z)})`
function print(report,{source,diff}){
  const L=[]
  const p=report.pipeline,f=report.floors
  L.push(`ZP gap audit — ${source}; bounds x ${report.bounds[0]}..${report.bounds[2]}, z ${report.bounds[1]}..${report.bounds[3]} m`)
  if(diff)L.push(`Snapshot drift: +${diff.added.length} / -${diff.removed.length} OSM features since qa/gapAuditOsm.json`)
  L.push('',`Places: ${report.places} after merging ${report.duplicates} campus/building/node duplicates.`)
  L.push(`Pipeline: ${p.droppedAtIngest}/${p.snapshot} notable OSM features dropped by data/prepare.py `+
    `(${p.droppedUnnamedTenants} unnamed tenants, ${p.droppedNamedNonShop} named nodes of unkept amenities, ${p.droppedSitePolygons} site polygons); `+
    `${p.amenityOnBuilding} buildings keep their amenity tag (${p.amenityOnBuildingLost} lose it); ${p.campusesKept} campus polygons and ${p.amenityBuildings} amenity-tagged buildings kept; `+
    `${p.archetypes} buildings drawn with the public-building archetype; monuments drawn ${p.monumentsDrawn}/${p.monumentItems} items; `+
    `signs drawn ${p.signsDrawn} from ${p.namedShopItems} named shop items.`)
  L.push(`Floors: ${f.buildings} buildings — survey ${f.survey}, OSM levels ${f.osm}, housing register ${f.housing}, height ${f.height}, use/depth rule ${f.massing}, typology ${f.typology}, default ${f.default}. `+
    `Large (≥350 m², non-utility) ${f.large}; flattened ${f.flattened} (default 2 storeys ${f.flattenedDefault}, tagged 1 level ${f.flattenedOneLevel}); `+
    `large non-residential under a hipped roof ${f.hippedLarge}.`)
  L.push('','1. Summary by category (custom = bespoke model, typed = archetype/sign/ground layer, generic = plain box, flattened = 1–2 storey default or a low use rule, later = missing but probably post-2016)')
  L.push(pad('group/category',30)+['total','custom','typed','generic','flat','missing','later'].map(h=>num(h,8)).join(''))
  for(const g of report.groups){
    L.push(pad(g.group.toUpperCase(),30)+[g.total,g.custom,g.typed,g.generic,g.flattened,g.missing,g.later].map(v=>num(v,8)).join(''))
    for(const c of report.categories.filter(c=>c.group===g.group))
      L.push(pad('  '+c.cat,30)+[c.total,c.custom,c.typed,c.generic,c.flattened,c.missing,c.later].map(v=>num(v,8)).join(''))
  }
  L.push('',`2. Top flattened big buildings (${report.flattenedTotal} not bespoke; ranked by area × civic/named/corridor weight)`)
  for(const r of report.flattened)
    L.push(`  w${r.id} ${num(r.area,6)} m² ${pad(r.type,10)} ${r.levels} fl (${r.levelSource}) ${pad(r.zone,11)} ${r.name?'«'+r.name+'» ':''}${r.uses.length?'['+r.uses.join(',')+'] ':''}${r.street} (${r.x},${r.z})`)
  L.push('',`3. Top unmodeled named civic/school/health/culture/commerce buildings (${report.unmodeledTotal})`)
  for(const r of report.unmodeled)
    L.push(`  ${pad(r.id,12)} ${pad(r.status,9)} ${pad(r.cat,16)} «${r.name}» ${r.building?`w${r.building} ${r.type} ${r.levels} fl ${r.area} m² `:''}${place(r)}`)
  L.push('','4. Coverage by corridor / zone (score = custom+typed share of notable features; era = the same without post-2016 tenants)')
  L.push(pad('zone',26)+['score%','era%','feat','custom','typed','generic','flat','missing','bldgs','bespoke','floors%','flatB'].map(h=>num(h,8)).join(''))
  for(const z of report.zones)
    L.push(pad(z.name,26)+[z.score,z.era,z.total,z.custom,z.typed,z.generic,z.flattened,z.missing,z.buildings,z.bespoke,z.evidenceFloors,z.flatBuildings].map(v=>num(v,8)).join(''))
  L.push('','5. Systemic passes and the places each would close')
  for(const p of report.passes)L.push(`  ${pad(p.id,13)}${num(p.places,5)}  ${p.title}${p.buildings?` (${p.buildings} buildings)`:''}${p.ingested!==undefined?` (${p.ingested} already ingested)`:''}`)
  return L.join('\n')
}

async function main(argv){
  const json=argv.includes('--json'),live=argv.some(a=>a.startsWith('--overpass'))
  const top=Number(argv[argv.indexOf('--top')+1])||15
  const t0=performance.now()
  const game=await loadGame()
  const bundled=existsSync(snapshotUrl)?JSON.parse(readFileSync(snapshotUrl,'utf8')):{timestamp:'none',features:[]}
  let rows=bundled.features,source=`snapshot ${bundled.timestamp}`,diff
  if(live){
    // --overpass-file replays a saved Overpass JSON response.
    const file=argv.includes('--overpass-file')?argv[argv.indexOf('--overpass-file')+1]:undefined
    const got=file?{url:file,rows:normalize(JSON.parse(readFileSync(file,'utf8')))}:await overpass(game.bounds)
    rows=got.rows;diff=snapshotDiff(bundled.features,rows);source=`live ${got.url}`
    if(argv.includes('--write-snapshot')){
      writeFileSync(snapshotUrl,JSON.stringify({timestamp:new Date().toISOString(),source:got.url,query:overpassQuery(game.bounds),features:rows})+'\n')
      console.error(`Wrote ${rows.length} features to qa/gapAuditOsm.json`)
    }
  }
  const report=audit(game,rows,{top})
  if(json)process.stdout.write(JSON.stringify({source,diff,ms:Math.round(performance.now()-t0),...report},null,1)+'\n')
  else console.log(print(report,{source,diff})+`\n\n${Math.round(performance.now()-t0)} ms`)
}

if(import.meta.main)await main(process.argv.slice(2))
