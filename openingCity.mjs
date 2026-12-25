import {destination} from './src/blockLayout.ts'
import {gunzipSync,gzipSync} from 'node:zlib'

const pack=value=>gzipSync(JSON.stringify(value))
const directions=['west','north','east','south']
const drive=230,margin=260

// Keep outlines intact, including a long road whose endpoints straddle
// the centre. A corner lives in one strip only. To reach that corner both
// its X and Z limits must be open, so either strip can own the feature.
function strip(points,x,z){
  const r=drive+margin
  if(points.every(p=>p[0]<x-r))return 1
  if(points.every(p=>p[1]<z-r))return 2
  if(points.every(p=>p[0]>x+r))return 3
  if(points.every(p=>p[1]>z+r))return 4
  return 0
}

// Use the final survey so the starter and full World see the same outlines,
// estimated storeys and height samples. Keep a margin beyond the playable edge.
export function openingCity(bytes,emit,detailed=false){
  const city=JSON.parse(gunzipSync(bytes))
  const place=city.places.find(p=>p.id==='april')
  const [x,z]=place.p,r=850
  const near=([a,b])=>Math.abs(a-x)<r&&Math.abs(b-z)<r
  const touches=({p})=>p.some(near)
  const t=city.terrain
  const i=Math.floor((x-r-t.x)/t.step),j=Math.floor((z-r-t.z)/t.step)
  const n=Math.ceil(2*r/t.step)+2
  const terrain={x:t.x+i*t.step,z:t.z+j*t.step,nx:n,nz:n,step:t.step,
    h:Array.from({length:n*n},(_,k)=>t.h[(j+Math.floor(k/n))*t.nx+i+k%n])}
  const bounds=[x-650,z-650,x+650,z+650]
  const district={terrain,places:[place],bounds,
    roads:city.roads.filter(touches),buildings:city.buildings.filter(touches),
    areas:city.areas.filter(touches),items:city.items.filter(o=>near(o.p)),
    trees:{pages:city.trees.pages.filter(([a,b])=>near([a*128+64,b*128+64])),nodes:[]}}
  // Gameplay needs the same surveyed facades, plantings and junctions as
  // the full scene. Keep the overview's exact raster registration.
  if(detailed){
    district.trees.nodes=city.trees.nodes.filter(near)
    return pack({...district,green2016:city.green2016,details:city.details.filter(touches),
      signals:city.signals.filter(o=>near(o.p)),campuses:city.campuses.filter(touches),
        lots:city.lots?.filter(([a,b])=>near([a*128+64,b*128+64]))})
  }
  // The inline aerial preview still has the whole district available.
  if(!emit)return pack(district)
  const sides=directions.map(()=>({})),order={}
  // A digit per record preserves lane and collision tie breaks independently
  // of download order, even for unnamed items and split roads sharing an id.
  function split(key,records,points){
    const parts=Array.from({length:5},()=>[])
    sides.forEach((side,i)=>{side[key]=parts[i+1]})
    order[key]=records.map(record=>{
      const part=strip(points(record),x,z)
      parts[part].push(record)
      return part
    }).join('')
    return parts[0]
  }
  for(const key of ['roads','buildings','areas'])district[key]=split(key,district[key],o=>o.p)
  district.items=split('items',district.items,o=>[o.p])
  district.trees.pages=split('pages',district.trees.pages,([a,b])=>[[a*128,b*128],[a*128+128,b*128+128]])
  const urls=sides.map((side,k)=>emit('district-'+directions[k],pack(side)))
  return pack({...district,bounds:[x-drive,z-drive,x+drive,z+drive],packs:{bounds,urls,order}})
}

// Named links start on foot. Slice the indexed survey without changing record
// order or clipping crossing roads. The long view down the dam needs both banks.
export function* sharedDistricts(bytes){
  const city=JSON.parse(gunzipSync(bytes))
  for(const place of city.places.map(destination)){
    const [x,z]=place.p,r=place.id==='damba'?1300:740
    const near=([a,b])=>Math.abs(a-x)<r&&Math.abs(b-z)<r
    const touches=({p})=>!p.every(([a])=>a<x-r)&&!p.every(([a])=>a>x+r)
      &&!p.every(([,b])=>b<z-r)&&!p.every(([,b])=>b>z+r)
    const t=city.terrain
    const i=Math.max(0,Math.floor((x-r-t.x)/t.step)),j=Math.max(0,Math.floor((z-r-t.z)/t.step))
    const nx=Math.min(t.nx-i,Math.ceil((x+r-t.x)/t.step)-i+1)
    const nz=Math.min(t.nz-j,Math.ceil((z+r-t.z)/t.step)-j+1)
    const terrain={x:t.x+i*t.step,z:t.z+j*t.step,nx,nz,step:t.step,
      h:Array.from({length:nx*nz},(_,k)=>t.h[(j+Math.floor(k/nx))*t.nx+i+k%nx])}
    yield [place.id,pack({places:[place],terrain,bounds:[x-240,z-240,x+240,z+240],
      roads:city.roads.filter(touches),buildings:city.buildings.filter(touches),
      areas:city.areas.filter(touches),items:city.items.filter(o=>near(o.p)),
      trees:{pages:city.trees.pages.filter(([a,b])=>near([a*128+64,b*128+64])),nodes:city.trees.nodes.filter(near)},
      green2016:city.green2016,details:city.details.filter(touches),
      signals:city.signals.filter(o=>near(o.p)),campuses:city.campuses.filter(touches),
        lots:city.lots?.filter(([a,b])=>near([a*128+64,b*128+64]))})]
  }
}
