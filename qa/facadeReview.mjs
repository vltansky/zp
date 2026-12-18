import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'

const root=resolve(process.argv[2]??'dist/facades')
const summary=JSON.parse(await readFile(resolve(root,'summary.json'),'utf8'))
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1380,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(resolve(root,'index.html')).href)
  const menu=page.getByLabel('Набор фотографий')
  const ids=await menu.locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean))
  assert.equal(ids.length,summary.views)
  for(const id of ids){
    await menu.selectOption(id)
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
    assert.equal(await page.locator('img').count(),2,id)
    if(id==='alef'){
      const text=await page.locator('section').innerText()
      assert.match(text,/ограды повалены/)
      assert.doesNotMatch(text,/SSIM кадра/)
    }
    const band=page.getByRole('checkbox')
    if(await band.count()){
      await band.check()
      await page.waitForSelector('svg polygon')
      assert.equal(await page.locator('svg polygon').count(),2,id)
    }
  }
  if(summary.groups){
    const groups=page.getByLabel('Типовые фасады')
    assert.equal(await groups.locator('option').count(),summary.groups+1)
    await groups.selectOption({index:1})
    assert.match(await page.locator('section').innerText(),/Похожая геометрия/)
  }
  if(ids.includes('alef'))await menu.selectOption('alef')
  await page.getByText('Весь город',{exact:true}).click()
  for(const [width,height] of [[1380,900],[390,844]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),width)
    await page.screenshot({path:resolve(root,'review-'+width+'.png')})
  }
  assert.deepEqual(errors,[])
  console.log('Verified',ids.length,'photo pairs and',summary.groups,'group options')
}finally{
  // Close the Chrome owned by this check even after a failed decode.
  await browser.close()
}
