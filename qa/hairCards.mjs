import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Inject an image decode failure, keeping the rest of the offline game
// intact. Every head must still have exactly one hair mesh during fallback.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const urls=['bob02','short03','short04','ponytail01'].map(name=>'data:image/webp;base64,'+readFileSync('assets/'+name+'.webp').toString('base64').slice(0,128))
  await page.addInitScript(urls=>{
    const proto=HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(proto,'src')
    window.failedCuts=0
    Object.defineProperty(proto,'src',{...src,set(url){
      if(urls.some(prefix=>url.startsWith(prefix))){
        window.failedCuts++
        return src.set.call(this,'data:image/webp;base64,QQ==')
      }
      src.set.call(this,url)
    }})
  },urls)
  await page.goto(pathToFileURL(process.argv[2]??'dist/Zaporizhzhia.html').href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>6||document.body.innerText.includes('Could not start'))
  const result=await page.evaluate(()=>{
    const meshes=window.sim?.passers.group.children.filter(m=>m.visible)??[]
    const count=part=>meshes.filter(m=>m.material.name.endsWith(part)).reduce((n,m)=>n+m.count,0)
    return {failed:window.failedCuts,heads:count('.body'),hair:count('short01')}
  })
  assert.equal(result.failed,4)
  assert.ok(result.heads>0,'no visible pedestrians after texture failure')
  assert.equal(result.hair,result.heads)
  assert.deepEqual(errors,[])
  console.log(result)
}finally{await browser.close()}
