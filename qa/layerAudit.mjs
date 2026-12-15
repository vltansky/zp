import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const out=new URL('../dist/layers/',import.meta.url)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:800,height:500}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(game.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  const report=await page.evaluate(async()=>{
    const {world,district,city,renderer,player}=sim
    const targets=[...world.cells.entries()].filter(([,cell])=>cell.details.length)
      .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
    const seen=new Set(),failed=[],cells=[]
    // Exercise the production loader with a narrow queue. Only the cell under
    // test needs geometry here. The screenshot sweep covers normal visibility.
    for(const [key,{i,j,details}] of targets){
      const x=(i+.5)*128,z=(j+.5)*128
      const start=performance.now()
      district.update(x,z,0,0)
      for(const lod of [1,0]){
        district.queue=[{i,j,priority:0,lod}]
        district.load(Infinity)
        const page=district.pages.get(key)
        if(!page||page.lod!==lod||!page.group.children.length)failed.push({i,j,lod})
      }
      for(const r of details){
        seen.add(r.id)
        if(r.kind==='kiosk'&&player.free(...r.p[0],false))failed.push(r.id)
        if(r.kind==='fence'||r.kind==='wall'){
          const [a,b]=r.p
          if(!world.wall((a[0]+b[0])/2,(a[1]+b[1])/2,.32))failed.push(r.id)
        }
      }
      cells.push({i,j,count:details.length,ms:performance.now()-start})
      if(cells.length%45===0)await new Promise(resolve=>requestAnimationFrame(resolve))
    }
    const cost=cells.map(c=>c.ms).sort((a,b)=>a-b)
    return {records:city.details.length,loaded:seen.size,tiles:cells.length,failed,
      lost:renderer.getContext().isContextLost(),medianMs:cost[Math.floor(cost.length*.5)],
      p95Ms:cost[Math.floor(cost.length*.95)],cells}
  })
  await mkdir(out,{recursive:true})
  await writeFile(new URL('audit.json',out),JSON.stringify({...report,errors},null,2))
  const {cells,...summary}=report
  console.log(summary)
  assert.ok(report.records>0&&report.tiles>0)
  assert.equal(report.records,report.loaded)
  assert.equal(report.lost,false)
  assert.deepEqual(report.failed,[])
  assert.deepEqual(errors,[])
}finally{
  // All temporarily queued pages live only in the isolated browser context.
  await browser.close()
}
