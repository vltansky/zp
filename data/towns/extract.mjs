// Town map from dated OpenStreetMap extracts, in the shape of data/city.json.
//   node data/towns/extract.mjs <town> <osm.json> <water.json> <height tile folder>
// Both extracts are Overpass `out body geom` answers at 2016-08-01. The tag
// rules follow data/prepare.py; docs/towns.md lists the sources.
import {readFileSync,writeFileSync} from 'node:fs'
import {area,clipLine,clipRing,inside,joinRings,thin,thinRing} from './outline.mjs'
import {pool,terrain} from './elevation.mjs'

const [,,town,osmFile,waterFile,tiles]=process.argv
const spec=JSON.parse(readFileSync(new URL('towns.json',import.meta.url),'utf8'))[town]
if(!spec||!tiles)throw Error('Usage: extract.mjs <town> <osm.json> <water.json> <height tiles>')
const publicNames=JSON.parse(readFileSync(new URL('../publicNames.json',import.meta.url),'utf8'))

// All towns share one world with Запоріжжя. Their slots lie east of its edge, so
// no position matches a hand-made correction there, and the 12 km between them
// hides each from the next. The real 70-300 km would cost Float32 its millimetres.
const [centreX,centreZ]=spec.at
const [south,west,north,east]=spec.bbox
const lat0=(south+north)/2,lon0=(west+east)/2
const SOUTH=111180,EAST=111320*Math.cos(lat0*Math.PI/180)
const round=v=>Math.round(v*100)/100
const xy=(lat,lon)=>[round(centreX+(lon-lon0)*EAST),round(centreZ+(lat0-lat)*SOUTH)]
const line=g=>g.filter(Boolean).map(p=>xy(p.lat,p.lon))
const [left,top]=xy(north,west),[right,bottom]=xy(south,east)
const bounds=[left,top,right,bottom].map(Math.round)

const WIDTH={motorway:8,trunk:10,primary:11,secondary:8,tertiary:7,residential:5.8,unclassified:5.8,service:3.8,living_street:4,track:3,road:5,pedestrian:4,footway:1.8,path:1.35,steps:2,cycleway:2,tram:2.65,rail:2.9}
const numeric=v=>{const m=v?.trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:m|м)?$/);return m?Number(m[1].replace(',','.')):undefined}
const optional=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v&&(!Array.isArray(v)||v.length)))
const name=t=>t.name in publicNames?publicNames[t.name]:t.name
// Streets and institutions carry their Ukrainian name. A name that exists only in Russian is left out: shops keep their own signs.
const official=t=>{
  const named=t.name in publicNames?publicNames[t.name]:t['name:uk']??t.name
  return /[ыэёъ]/i.test(named??'')?undefined:named
}
const TENANTS=new Set(['cafe','pharmacy','restaurant','fast_food','bank','bar','pub','post_office','dentist','doctors','cinema','ice_cream'])
const UNNAMED=new Set(['cafe','pharmacy','restaurant','fast_food','bank','bar','pub','post_office','dentist'])
const CAMPUS={amenity:['school','kindergarten','hospital','clinic','university','college','marketplace'],leisure:['stadium','sports_centre'],railway:['station']}

function itemType(t){
  if(t.natural==='tree')return 'tree'
  if(['bus_stop','crossing','street_lamp'].includes(t.highway))return t.highway
  if(['bench','fountain','clock'].includes(t.amenity))return t.amenity
  if(['monument','memorial'].includes(t.historic))return 'monument'
  if(t.name&&(t.shop||TENANTS.has(t.amenity)||t.tourism==='hotel')||UNNAMED.has(t.amenity))return 'shop'
  if(t.tourism==='attraction'&&t.name)return 'attraction'
}
function areaType(t){
  const {natural:n,landuse:lu,leisure}=t
  if(n==='water'||['reservoir','basin'].includes(lu)||t.waterway==='riverbank')return 'water'
  if(lu==='flowerbed')return 'flowerbed'
  if(n==='wood'||lu==='forest')return 'wood'
  if(['park','garden','nature_reserve'].includes(leisure))return 'park'
  if(['grassland','scrub','heath'].includes(n)||['grass','meadow','village_green','recreation_ground'].includes(lu))return 'grass'
  if(['sand','beach'].includes(n))return 'sand'
  if(['pitch','playground'].includes(leisure))return 'pitch'
  if(t.amenity==='parking'&&!['underground','multi-storey'].includes(t.parking))return 'parking'
  if(t.highway==='pedestrian'&&t.area==='yes'||t.place==='square')return 'pedestrian'
}
function itemExtra(type,t,id){
  const flags=keys=>Object.fromEntries(keys.filter(k=>['yes','no'].includes(t[k])).map(k=>[k,t[k]==='yes']))
  if(type==='crossing')return optional({node:id,crossing:t.crossing})
  if(type==='bench'){const seat=flags(['backrest','armrest','bin']);return {node:id,...Object.keys(seat).length?{seat}:{}}}
  if(type==='bus_stop')return {node:id,stop:flags(['shelter','bench','bin','trolleybus','lit'])}
  if(type==='shop')return {node:id,retail:t.shop??t.amenity??t.tourism}
  return type==='attraction'?{node:id}:{}
}

