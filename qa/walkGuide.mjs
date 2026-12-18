import {visitPlace} from './placeMenu.mjs'
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {polyakWalk} from '../src/polyakWalk.ts'

const [game='dist/Zaporizhzhia.html',folder='dist/guide']=process.argv.slice(2)
await mkdir(folder,{recursive:true})
const url=pathToFileURL(resolve(game)).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  const ready=()=>page.waitForFunction(()=>window.sim?.stats.frames>4&&!sim.district.queue.length)
  for(const [index,hash] of ['walk','walk-back'].entries()){
    await page.goto(url+'?qa&traffic=off&run='+index+'#'+hash)
    await ready()
    const points=index?polyakWalk.toReversed():polyakWalk
    const inspect=()=>page.evaluate(()=>{
      const {player:p,ui}=sim
      return {x:p.x,z:p.z,free:p.free(p.x,p.z),walking:!p.drive,selected:ui.atlas.selection.id,
        metres:ui.atlas.guide?.metres,line:ui.atlas.guide?.path.length}
    })
    const state=await inspect()
    if(index)assert.match(await page.locator('#name').innerText(),/Поляка/)
    assert.ok(state.free&&state.walking&&state.line>=points.length)
    assert.ok(state.metres>400&&state.metres<403)
    assert.equal(state.selected,index?'april':'home')
    assert.ok(Math.hypot(state.x-points[0][0],state.z-points[0][1])<.01)
    await page.screenshot({path:folder+'/'+hash+'.png'})
    await page.locator('#goal').click()
    await page.waitForFunction(()=>!sim.ui.atlas.walk&&!sim.ui.atlas.goal)
    await page.keyboard.press('m')
    const button=page.locator('#walkRoute')
    await button.waitFor()
    await page.screenshot({path:folder+'/'+hash+'-map.png'})
    if(index){
      for(const [width,height] of [[390,844],[375,667],[844,390]]){
        await page.setViewportSize({width,height})
        await button.scrollIntoViewIfNeeded()
        const visible=await button.evaluate(e=>{
          const r=e.getBoundingClientRect()
          return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e&&r.bottom<=innerHeight&&r.left>=0
        })
        assert.ok(visible,width+' map route action')
        await page.screenshot({path:folder+'/'+hash+'-'+width+'.png'})
      }
      await page.setViewportSize({width:1280,height:800})
    }
    await button.click()
    await page.waitForFunction(()=>sim.ui.atlas.guide?.metres>400&&!sim.ui.paused)
    await page.keyboard.down('w')
    try{
      await page.waitForFunction(start=>sim.ui.atlas.guide?.metres<start-.22,state.metres)
    }finally{await page.keyboard.up('w')}
    await visitPlace(page)
    await page.waitForFunction(()=>!sim.ui.atlas.guide&&sim.ui.atlas.selection.id==='home')
    console.log(hash,state)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
