// A release removes the files of the previous one from the site. The photo album must
// still open in a tab that is older than that, and say what to do when it cannot.
import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'
import {previewServer} from './servers.mjs'

const files=/\/assets\/photo(Gallery|Card|Store|Delivery)-[^/]+\.js/
const site=await previewServer()

async function visit(browser,early){
  let gone=false
  const taken=new Set()
  const {page,errors}=await openGame(browser,{base:site.game,hash:'home',viewport:{width:500,height:400},noRaster:true,serviceWorkers:'block',
    setup:page=>page.route(files,route=>{
      if(gone||early)return route.fulfill({status:404,body:''})
      taken.add(files.exec(route.request().url())[1])
      return route.continue()
    })})
  await page.evaluate(()=>{
    sim.ui.photo.toggle()
    // The card of the last shot hides the toast.
    sim.ui.photo.card={hide(){window.cardHidden=true}}
  })
  if(!early){
    for(const deadline=Date.now()+90_000;taken.size<4;){
      assert.ok(Date.now()<deadline,'the photo files were not taken in advance: '+[...taken])
      await page.waitForTimeout(500)
    }
    await page.waitForTimeout(1000)
    gone=true
  }
  await page.evaluate(()=>document.querySelector('#openPhotoGallery').click())
  if(early){
    await page.waitForFunction(()=>/Перезавантажте|Reload/.test(document.querySelector('#toast').textContent))
    assert.equal(await page.evaluate(()=>window.cardHidden),true)
  }else await page.waitForFunction(()=>document.querySelector('#photoGallery')?.open)
  assert.deepEqual(errors,[])
  await page.close()
}

try{
  await withBrowser(browser=>Promise.all([visit(browser,false),visit(browser,true)]))
}finally{await site.stop()}
console.log('The album opens after a release, and a missing file is explained')
