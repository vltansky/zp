import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {launch,standalone} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
try{
  const browser=await launch()
  try{
    for(const mobile of [false,true]){
      const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:860},hasTouch:mobile})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      const url=mobile?pathToFileURL(standalone).href:server.url+'/zp/'
      await page.goto(url+'?survey',{timeout:90000})
      await page.waitForSelector('#survey',{timeout:60000})
      const section=await page.locator('#readout').innerText()
      for(const way of [163094772,163094766])assert.ok(section.includes(String(way)))
      const labels=await page.locator('.map title').allTextContents()
      assert.ok(labels.some(t=>t.includes('Стилобат')&&t.includes('модель')))
      assert.ok(!labels.some(t=>t.includes('OSM -')))
      assert.ok(section.includes('Площа'))
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+(mobile?'phone':'desktop')+'.png',fullPage:true})
      const plan=page.locator('.map')
      const shapes=await plan.locator('[fill-rule=evenodd] path').evaluateAll(ps=>ps.map(p=>p.getAttribute('d').split('M').length-1))
      assert.ok(shapes.includes(3),'Lawn cutouts are part of the plaza path')
      const stripes=page.locator('#segments')
      const initial=await stripes.innerHTML()
      const position={x:132,y:100}
      if(mobile)await plan.tap({position})
      else await plan.click({position})
      assert.notEqual(await page.locator('output').innerText(),'76 м')
      await page.locator('#station').press('Home')
      assert.equal(await page.locator('output').innerText(),'0 м')
      assert.notEqual(await stripes.innerHTML(),initial)
      const toggle=page.locator('input[type=checkbox]')
      await toggle.scrollIntoViewIfNeeded()
      if(process.argv[2]&&mobile)await page.screenshot({path:process.argv[2]+'-legend.png'})
      await toggle.uncheck()
      assert.equal(await page.locator('#key').isVisible(),false)
      const picker=page.locator('#survey select')
      const ids=await picker.locator('option').evaluateAll(options=>options.map(o=>o.value))
      assert.ok(ids.includes('festival')&&ids.includes('april')&&ids.includes('island'))
      for(const id of mobile?['island','home']:ids){
        await picker.selectOption(id)
        if(id==='april'){
          assert.ok(Math.abs(Number(await page.locator('#station').inputValue())-61)<=1)
          if(process.argv[2])await page.screenshot({path:process.argv[2]+'-april.png',fullPage:true})
        }
        assert.equal(await page.locator('#survey header a').getAttribute('href'),'?season=summer#'+id)
        assert.equal(await page.locator('#key').isVisible(),false)
        assert.ok(await page.locator('#readout').innerText().then(text=>text.includes('OSM')))
        assert.equal(await page.locator('#key a').count(),id==='festival'?1:0)
        assert.ok(await page.locator('#survey').evaluate(el=>el.scrollWidth<=el.clientWidth))
      }
      await picker.selectOption('home')
      await page.locator('#station').press('Home')
      await page.locator('#station').press('ArrowRight')
      assert.equal(new URL(page.url()).hash,'#home/1')
      await page.reload()
      await page.waitForSelector('#survey',{timeout:60000})
      assert.equal(await picker.inputValue(),'home')
      assert.equal(await page.locator('output').innerText(),'1 м')
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'-home-'+(mobile?'phone':'desktop')+'.png',fullPage:true})
      assert.deepEqual(errors,[])
      await page.close()
    }
  }finally{await browser.close()}
}finally{await server.stop()}
