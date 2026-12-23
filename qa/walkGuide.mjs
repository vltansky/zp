import {visitPlace} from './placeMenu.mjs'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {withBrowser,watchErrors,loadGame,settle} from './harness.mjs'
import {polyakWalk} from '../src/polyakWalk.ts'

const [game,folder='dist/guide']=process.argv.slice(2)
await mkdir(folder,{recursive:true})
await withBrowser(async browser=>{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  page.setDefaultTimeout(120000)
  const errors=watchErrors(page,{console:true})
  for(const [index,hash] of ['walk','walk-back'].entries()){
    await loadGame(page,{file:game,query:'qa&traffic=off&run='+index,hash,frames:4,timeout:120000})
    await settle(page,{frames:0,glazing:false,timeout:120000})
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
    await page.keyboard.press('Shift+m')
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
})
