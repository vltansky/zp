import {installGroundMaskReader} from './groundMask.mjs'
import {gunzipSync} from 'node:zlib'
import {withBrowser,openGame} from './harness.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {shopPaving} from '../src/shopPaving.ts'

const [out='dist/shop-walks.json',game,mode]=process.argv.slice(2)
const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const links=w.city.buildings.flatMap(b=>shopPaving(w,b).flatMap(p=>p.link?[p.link]:[]))
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{init:installGroundMaskReader,file:game,viewport:{width:640,height:390},frames:4,console:true})
  const report=await page.evaluate(({links,base})=>{
    const {world,district,renderer}=sim
    const cells=new Map(),blocked=[],cuts=[],gaps=[]
    let count=0,seams=0
    for(const {source,from,to} of links){
      const dx=to[0]-from[0],dz=to[1]-from[1],dist=Math.hypot(dx,dz),n=Math.ceil(dist/.21)
      if(world.near(...from)!==world.near(...to))seams++
      for(let k=0;k<=n;k++){
        const x=from[0]+k*dx/n,z=from[1]+k*dz/n
        if(world.wall(x,z,.32)||world.wet(x,z))blocked.push({source,x,z})
        const c=world.near(x,z)
        if(!cells.has(c))cells.set(c,[])
        cells.get(c).push({source,x,z})
      }
    }
    // Read the actual GPU input, including grass, footpaths and later road
    // overpaint. Only the loaded page owns a sample at its tile boundary.
    for(const [{i,j},points] of cells){
      const key=i*65536+j
      district.update((i+.5)*128,(j+.5)*128,0,0)
      for(const lod of base?[0]:[2,1,0]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const image=district.pages.get(key).ground.material.map.image,res=image.width/130
        if(res!==[8,3,1][lod])throw Error('stale page '+key)
        const data=window.groundMaskPixels(image)
        for(const {source,x,z} of points){
          const at=4*(Math.floor((x-128*i+1)*res)+image.width*Math.floor((z-128*j+1)*res))
          const strength=data[at+1]+data[at+2]
          count++
          if(strength<(lod===2?70:92)){
            gaps.push({source,x,z,lod,strength})
            if(Math.min(x-i*128,z-j*128,128*(i+1)-x,128*(j+1)-z)<.35)cuts.push(source)
          }
        }
      }
    }
    return {count,seams,cells:cells.size,blocked,cuts,gaps,lost:renderer.getContext().isContextLost()}
  },{links,base:mode==='baseline'})
  await writeFile(out,JSON.stringify({links,report}))
  const {count,seams,cells,blocked,cuts,gaps,lost}=report
  console.log({links:links.length,count,seams,cells,blocked:blocked.length,cuts:cuts.length,gaps:gaps.length,affected:new Set(gaps.map(p=>p.source)).size,lost})
  assert.ok(links.length>0&&seams>0&&!lost)
  assert.deepEqual(errors,[])
  if(mode!=='baseline'){
    assert.equal(blocked.length,0)
    assert.equal(gaps.length,0)
  }
})
