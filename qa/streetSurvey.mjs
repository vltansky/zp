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
      const ids=await picker.locator('optgroup:first-child option').evaluateAll(options=>options.map(o=>o.value))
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
      await picker.selectOption('festival')
      await toggle.check()
      const marker=page.locator('.pin').first()
      const entry=page.locator('.entry').first()
      if(mobile){
        assert.ok((await page.locator('#readout').boundingBox()).y<(await entry.boundingBox()).y)
        assert.ok((await marker.boundingBox()).width>=24)
      }
      const before=await page.locator('output').innerText()
      if(mobile)await marker.tap()
      else await marker.click()
      assert.ok(await entry.innerText().then(s=>s.includes('Орієнтовно 5')))
      assert.ok(await entry.locator('button').evaluate(b=>b===document.activeElement))
      assert.equal(await page.locator('output').innerText(),before)
      await entry.locator('button').click()
      assert.equal(await picker.inputValue(),'b60908530')
      const houses=await picker.locator('optgroup:last-child option').evaluateAll(options=>options.map(o=>o.value))
      assert.equal(houses.length,60)
      for(const id of mobile?['b60905911','b143232568']:houses){
        await picker.selectOption(id)
        assert.ok((await entry.innerText()).includes('OSM '+id.slice(1)),id)
        assert.equal(await page.locator('#arrival').isVisible(),false)
        assert.equal(await page.locator('.outline').isVisible(),true)
        assert.equal(await page.locator('header a').getAttribute('href'),'https://www.openstreetmap.org/way/'+id.slice(1))
        assert.ok(await page.locator('#survey').evaluate(el=>el.scrollWidth<=el.clientWidth))
        if(id==='b60905911')assert.ok((await entry.innerText()).includes('Закрито деревами'))
        if(id==='b475603812')assert.ok((await entry.innerText()).includes('2011 рік'))
        if(process.argv[2]&&id==='b143232568')await page.screenshot({path:process.argv[2]+'-yatsenka-'+(mobile?'phone':'desktop')+'.png',fullPage:true})
      }
      await picker.selectOption('b143232568')
      await page.reload()
      await page.waitForSelector('#survey',{timeout:60000})
      assert.equal(await picker.inputValue(),'b143232568')
      assert.ok((await entry.innerText()).includes('Орієнтовно 10'))
      if(process.argv[2]){
        await entry.evaluate(el=>el.scrollIntoView({block:'center'}))
        await page.screenshot({path:process.argv[2]+'-card-'+(mobile?'phone':'desktop')+'.png'})
      }
      await toggle.uncheck()
      assert.equal(await marker.isVisible(),false)
      assert.equal(await entry.isVisible(),false)
      assert.equal(await page.locator('.outline').isVisible(),true)
      await page.goto(url+'?survey&lang=en#b143232568/40',{timeout:90000})
      await page.waitForSelector('#survey',{timeout:60000})
      assert.equal(await picker.inputValue(),'b143232568')
      assert.match(await entry.innerText(),/About 10/)
      assert.doesNotMatch(await page.locator('#survey').innerText(),/[а-яіїєґ]/iu)
      await picker.selectOption('festival')
      assert.match(await page.locator('#readout').innerText(),/10\.05 m/)
      assert.doesNotMatch(await page.locator('#survey').innerText(),/[а-яіїєґ]/iu)
      assert.deepEqual(errors,[])
      await page.close()
    }
  }finally{await browser.close()}
}finally{await server.stop()}
