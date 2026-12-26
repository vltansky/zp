import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {applyFloorGuesses} from './src/floorGuess.ts'
import {lotPages,surveyedHomes} from './homeSurvey.mjs'
import {avenueReach,besideAvenue,onAvenue} from './src/avenueTrees.ts'

const read=name=>JSON.parse(readFileSync(new URL('./data/'+name+'.json',import.meta.url),'utf8'))

// A recovered stem replaces one rejected summit, even if it crosses a
// page boundary. Keep height, width and every unaffected byte unchanged.
export function shiftCrowns(pages,offsets){
  const shifts=new Map(),index=new Map(),placed=new Set()
  for(const [x,z,h,d,,u,v] of offsets){
    const target=u+','+v
    if(shifts.has(x+','+z)||placed.has(target))throw Error('Duplicate crown correction')
    shifts.set(x+','+z,{h,d,u,v})
    placed.add(target)
  }
  const append=(i,j,a,b,size)=>{
    const key=i+','+j
    if(!index.has(key))index.set(key,[i,j,[]])
    index.get(key)[2].push(a,b,size)
  }
  for(const [i,j,code] of pages){
    const bytes=Buffer.from(code,'base64')
    for(let k=0;k<bytes.length;k+=3){
      const a=bytes[k],b=bytes[k+1],size=bytes[k+2]
      const source=(i*128+a*.5+.25)+','+(j*128+b*.5+.25)
      const move=shifts.get(source)
      if(!move){
        if(placed.has(source))throw Error('Occupied crown target '+source)
        append(i,j,a,b,size)
        continue
      }
      const {h,d,u,v}=move
      if((size&31)!==h||(size>>>5)+3!==d)throw Error('Stale crown correction '+source)
      shifts.delete(source)
      append(Math.floor(u/128),Math.floor(v/128),Math.floor(2*u)&255,Math.floor(2*v)&255,size)
    }
  }
  if(shifts.size)throw Error('Rebuild crown offsets against current survey')
  return Array.from(index.values(),([i,j,bytes])=>[i,j,Buffer.from(bytes).toString('base64')])
}

// Pack supplemental estimates into the same page as native peaks. Append
// after the original records so streaming, species and collision stay shared.
function withYardTrees(survey,extra,fill){
  const pages=new Map(survey.pages.map(p=>[p[0]+','+p[1],p]))
  const yards=read('yardTrees').concat(extra)
  for(const [x,z,height,diameter] of yards.map(([x,z,h])=>[x,z,h]).concat(fill)){
    const i=Math.floor(x/128),j=Math.floor(z/128),key=i+','+j
    if(!pages.has(key))pages.set(key,[i,j,''])
    const page=pages.get(key)
    const h=Math.min(31,height),d=diameter??Math.min(9,Math.round(h*.61))
    const point=[Math.floor((x-128*i)*2),Math.floor((z-128*j)*2),h+32*(d-3)]
    page[2]=Buffer.concat([Buffer.from(page[2],'base64'),Buffer.from(point)]).toString('base64')
  }
  survey.pages=[...pages.values()]
  return survey
}

// The avenue survey replaces every other crown beside Sobornyi. Pack its
// stems with the rest, so furniture, flight and the overview see them too.
function withAvenueTrees(survey,roads,stems){
  const edges=roads.filter(onAvenue).flatMap(r=>r.p.slice(1).map((b,i)=>({r,a:r.p[i],b})))
  const near=(i,j)=>edges.filter(({r,a,b})=>{
    const m=r.w/2+avenueReach
    return Math.min(a[0],b[0])-m<(i+1)*128&&Math.max(a[0],b[0])+m>i*128&&Math.min(a[1],b[1])-m<(j+1)*128&&Math.max(a[1],b[1])+m>j*128
  })
  const pages=new Map()
  for(const [i,j,code] of survey.pages){
    const local=near(i,j),bytes=Buffer.from(code,'base64'),kept=[]
    if(local.length)for(let k=0;k<bytes.length;k+=3){
      if(!besideAvenue(local,i*128+bytes[k]*.5+.25,j*128+bytes[k+1]*.5+.25))kept.push(...bytes.subarray(k,k+3))
    }
    pages.set(i+','+j,[i,j,local.length?kept:bytes])
  }
  for(const [x,z,h,d] of stems){
    const i=Math.floor(x/128),j=Math.floor(z/128),key=i+','+j
    if(!pages.has(key))pages.set(key,[i,j,[]])
    pages.get(key)[2].push(Math.floor((x-128*i)*2),Math.floor((z-128*j)*2),h+32*(d-3))
  }
  survey.pages=Array.from(pages.values(),([i,j,bytes])=>[i,j,Buffer.from(bytes).toString('base64')])
  for(const row of survey.rows??[])row.stems=row.stems.filter(([x,z])=>!besideAvenue(edges,x,z))
  return survey
}

// Both Vite and the standalone file receive the same immutable city snapshot.
// Manual placements stay in city.json when the independent survey is replaced.
// The offline survey must always start from uncorrected coordinates.
export function cityPayload(resolveCrowns=true,includeFill=true){
  const city=read('city')
  // Interpolated storeys travel in their own field; city.json keeps only mapped counts.
  applyFloorGuesses(city.buildings)
  // Surveyed roofs participate in the same World indices as mapped garages.
  city.buildings.push(...read('garageSurvey'),...surveyedHomes(read('homeSurvey')))
  // Append the supplementary survey without replacing hand-edited city geometry.
  city.areas.push(...read('hardscape'))
  const {sand,strands}=read('islandPaths')
  city.islandBanks={sand,strands,rim:read('islandRim')}
  const {plans,sites}=read('playgrounds')
  // Period tram shelters share scene placement without entering the bus inventory.
  city.details=read('details').concat(sites,read('tramShelters'))
  // Equipment is attached to a single site. Never draw the generic
  // fallback over an independently mapped set of play structures.
  for(const item of city.details)if(item.kind==='playground'){
    if(!plans[item.id]?.length)throw Error('Rebuild data/playgrounds.json for '+item.id)
    item.play=plans[item.id]
  }
  const {patches,crowns}=read('frontGardens')
  const survey=read('trees')
  if(resolveCrowns){
    const offsets=read('crownOffsets')
    survey.pages=shiftCrowns(survey.pages,offsets)
    survey.recovered=offsets.map(row=>row.slice(5,7))
  }
  city.lots=lotPages(read('homeFences'))
  city.trees=withYardTrees(survey,crowns,includeFill?read('canopyFill').concat(read('islandTrees')):[])
  if(resolveCrowns)city.trees=withAvenueTrees(city.trees,city.roads,read('avenueTrees'))
  city.trees.low=read('yardCover').concat(read('islandBrush'))
  city.trees.woodland=read('woodland')
  city.trees.gardens=patches.map(([x,z,k])=>[x,z,k])
  city.scenery=read('edgeScenery')
  if(city.bounds.some((v,i)=>v!==city.scenery.bounds[i]))throw Error('Rebuild edgeScenery.json for current bounds')
  city.river=read('riverGrade')
  // Pack only the island polygons once. Importing the full cliff survey
  // at runtime duplicates it in both the terrain worker and browser code.
  city.river.rocks=read('outcrops').filter(f=>f.type==='rock').map(({id,p})=>({id,p}))
  city.shore=read('shore')
  city.signals=read('signals')
  city.green2016=readFileSync(new URL('./data/green-2016.bin',import.meta.url)).toString('base64')
  return gzipSync(JSON.stringify(city),{level:9}).toString('base64')
}
