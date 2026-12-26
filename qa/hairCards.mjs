import {readFileSync} from 'node:fs'
import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

// Inject an image decode failure, keeping the rest of the offline game
// intact. Every head must still have exactly one hair mesh during fallback.
await withBrowser(async browser=>{
  const urls=['bob02','short03','short04','ponytail01'].map(name=>'data:image/webp;base64,'+readFileSync('assets/'+name+'.webp').toString('base64').slice(0,128))
  const {page,errors}=await openGame(browser,{file:process.argv[2],frames:6,init:{arg:urls,script:urls=>{
    const proto=HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(proto,'src')
    window.failedCuts=0
    Object.defineProperty(proto,'src',{...src,set(url){
      if(urls.some(prefix=>url.startsWith(prefix))){
        window.failedCuts++
        return src.set.call(this,'data:image/webp;base64,QQ==')
      }
      src.set.call(this,url)
    }})
  }}})
  const result=await page.evaluate(()=>{
    // Rocketbox pedestrians have hair in their scans. A scripted outfit
    // uses the separate hair cards whose decode failure this test injects.
    const {foot,cam,passers}=sim
    for(const person of foot.people)person.garb=0
    passers.update(foot,cam)
    const meshes=window.sim?.passers.group.children.filter(m=>m.visible)??[]
    const count=part=>meshes.filter(m=>m.material.name.endsWith(part)).reduce((n,m)=>n+m.count,0)
    return {failed:window.failedCuts,heads:count('.body'),hair:count('short01')}
  })
  assert.equal(result.failed,4)
  assert.ok(result.heads>0,'no visible pedestrians after texture failure')
  assert.equal(result.hair,result.heads)
  assert.deepEqual(errors,[])
  console.log(result)
})
