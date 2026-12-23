import {gunzipSync,gzipSync} from 'node:zlib'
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

// Keep the transport network, building survey, collision index and April
// district resident. Split dense local planting without changing its encoding.
export function districtPayload(bytes,emit){
  const city=JSON.parse(gunzipSync(bytes)),packs=new Map()
  function split(pages,field){
    return pages.filter(page=>{
      const [i,j,code]=page,id=region(i,j)
      if(id==='0_0')return true
      let rows=packs.get(id)
      if(!rows)packs.set(id,rows=[])
      rows.push([i,j,field,code])
      if(field!=='woodland')return false
      page[2]=horizonPage(code)
      return true
    })
  }
  const {trees,scenery}=city
  if(trees?.pages)trees.pages=split(trees.pages,'crowns')
  if(trees?.woodland)trees.woodland=split(trees.woodland,'woodland')
  if(scenery?.crowns)scenery.crowns=split(scenery.crowns,'outerCrowns')
  city.regions=Object.fromEntries(Array.from(packs,([id,rows])=>[id,emit('region-'+id,pack(rows))]))
  return pack(city)
}
