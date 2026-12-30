import assert from 'node:assert/strict'
import {withBrowser,openGame,loadGame} from './harness.mjs'
import {mkdir,readFile} from 'node:fs/promises'

const [file,out='dist/photoSharing']=process.argv.slice(2)
await mkdir(out,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,hash:'walk-back',viewport:{width:1280,height:800},frames:5,
    init:()=>{
      Object.defineProperties(navigator,{
        clipboard:{value:{writeText:async text=>{
          if(window.denyClipboard)throw new Error('Clipboard denied')
          window.caption=text
        },write:async([item])=>{
          if(window.denyClipboard)throw new Error('Clipboard denied')
          window.copied=await item.getType('image/png')
        }}},
        canShare:{value:({files})=>!window.noShare&&files[0] instanceof File},
        share:{value:async({files})=>{window.shared=files[0].type}},
      })
      window.open=url=>{throw new Error('Unexpected link share: '+url)}
    }})
  await page.keyboard.press('p')
  await page.locator('#shutter').click()
  await page.locator('#openPhotoGallery').click()
  const album=page.locator('#photoGallery')
  await album.locator('img').waitFor({state:'visible'})
  await page.screenshot({path:out+'/gallery.png'})
  await album.locator('[data-share]').click()
  assert.equal(await page.evaluate(()=>window.shared),'image/png')
  const telegram=album.locator('[data-telegram]')
  const help=album.locator('[data-telegram-help]')
  await telegram.click()
  await help.waitFor({state:'visible'})
  assert.ok(await album.locator('img').evaluate(async img=>{
    const expected=new Uint8Array(await fetch(img.src).then(r=>r.arrayBuffer()))
    const actual=new Uint8Array(await window.copied.arrayBuffer())
    return window.copied.type==='image/png'&&actual.length===expected.length&&actual.every((x,i)=>x===expected[i])
  }))
  await page.screenshot({path:out+'/telegram.png'})
  await page.evaluate(()=>{window.denyClipboard=true})
  const download=page.waitForEvent('download')
  await telegram.click()
  assert.match((await download).suggestedFilename(),/\.png$/)
  await page.evaluate(()=>{window.denyClipboard=false;window.shared=null;document.body.classList.add('touchUi')})
  await telegram.click()
  assert.equal(await page.evaluate(()=>window.shared),'image/png')
  await page.evaluate(()=>document.body.classList.remove('touchUi'))
  const link=await album.locator('input').inputValue()
  assert.ok(link.startsWith('https://www.vltansky.com/zp/?season=summer#photo/'))
  const post=album.locator('[data-post]')
  const instagram=album.locator('[data-instagram-help]')
  const exportFile=async(button,extension)=>{
    const event=page.waitForEvent('download')
    await button.click()
    const result=await event
    assert.ok(result.suggestedFilename().endsWith(extension))
    return result
  }
  const png=await exportFile(post,'.png')
  const original=await album.locator('img').evaluate(async img=>{
    const reader=new FileReader()
    const blob=await fetch(img.src).then(response=>response.blob())
    return new Promise(resolve=>{
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.readAsDataURL(blob)
    })
  })
  await png.saveAs(out+'/post.png')
  assert.deepEqual(await readFile(out+'/post.png'),Buffer.from(original,'base64'))
  assert.equal(await instagram.locator('a').getAttribute('href'),'https://www.instagram.com/')
  await page.screenshot({path:out+'/instagram.png'})
  await instagram.locator('button').click()
  assert.match(await page.evaluate(()=>window.caption),/Запоріжжя|Zaporizhzhia/)
  assert.ok((await page.evaluate(()=>window.caption)).endsWith(link))
  await page.evaluate(()=>{window.denyClipboard=true})
  await instagram.locator('button').click()
  assert.equal(await instagram.locator('textarea').inputValue(),await page.evaluate(()=>window.caption))
  await page.evaluate(()=>{window.denyClipboard=false})
  await exportFile(album.locator('[data-story]'),'.jpg')
  await album.locator('[data-download]').waitFor({state:'visible'})
  await album.locator('[data-share]').click()
  assert.equal(await page.evaluate(()=>window.shared),'image/jpeg')
  await telegram.click()
  await help.waitFor({state:'visible'})
  assert.deepEqual(await page.evaluate(async()=>{
    const image=await createImageBitmap(window.copied)
    const result=[window.copied.type,image.width,image.height]
    image.close()
    return result
  }),['image/png',1080,1920])
  await page.setViewportSize({width:390,height:844})
  assert.ok(await album.evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.screenshot({path:out+'/narrow.png'})
  const reel=album.locator('[data-reel]')
  if(await reel.isVisible()){
    await exportFile(reel,'.mp4')
    await album.locator('video').waitFor({state:'visible'})
    await telegram.click()
    assert.equal(await page.evaluate(()=>window.shared),'video/mp4')
  }
  await page.evaluate(()=>{window.shared=null;document.body.classList.add('touchUi')})
  await post.click()
  assert.equal(await page.evaluate(()=>window.shared),'image/png')
  assert.ok(await instagram.locator('a').isHidden())
  await album.locator('[data-story]').click()
  await page.waitForFunction(()=>window.shared==='image/jpeg')
  assert.ok(await album.evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.screenshot({path:out+'/instagram-mobile.png'})
  await page.evaluate(()=>{window.noShare=true;window.shared=null})
  await post.click()
  assert.ok(await album.locator('[data-share]').isHidden())
  assert.equal(await page.evaluate(()=>window.shared),null)
  await exportFile(album.locator('[data-original]'),'.png')
  const state=()=>page.evaluate(()=>[sim.ui.photo.active,...sim.cam.position.toArray(),sim.ui.photo.yaw,sim.ui.photo.pitch,sim.cam.fov,sim.sky.hour,sim.sky.weather])
  const before=await state()
  await page.goto('about:blank')
  await loadGame(page,{file,hash:new URL(link).hash.slice(1),frames:5})
  const after=await state()
  console.log({before,after})
  assert.equal(after[0],true)
  before.forEach((v,i)=>typeof v==='number'?assert.ok(Math.abs(after[i]-v)<.001):assert.equal(after[i],v))
  assert.deepEqual(errors,[])
})
