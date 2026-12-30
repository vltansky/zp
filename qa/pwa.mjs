import assert from 'node:assert/strict'
import {launchProfile} from './harness.mjs'
import {previewServer} from './servers.mjs'

// Check the deployed paths and real worker, independently of the mobile menu mocks.
const server=await previewServer()
try{
  const context=await launchProfile({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    const page=await context.newPage()
    const session=await page.context().newCDPSession(page)
    await page.goto(server.game,{waitUntil:'domcontentloaded'})
    const manifest=await session.send('Page.getAppManifest')
    assert.equal(manifest.url,server.game+'manifest.webmanifest')
    assert.deepEqual(manifest.errors,[])
    for(const icon of JSON.parse(manifest.data).icons){
      const size=await page.evaluate(async src=>{
        const image=new Image()
        image.src=src
        await image.decode()
        return image.naturalWidth+'x'+image.naturalHeight
      },new URL(icon.src,manifest.url).href)
      assert.equal(size,icon.sizes)
    }
    await page.touchscreen.tap(195,420)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    const {installabilityErrors}=await session.send('Page.getInstallabilityErrors')
    assert.deepEqual(installabilityErrors,[])
    await page.context().setOffline(true)
    const offline=await page.goto(server.game+'?retry#festival/76')
    assert.equal(offline.status(),503)
    assert.ok(offline.fromServiceWorker())
    await page.context().setOffline(false)
    const [retry]=await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.locator('button').click()])
    assert.equal(retry.status(),200)
    assert.equal(page.url(),server.game+'?retry#festival/76')
    console.log('Game manifest, installability and offline retry checked')
  }finally{await context.close()}
}finally{await server.stop()}
