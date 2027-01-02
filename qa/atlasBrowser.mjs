import cameras from './cameras.json' with {type:'json'}
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {withBrowser,openGame} from './harness.mjs'

const [output,html,phase='after']=process.argv.slice(2)
assert.ok(output,'Pass a directory for the Atlas screenshots')
await mkdir(output,{recursive:true})
const errors=[]
await withBrowser(async browser=>{
  for(const mobile of [false,true]){
    const {page,errors:pageErrors}=await openGame(browser,{noRaster:'runner',file:html,query:'qa&reference&reel',
      viewport:mobile?{width:390,height:844}:{width:1280,height:800},
      deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,offline:true,
      setup:page=>page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
    })
    // Hold the 3D city clock while exercising the 2D atlas overlay so slow runners
    // do not burn CPU behind #places; `reference` keeps traffic frozen from frame 0
    // so an avenue car cannot drive onto the parked player before #places opens.
    await page.evaluate(()=>{if(sim.replay)sim.replay.hold=true})
    if(mobile)await page.locator('#radar').tap()
    else await page.keyboard.press('Shift+m')
    await page.locator('#places').waitFor()
    const canvas=page.locator('#atlas')
    const frame=async(cx,cz,zoom)=>canvas.evaluate((c,{cx,cz,zoom})=>{
      const a=window.sim.ui.atlas
      Object.assign(a,{cx,cz,zoom})
      const ctx=c.getContext('2d'),original=ctx.fillText,labels=[]
      ctx.fillText=function(text,...args){labels.push(text);return original.call(this,text,...args)}
      // Discovery names are cached on small canvases and copied with drawImage.
      const draw=a.sprites.draw
      a.sprites.draw=function(g,text,...args){labels.push(text);return draw.call(this,g,text,...args)}
      try{a.render()}finally{ctx.fillText=original;a.sprites.draw=draw}
      return labels
    },{cx,cz,zoom})
    const shot=name=>page.screenshot({path:resolve(output,phase+'-'+name+'.png')})
    await page.evaluate(()=>{
      const {atlas}=sim.ui
      atlas.goal=atlas.city.places.find(p=>p.id==='dovzhenko').p
    })
    const dense=mobile?await frame(1435,580,1.24):await frame(1460,685,1.24)
    if(phase==='after'){
      assert.ok(dense.includes('Фонтан життя'),JSON.stringify(dense))
      assert.ok(dense.includes('Нова Пошта №27'),JSON.stringify(dense))
    }
    await shot(mobile?'mobile':'dense')
    if(!mobile){
      const sparse=await frame(-2760,-1070,1.24)
      if(phase==='after')assert.ok(sparse.includes('Музей запорозького козацтва'),JSON.stringify(sparse))
      await shot('sparse')
      // This junction includes the road block, stalls and dated stops in one view.
      const junction=await frame(-388,-915,1.44)
      if(phase==='after')assert.equal(junction.filter(label=>label==='просп. Металургів').length,1)
      await shot('metalurh')
      const kiosk=await frame(14,-336,2.4)
      if(phase==='after')assert.ok(kiosk.includes('Кіоск'))
      await shot('kiosk')
    }
    const initial=await frame(1380,671,1.24)
    assert.ok(initial.includes('15'),'numbered destinations remain drawn')
    const before=await page.evaluate(()=>sim.ui.atlas.zoom)
    await page.locator('#plus').click()
    assert.ok(await page.evaluate(zoom=>sim.ui.atlas.zoom>zoom,before))
    await page.locator('#layer').click()
    assert.ok(await page.evaluate(()=>sim.ui.atlas.satellite))
    await page.locator('#layer').click()
    if(!mobile){
      const view=await canvas.boundingBox()
      assert.ok(view)
      const {x,y,width,height}=view
      await page.mouse.move(x+width/2,y+height/2)
      await page.mouse.down()
      await page.mouse.move(x+width/2+35,y+height/2+29,{steps:4})
      await page.mouse.up()
      const state=await page.evaluate(()=>({cx:sim.ui.atlas.cx,goal:sim.ui.atlas.goal}))
      assert.notEqual(state.cx,1380)
      assert.ok(state.goal)
    }
    assert.equal(await page.locator('#list button').count(),cameras.length)
    const clicked=await canvas.evaluate(c=>{
      const a=sim.ui.atlas,place=a.city.places.find(p=>p.id==='dovzhenko')
      Object.assign(a,{cx:place.p[0],cz:place.p[1],zoom:1.24})
      a.render()
      return {x:c.clientWidth/2,y:c.clientHeight/2}
    })
    if(mobile)await canvas.tap({position:clicked})
    else await canvas.click({position:clicked})
    assert.equal(await page.evaluate(()=>sim.ui.atlas.selection.id),'dovzhenko')
    const news=page.locator('#mapNews')
    await news.click()
    assert.equal(await news.getAttribute('aria-pressed'),'true')
    await page.locator('#newsPanel select').selectOption('0')
    await page.locator('.newsItem').first().click()
    assert.ok(await page.locator('.newsGo').isVisible())
    assert.equal(await page.locator('#newsPanel img').count(),0)
    await page.locator('#newsPanel select').selectOption('1')
    assert.equal(await page.locator('.newsGo').count(),0)
    await news.click()
    assert.ok(await page.locator('#mapGroup').isVisible())
    if(!mobile){
      await page.keyboard.press('Escape')
      await page.locator('#places').waitFor({state:'hidden'})
    }
    const check=await page.evaluate(()=>({
      x:sim.player.x,z:sim.player.z,drive:sim.player.drive,
      free:sim.player.free(sim.player.x,sim.player.z),
      lost:sim.renderer.getContext().isContextLost(),
    }))
    assert.equal(check.lost,false,`WebGL context lost (${mobile?'mobile':'desktop'})`)
    assert.ok(check.free,`player blocked at ${JSON.stringify({mobile,...check})}`)
    await page.close()
    errors.push(...pageErrors)
  }
  assert.deepEqual(errors,[])
  console.log(phase,'Atlas, zoom, satellite, destination selection, pointer drag, keyboard and offline touch')
})
