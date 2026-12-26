import {splitGeometry} from './districtGeometry.mjs'
import {splitBuildings} from './districtBuildings.mjs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {packLamps} from './src/lampList.ts'
import {region} from './src/districtPacks.ts'

const pack=value=>gzipSync(JSON.stringify(value),{level:9})

// The skyline needs the exact 16 m and 32 m maxima even across the river.
// Keep the original order for ties. Every coarse winner is also a fine winner.
export function horizonPage(code){
  const bytes=Buffer.from(code,'base64'),winners=new Map()
  const height=k=>(bytes.readUInt16LE(k)>>10)&31
  for(let k=0;k<bytes.length;k+=2){
    const n=bytes.readUInt16LE(k),bin=((n>>2)&7)+8*((n>>7)&7)
    const old=winners.get(bin)
    if(old===undefined||height(k)>height(old))winners.set(bin,k)
  }
  let end=0
  for(const k of [...winners.values()].sort((a,b)=>a-b)){
    bytes.writeUInt16LE(bytes.readUInt16LE(k),end)
    end+=2
  }
  return bytes.subarray(0,end).toString('base64')
}

// Keep all nine packs around April inline. The camera can turn or the car
// can leave in any direction without waiting for the first district fetch.
export function districtPayload(bytes,emit,world){
  const city=JSON.parse(gunzipSync(bytes)),packs=new Map()
  function add(i,j,field,value){
    const id=region(i,j)
    if(id.split('_').every(n=>Math.abs(Number(n))<=1))return false
    let rows=packs.get(id)
    if(!rows)packs.set(id,rows=[])
    rows.push([i,j,field,value])
    return true
  }
  function split(pages,field){
    return pages.filter(page=>{
      const [i,j,code]=page
      if(!add(i,j,field,code))return true
      if(field!=='woodland')return false
      page[2]=horizonPage(code)
      return true
    })
  }
  const {trees,scenery}=city
  if(trees?.pages)trees.pages=split(trees.pages,'crowns')
  if(trees?.woodland)trees.woodland=split(trees.woodland,'woodland')
  if(scenery?.crowns)scenery.crowns=split(scenery.crowns,'outerCrowns')
  if(city.lots)city.lots=split(city.lots,'lots')
  // The far lamplight covers the mapped city. The oak glade west of it is lit
  // by its own street pages alone.
  const [west,north,east,south]=city.bounds
  const lamps=city.surveyIndex?.geometry?.bulbs?.filter(([x,z])=>x>=west&&x<=east&&z>=north&&z<=south)
  if(lamps?.length)city.lamps=emit('lamps',gzipSync(packLamps(lamps),{level:9}))
  splitGeometry(city,(i,j,patch)=>add(i,j,'geometry',patch))
  if(world){
    splitBuildings(city,world,add)
    for(const list of [city.roads,city.areas,city.buildings])for(const feature of list){
      if(!Array.isArray(feature))compactPath(feature)
    }
    delete city.green2016
  }
  city.regions=Object.fromEntries(Array.from(packs,([id,rows])=>[id,emit('region-'+id,pack(rows))]))
  return pack(city)
}

function compactPath(feature){
  const deltas=[]
  let x=0,z=0
  for(const point of feature.p){
    const u=Math.round(point[0]*100),v=Math.round(point[1]*100)
    if(point.length!==2||u/100!==point[0]||v/100!==point[1])return
    deltas.push(u-x,v-z)
    x=u;z=v
  }
  feature.p=deltas
}