const elements=new Map()
for(const file of [osmFile,waterFile])for(const e of JSON.parse(readFileSync(file,'utf8')).elements)elements.set(e.type+e.id,e)
const roads=[],items=[],buildings=[],areas=[],campuses=[],rivers=[],uses=new Map()
for(const e of elements.values())if(e.type==='way'&&(e.tags?.highway||e.tags?.railway))for(const p of line(e.geometry))uses.set(p+'',(uses.get(p+'')??0)+1)
const shared=p=>uses.get(p+'')>1

// One polygon per outer ring, each with the inner rings that lie in it.
function polygons(e){
  if(e.type==='way'){
    const p=line(e.geometry),closed=p.length>3&&p[0]+''===p.at(-1)+''
    return closed?[{p:p.slice(0,-1),holes:[]}]:[]
  }
  const ways=role=>e.members.filter(m=>m.type==='way'&&m.geometry&&(m.role||'outer')===role).map(m=>line(m.geometry))
  const {rings,open}=joinRings(ways('outer')),inner=joinRings(ways('inner')).rings
  if(open.length)console.log(`relation ${e.id} ${e.tags.name??''}: ${open.length} open outer chains skipped`)
  return rings.map(p=>({p,holes:inner.filter(h=>inside(h[0],p))}))
}
const near=p=>p.some(([x,z])=>x>left&&x<right&&z>top&&z<bottom)
const edge=[left-200,top-200,right+200,bottom+200]
function crop({p,holes},tolerance){
  const cut=clipRing(p,edge)
  if(cut.length<3||Math.abs(area(cut))<2)return
  const tidy=r=>{const q=thinRing(r,tolerance).map(c=>c.map(round));return area(q)<0?q.reverse():q}
  return {p:tidy(cut),holes:holes.map(h=>clipRing(h,edge)).filter(h=>h.length>2&&Math.abs(area(h))>2).map(tidy)}
}

function road(e,t,type){
  const back=t.oneway==='-1',one=['yes','-1','1'].includes(t.oneway)||t.junction==='roundabout'
  const lanes=numeric(t.lanes),tagged=numeric(t.width)
  let w=tagged??(lanes?Math.max(3.3,lanes*3.35):one&&['primary','secondary','tertiary','trunk'].includes(type)?7:WIDTH[type]??4.5)
  if(t.service==='driveway')w=Math.min(3.2,w)
  const both=t['trolley_wire:forward']==='yes'&&t['trolley_wire:backward']==='yes'
  const trolley=t.trolley_wire==='yes'?one?'forward':'both':both?'both':undefined
  const side={left:back?'right':'left',right:back?'left':'right',both:'both',no:'no'}[t.sidewalk]
  const walk=['sidewalk','crossing'].includes(t.footway)
  const extra=optional({name:official(t),lanes,surface:t.surface,oneway:one,bridge:(t.bridge??'no')!=='no',trolley,footway:walk?t.footway:'',sidewalk:side,widthTagged:walk&&tagged>0,...type==='tram'?{gauge:/^\d+$/.test(t.gauge)?Number(t.gauge):0,tramPower:t.electrified,yard:t.service==='yard'}:{}})
  for(const part of clipLine(line(e.geometry),[left,top,right,bottom])){
    const p=thin(part,.18,shared).map(c=>c.map(round)).filter((c,i,all)=>!i||c+''!==all[i-1]+'')
    if(p.length>1)roads.push({id:e.id,p:back?p.reverse():p,type,w:round(Math.min(w,40)),...extra})
  }
}

