import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'
import {squareMast} from '../src/aprilPlan.ts'

const [game,output='dist/sleeves.json']=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:game,viewport:{width:690,height:450},console:true,frames:4})
  const report=await page.evaluate(mast=>{
    const {world,district,renderer}=sim
    // a5c4ad8: square masts on Sobornyi (src/street.ts lamp, plazaLight) carry their own base tube, no sleeve.
    const squareMast=eval('('+mast+')')
    const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
    const cells=new Map(),bad=[]
    let count=0,painted=0,grey=0,visible=0,masts=0
    for(const e of edges)for(const s of e.wires??[])for(const {x,z} of s.poles){
      const c=world.near(x,z)
      if(!cells.has(c))cells.set(c,[])
      const avenue=e.r.name==='Соборний проспект',curved=avenue&&squareMast(x,z)
      cells.get(c).push([x,z,avenue,e.r.id,curved])
      if(curved)masts++
      count++
    }
    // Check both render distances on the owning page. A centre found on
    // the neighbour alone would disappear when that neighbour is evicted.
    for(const [{i,j},points] of cells){
      district.update(i*128+64,j*128+64,0,0)
      for(const lod of [0,1]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const {group,blocks}=district.pages.get(i*65536+j)
        const shown=[]
        group.children[2].traverse(m=>{
          if(!m.isInstancedMesh||!m.geometry.name.endsWith('-sleeve'))return
          const a=m.instanceMatrix.array
          for(let k=0;k<m.count;k++)shown.push([a[k*16+12],a[k*16+14],m.geometry.name==='avenue-sleeve',m.instanceColor.array[k*3]])
        })
        if(lod&&shown.length)bad.push({i,j,detailAtDistance:shown.length})
        for(const [x,z,avenue,id,curved] of points){
          const hits=blocks.filter(([a,b,r])=>r===.13&&Math.hypot(x-a,z-b)<.001).length
          const found=shown.filter(([a,b])=>Math.hypot(x-a,z-b)<.001)
          if(hits!==1||found.length!==(lod||curved?0:1)||found.some(r=>r[2]!==avenue))bad.push({id,x,z,hits,lod,found})
          if(!lod&&found.length){
            visible++
            if(avenue)painted++
            if(found[0][3]<.95)grey++
          }
        }
      }
    }
    return {pages:cells.size,count,visible,masts,painted,grey,bad,lost:renderer.getContext().isContextLost()}
  },squareMast.toString())
  await writeFile(output,JSON.stringify(report,null,1))
  console.log({...report,bad:report.bad.slice(0,4)},report.bad.length)
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.ok(report.masts>0)
  assert.equal(report.visible+report.masts,report.count)
  assert.ok(report.grey>0&&report.painted>report.grey)
  assert.deepEqual(errors,[])
})
