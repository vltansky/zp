// Draws every icon and the store banners from the two vector files of the logo:
// node tools/appIcons.mjs
import {readFile,writeFile} from 'node:fs/promises'
import {withBrowser} from '../qa/harness.mjs'

const icon=await readFile('assets/misto-ua-icon.svg','utf8'),logo=await readFile('assets/misto-ua-logo.svg','utf8')
// Android and the web cut a maskable icon to a circle, so the name keeps to the middle of it.
const maskable=icon.replace('<g id="name">','<g id="name" transform="translate(56 56) scale(.78)">')
const android='android/app/src/main/res/',store='store/fastlane/metadata/android/'

async function draw(page){
  async function picture(path,width,height,body){
    await page.setViewportSize({width,height})
    await page.setContent(`<style>*{margin:0}body{width:${width}px;height:${height}px;overflow:hidden}svg{display:block}</style>${body}`)
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
    await writeFile(path,await page.screenshot({omitBackground:true}))
  }
  const square=(path,size,svg=icon)=>picture(path,size,size,svg.replace('<svg ',`<svg width="${size}" height="${size}" `))

  await square('public/zp-192.png',192)
  await square('public/zp-512.png',512)
  await square('public/zp-maskable.png',512,maskable)
  await square('assets/misto-ua-icon-180.png',180)
  await square(android+'drawable-nodpi/icon_maskable.png',512,maskable)
  await square(android+'mipmap-xxxhdpi/ic_launcher.png',192)
  await square('ios/Zaporizhzhia/Assets.xcassets/AppIcon.appiconset/icon.png',1024)
  await square('desktop/build/icon.png',512)
  // macOS does not round icons itself. 824 of 1024 is Apple's grid.
  await picture('desktop/build/icon-mac.png',1024,1024,`<div style="margin:100px;width:824px;height:824px;border-radius:185px;overflow:hidden">${icon}</div>`)
  const view='data:image/webp;base64,'+await readFile('public/lobby/bridge-winter.webp','base64')
  for(const [lang,line] of [['uk','Запоріжжя 2015–2016 років у 3D'],['en-US','Zaporizhzhia of 2015–2016 in 3D']]){
    const images=store+lang+'/images/'
    await square(images+'icon.png',512)
    await picture(images+'featureGraphic.png',1024,500,`<img src="${view}" style="position:absolute;width:1024px;height:500px;object-fit:cover;object-position:0 30%">
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,#1a1230cc,#1a123066 60%,#1a123000)"></div>
      <div style="position:absolute;left:56px;top:104px;width:560px">${logo}</div>
      <p style="position:absolute;left:66px;top:360px;color:#fff;font:600 30px Inter,sans-serif">${line}</p>`)
  }
}
await withBrowser(async browser=>draw(await browser.newPage()))
