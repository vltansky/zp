import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const read=name=>JSON.parse(readFileSync(new URL('./data/'+name+'.json',import.meta.url),'utf8'))

// Pack supplemental estimates into the same page as native peaks. Append
// after the original records so streaming, species and collision stay shared.
function withYardTrees(survey,extra){
  const pages=new Map(survey.pages.map(p=>[p[0]+','+p[1],p]))
  for(const [x,z,height] of read('yardTrees').concat(extra)){
    const i=Math.floor(x/128),j=Math.floor(z/128),key=i+','+j
    if(!pages.has(key))pages.set(key,[i,j,''])
    const page=pages.get(key)
    const h=Math.min(31,height),d=Math.min(9,Math.round(h*.61))
    const point=[Math.floor((x-128*i)*2),Math.floor((z-128*j)*2),h+32*(d-3)]
    page[2]=Buffer.concat([Buffer.from(page[2],'base64'),Buffer.from(point)]).toString('base64')
  }
  survey.pages=[...pages.values()]
  return survey
}

// Both Vite and the standalone file receive the same immutable city snapshot.
// Manual placements stay in city.json when the independent survey is replaced.
export function cityPayload(){
  const city=read('city')
  // Append the supplementary survey without replacing hand-edited city geometry.
  city.areas.push(...read('hardscape'))
  const {plans,sites}=read('playgrounds')
  city.details=read('details').concat(sites)
  // Equipment is attached to a single site. Never draw the generic
  // fallback over an independently mapped set of play structures.
  for(const item of city.details)if(item.kind==='playground'){
    if(!plans[item.id]?.length)throw Error('Rebuild data/playgrounds.json for '+item.id)
    item.play=plans[item.id]
  }
  const {patches,crowns}=read('frontGardens')
  city.trees=withYardTrees(read('trees'),crowns)
  city.trees.low=read('yardCover')
  city.trees.woodland=read('woodland')
  city.trees.gardens=patches.map(([x,z,k])=>[x,z,k])
  city.river=read('riverGrade')
  city.shore=read('shore')
  city.signals=read('signals')
  city.green2016=readFileSync(new URL('./data/green-2016.bin',import.meta.url)).toString('base64')
  return gzipSync(JSON.stringify(city),{level:9}).toString('base64')
}