for(const e of elements.values()){
  const t=e.tags
  if(!t)continue
  if(e.type==='node'){
    const p=xy(e.lat,e.lon),type=itemType(t)
    if(type&&near([p]))items.push({type,p,...optional({name:name(t)}),...itemExtra(type,t,e.id)})
    continue
  }
  const type=['tram','rail'].includes(t.railway)?t.railway:t.highway??''
  if(e.type==='way'&&(type in WIDTH||type.endsWith('_link'))&&t.area!=='yes'&&t.tunnel!=='yes')road(e,t,type)
  const b=t.building,kind=areaType(t)
  const site=b?undefined:Object.entries(CAMPUS).find(([k,v])=>v.includes(t[k]))?.[0]
  if(!b&&!kind&&!site&&t.amenity!=='fountain')continue
  for(const shape of polygons(e)){
    if(b){
      if(!near(shape.p)||['no','roof','construction','ruins','greenhouse','bridge'].includes(b))continue
      const cut=crop(shape,.075)
      if(cut)buildings.push({id:e.id,p:cut.p,type:b,...optional({number:t['addr:housenumber'],levels:numeric(t['building:levels']),height:numeric(t.height),name:official(t),roof:t['roof:shape'],material:t['building:material'],colour:t['building:colour'],shop:t.shop,amenity:t.amenity,tourism:t.tourism,startDate:t.start_date,roofLevels:numeric(t['roof:levels'])})})
      continue
    }
    const cut=crop(shape,kind==='water'?.45:.25)
    if(!cut)continue
    if(site&&near(cut.p))campuses.push({id:e.type[0]+e.id,type:t[site],p:cut.p,...optional({name:official(t)})})
    if(kind){
      const a={type:kind,p:cut.p,...optional({holes:cut.holes,id:kind==='flowerbed'?e.id:0})}
      areas.push(a)
      if(t.waterway==='riverbank'||kind==='water'&&Math.abs(area(cut.p))>60000)rivers.push(a)
    }else if(t.amenity==='fountain'&&near(shape.p)){
      const c=shape.p.reduce((s,p)=>[s[0]+p[0]/shape.p.length,s[1]+p[1]/shape.p.length],[0,0]).map(round)
      items.push({type:'fountain',p:c,basin:{[e.type]:e.id,ring:shape.p}})
    }
  }
}
// The sea lies to the right of a coastline. Every mapped coast here faces
// south, so its chain closes far below the map.
const coast=joinRings([...elements.values()].filter(e=>e.tags?.natural==='coastline').map(e=>line(e.geometry)))
for(const c of coast.open){
  const deep=bottom+20000,cut=crop({p:[...c,[c.at(-1)[0],deep],[c[0][0],deep]],holes:[]},.45)
  if(cut){const a={type:'water',p:cut.p};areas.push(a);rivers.push(a)}
}

const lanes=roads.filter(r=>!['path','footway','rail','tram','steps','cycleway','pedestrian'].includes(r.type))
for(const i of items)if(i.type==='crossing'){
  let best=Infinity
  for(const {p} of lanes)for(let k=1;k<p.length;k++){
    const [a,b]=[p[k-1],p[k]],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((i.p[0]-a[0])*dx+(i.p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
    const d=Math.hypot(i.p[0]-a[0]-dx*t,i.p[1]-a[1]-dz*t)
    if(d<best){best=d;i.angle=Math.round(Math.atan2(dz,dx)*1e4)/1e4}
  }
}

const ground=await terrain(tiles,bounds,(x,z)=>[lon0+(x-centreX)/EAST,lat0-(z-centreZ)/SOUTH])
const river=rivers.length?pool(ground,rivers,[bounds[0]-256,bounds[1]-256,bounds[2]+256,bounds[3]+256],spec.level):undefined
// Every town stands on the tailwater level of Запоріжжя: the shared horizon
// stores heights up to 127 m, and Харків lies at 100-200 m above the sea.
const TAILWATER=14.5,shift=TAILWATER-(river?.levels[0]??Math.min(...ground.h))
if(river)river.levels=[TAILWATER,TAILWATER]
ground.h=ground.h.map(h=>Math.round((h+shift)*10)/10)
const place=(id,title,p,target)=>({id,name:title,current:title,p,target,note:''})
const centre=xy(...spec.centre),turn=spec.heading*Math.PI/180
const places=[place('centre',`${spec.name}, центр`,centre,[round(centre[0]+50*Math.sin(turn)),round(centre[1]-50*Math.cos(turn))]),
  // The player arrives on the square and looks at the front of the station.
  place('station',`Вокзал ${spec.name}`,xy(...spec.forecourt),xy(...spec.station))]
writeFileSync(new URL(`${town}.json`,import.meta.url),JSON.stringify({town,roads,items,buildings,areas,campuses,places,bounds,terrain:ground,...river?{river}:{}})+'\n')
const count=list=>Object.entries(list.reduce((n,o)=>({...n,[o.type]:(n[o.type]??0)+1}),{})).map(e=>e.join(' ')).join(', ')
console.log(`${town}: ${roads.length} roads, ${buildings.length} buildings; ${count(items)}; ${count(areas)}; level ${river?.levels[0]}, ground ${Math.min(...ground.h)}..${Math.max(...ground.h)}`)
