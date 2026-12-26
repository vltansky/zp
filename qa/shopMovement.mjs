import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {withBrowser,openGame} from './harness.mjs'

const [given,game,out='dist/shop-movement.json']=process.argv.slice(2)
// Without a paths file, write a fresh one so the walks match the current build.
const paths=given||'dist/shop-walks.json'
if(!given)execFileSync(process.execPath,['qa/shopWalkAudit.mjs',paths],{stdio:'inherit'})
const {links}=JSON.parse(await readFile(paths,'utf8'))
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:game,viewport:{width:720,height:450},frames:4})
  const report=await page.evaluate(links=>{
    const {player:p,world,district,renderer}=sim
    const walk=(a,b)=>{
      p.place({...world.city.places[0],p:a,target:b})
      if(Math.hypot(p.x-a[0],p.z-a[1])>.02)return {reason:'start',at:[p.x,p.z]}
      let maxStep=0
      // Long boulevard links can reach 36 m. Allow the full walk at 60 Hz.
      const ticks=Math.ceil((Math.hypot(b[0]-a[0],b[1]-a[1])+2)*60)
      for(let i=0;i<ticks;i++){
        if(Math.hypot(b[0]-p.x,b[1]-p.z)<.07)return {ticks:i,maxStep}
        p.yaw=Math.atan2(b[0]-p.x,p.z-b[1])
        const y=p.y
        p.tick(1/60,1,0,false,false,false)
        maxStep=Math.max(maxStep,Math.abs(y-p.y))
      }
      return {reason:'blocked',at:[p.x,p.z]}
    }
    const rows=[]
    for(const {from,to,source} of links){
      // Load the entire contact halo synchronously. A bench on the
      // other side of a seam must not disappear during the return journey.
      const lo=i=>Math.floor((Math.min(from[i],to[i])-3.12)/128)
      const hi=i=>Math.floor((Math.max(from[i],to[i])+3.12)/128)
      district.update(...from,0,0)
      district.queue=[]
      for(let i=lo(0);i<=hi(0);i++)for(let j=lo(1);j<=hi(1);j++){
        if(district.pages.get(i*65536+j)?.lod===0)continue
        district.queue.push({i,j,lod:0,architecture:0,priority:0})
      }
      district.load(Infinity)
      const inward=walk(to,from),outward=walk(from,to)
      const obstacles=[]
      if(!inward.ticks||!outward.ticks)for(const tile of district.pages.values()){
        for(const [x,z,r] of tile.blocks)if(Math.hypot(x-from[0],z-from[1])<19)obstacles.push([x,z,r])
      }
      rows.push({source,inward,outward,obstacles})
    }
    return {rows,lost:renderer.getContext().isContextLost()}
  },links)
  const failed=report.rows.filter(r=>!r.inward.ticks||!r.outward.ticks)
  await writeFile(out,JSON.stringify({report,errors}))
  console.log(links.length*2,'traversals',failed.length,'failed pairs',failed.map(r=>r.source))
  assert.ok(links.length&&report.rows.length===links.length&&!report.lost)
  assert.deepEqual(errors,[])
  assert.equal(failed.length,0)
})
