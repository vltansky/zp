import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const [game='dist/Zaporizhzhia.html',out='dist/walk-cadence.json']=process.argv.slice(2)
const digest=async()=>createHash('sha256').update(await readFile(game)).digest('hex')
const sha256=await digest()
const viewport={width:1280,height:800}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const rows=[],errors=[]
try{
  for(const direction of ['walk','walk-back']){
    const page=await browser.newPage({offline:true,viewport,deviceScaleFactor:1})
    page.setDefaultTimeout(180000)
    page.on('pageerror',e=>errors.push(e.message))
    // The reference mode pins the resolution. Use the real startup URL
    // to measure the adaptive render loop with the HUD and traffic enabled.
    await page.goto(pathToFileURL(game).href+'#'+direction)
    await page.locator('#goal').waitFor({state:'visible'})
    assert.match(await page.locator('#goal').innerText(),/401/)
    assert.ok(await page.locator('#traffic').isChecked())
    assert.equal(await page.locator('#quality').evaluate(el=>el.selectedIndex),1)
    for(const preset of [1,0]){
      if(preset===0){
        await page.keyboard.press('c')
        await page.locator('#quality').selectOption({index:preset})
        await page.keyboard.press('Escape')
        await page.locator('#settings').waitFor({state:'hidden'})
      }
      const metrics=await page.evaluate(async()=>{
        const target=document.querySelector('#game'),gl=target.getContext('webgl2')
        const frame=()=>new Promise(requestAnimationFrame)
        const size=()=>[target.width,target.height]
        const warmedAt=performance.now()+12500
        while(await frame()<warmedAt){}
        const resolution=size()
        const samples=[]
        let last=await frame()
        for(let i=0;i<240;i++){
          const now=await frame()
          samples.push(now-last)
          last=now
        }
        samples.sort((a,b)=>a-b)
        return {resolution,endResolution:size(),visible:!document.hidden,lost:gl.isContextLost(),
          frames:samples.length,p50:samples[119],p95:samples[227],peak:samples.at(-1),
          fps:240000/samples.reduce((a,b)=>a+b,0)}
      })
      assert.ok(metrics.visible&&!metrics.lost)
      const row={direction,preset,...metrics}
      rows.push(row)
      console.log(JSON.stringify(row))
    }
    await page.close()
  }
  await writeFile(out,JSON.stringify({sha256,chrome:browser.version(),viewport,errors,rows},null,2)+'\n')
  assert.equal(sha256,await digest())
  assert.deepEqual(errors,[])
}finally{await browser.close()}
