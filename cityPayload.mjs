import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {applyFloorGuesses} from './src/floorGuess.ts'
import {lotPages,settlePrivateOutlines,surveyedHomes} from './homeSurvey.mjs'
import {avenueReach,besideAvenue,onAvenue} from './src/avenueTrees.ts'

const read=name=>JSON.parse(readFileSync(new URL('./data/'+name+'.json',import.meta.url),'utf8'))

// A recovered stem replaces one rejected summit, even if it crosses a
// page boundary. Keep height, width and every unaffected byte unchanged.
export function shiftCrowns(pages,offsets){
  const shifts=new Map(),index=new Map(),placed=new Set(),touchedPages=new Set()
  const pageKey=(i,j)=>i*65536+j
  for(const [x,z,h,d,,u,v] of offsets){
    const target=u+','+v
    if(shifts.has(x+','+z)||placed.has(target))throw Error('Duplicate crown correction')
    shifts.set(x+','+z,{h,d,u,v})
    placed.add(target)
    touchedPages.add(pageKey(Math.floor(x/128),Math.floor(z/128)))
    touchedPages.add(pageKey(Math.floor(u/128),Math.floor(v/128)))
  }
  const append=(i,j,a,b,size)=>{
    const key=pageKey(i,j)
    let entry=index.get(key)
    if(!entry)index.set(key,entry=[i,j,[]])
    entry[2].push(a,b,size)
  }
  for(const [i,j,code] of pages){
    if(!code)continue
    const pk=pageKey(i,j)
    // Untouched pages keep their original base64 bytes verbatim and in order.
    if(!touchedPages.has(pk)&&!index.has(pk)){
      index.set(pk,[i,j,code])
      continue
    }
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
  return Array.from(index.values(),([i,j,bytes])=>[i,j,typeof bytes==='string'?bytes:Buffer.from(bytes).toString('base64')])
}

// Pack supplemental estimates into the same page as native peaks. Append
// after the original records so streaming, species and collision stay shared.
function withYardTrees(survey,extra,fill){
  const pages=new Map(),added=new Map()
  for(const p of survey.pages)pages.set(p[0]*65536+p[1],p)
  const addPoint=(x,z,height,diameter)=>{
    const i=Math.floor(x/128),j=Math.floor(z/128),key=i*65536+j
    if(!pages.has(key))pages.set(key,[i,j,''])
    let buf=added.get(key)
    if(!buf)added.set(key,buf=[])
    const h=Math.min(31,height),d=diameter??Math.min(9,Math.round(h*.61))
    buf.push(Math.floor((x-128*i)*2),Math.floor((z-128*j)*2),h+32*(d-3))
  }
  for(const [x,z,h] of read('yardTrees'))addPoint(x,z,h,undefined)
  for(const [x,z,h] of extra)addPoint(x,z,h,undefined)
  for(const [x,z,h,d] of fill)addPoint(x,z,h,d)
  for(const [key,bytes] of added){
    const page=pages.get(key)
    const extraBuf=Buffer.from(bytes)
    page[2]=(page[2]?Buffer.concat([Buffer.from(page[2],'base64'),extraBuf]):extraBuf).toString('base64')
  }
  survey.pages=[...pages.values()]
  return survey
}

// The avenue survey replaces every other crown beside Sobornyi. Pack its
// stems with the rest, so furniture, flight and the overview see them too.
function withAvenueTrees(survey,roads,stems){
  const edges=roads.filter(onAvenue).flatMap(r=>r.p.slice(1).map((b,i)=>{
    const a=r.p[i],m=r.w/2+avenueReach
    return {r,a,b,x0:Math.min(a[0],b[0])-m,x1:Math.max(a[0],b[0])+m,z0:Math.min(a[1],b[1])-m,z1:Math.max(a[1],b[1])+m}
  }))
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(const e of edges){
    if(e.x0<minX)minX=e.x0;if(e.x1>maxX)maxX=e.x1
    if(e.z0<minZ)minZ=e.z0;if(e.z1>maxZ)maxZ=e.z1
  }
  const stemPages=new Set()
  for(const [x,z] of stems)stemPages.add(Math.floor(x/128)*65536+Math.floor(z/128))
  const near=(i,j)=>{
    const px0=i*128,px1=px0+128,pz0=j*128,pz1=pz0+128
    if(px1<=minX||px0>=maxX||pz1<=minZ||pz0>=maxZ)return null
    const out=[]
    for(const e of edges)if(e.x0<px1&&e.x1>px0&&e.z0<pz1&&e.z1>pz0)out.push(e)
    return out.length?out:null
  }
  const pages=new Map()
  for(const [i,j,code] of survey.pages){
    const key=i*65536+j,local=near(i,j)
    if(!local&&!stemPages.has(key)){
      pages.set(key,[i,j,code])
      continue
    }
    const bytes=Buffer.from(code,'base64')
    if(!local){
      pages.set(key,[i,j,[...bytes]])
      continue
    }
    const kept=[]
    for(let k=0;k<bytes.length;k+=3){
      if(!besideAvenue(local,i*128+bytes[k]*.5+.25,j*128+bytes[k+1]*.5+.25))kept.push(bytes[k],bytes[k+1],bytes[k+2])
    }
    pages.set(key,[i,j,kept])
  }
  for(const [x,z,h,d] of stems){
    const i=Math.floor(x/128),j=Math.floor(z/128),key=i*65536+j
    let entry=pages.get(key)
    if(!entry)pages.set(key,entry=[i,j,[]])
    entry[2].push(Math.floor((x-128*i)*2),Math.floor((z-128*j)*2),h+32*(d-3))
  }
  survey.pages=Array.from(pages.values(),([i,j,bytes])=>[i,j,typeof bytes==='string'?bytes:Buffer.from(bytes).toString('base64')])
  for(const row of survey.rows??[])row.stems=row.stems.filter(([x,z])=>!besideAvenue(edges,x,z))
  return survey
}

// Both Vite and the standalone file receive the same immutable city snapshot.
// Manual placements stay in city.json when the independent survey is replaced.
// The offline survey must always start from uncorrected coordinates.
export function cityObject(resolveCrowns=true,includeFill=true){
  const city=read('city')
  // Interpolated storeys travel in their own field; city.json keeps only mapped counts.
  applyFloorGuesses(city.buildings)
  // Surveyed roofs participate in the same World indices as mapped garages.
  city.buildings.push(...read('garageSurvey'),...surveyedHomes(read('homeSurvey')))
  settlePrivateOutlines(city.buildings)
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
  return city
}

export function cityPayload(resolveCrowns=true,includeFill=true){
  // Intermediate snapshot consumed by indexedPayload/tests; level 1 saves ~2s
  // while shipped bundles (indexedPayload/districtPayload) still compress at level 9.
  return gzipSync(JSON.stringify(cityObject(resolveCrowns,includeFill)),{level:1}).toString('base64')
}
