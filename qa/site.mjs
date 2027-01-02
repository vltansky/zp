import cameras from './cameras.json' with {type:'json'}
import stalevarivViews from './stalevarivCafeViews.json' with {type:'json'}
import reveals from './revealViews.json' with {type:'json'}
import shoreViews from './shoreViews.json' with {type:'json'}
import platformViews from './platformViews.json' with {type:'json'}
import surveyViews from './archSurveyViews.json' with {type:'json'}
import archViews from './archViews.json' with {type:'json'}
import avenueViews from './sobornyiViews.json' with {type:'json'}
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
// Only this integration check needs the site's generated Wix handler.
const entry = new URL('../../vltansky.com/.wix/site-server/entry.mjs', import.meta.url)
const {default:handler} = await import(entry.href)

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4173')
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname))
await mkdir('dist/site', {recursive:true})

// Preview has an SPA fallback. Exercise the actual generated folder handler
// separately so a portfolio response cannot make a missing route look valid.
for (const path of ['/zp','/zp/','/zp-absent']) {
  const res = await handler.fetch(new Request(new URL(path,base)))
  assert.equal(res.status,path==='/zp-absent'?404:200,path)
  if(res.ok) assert.match(await res.text(),/Misto UA · Запоріжжя, яке ми пам’ятаємо/)
}
await withBrowser(async browser=>{
  const errors = []
  const page = await browser.newPage({viewport:{width:1280,height:800}})
  page.on('pageerror',error=>errors.push(error.message))
  // A broken terrain shader can still produce frames and a free camera.
  // WebGL reports compilation failures to the console rather than pageerror.
  page.on('console',message=>{
    if(message.type()==='error'&&/THREE.WebGLProgram|Shader Error|shader is not compiled/i.test(message.text()))
      errors.push(message.text().slice(0,500))
  })
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  page.on('requestfailed',r=>errors.push(r.url()))
  for(const [path,label,id] of [['/zp','start','april'],['/zp/','slash','april'],['/zp/#home','home','home'],['/zp/#walk','walk','home'],['/zp/#walk-back','walk-back','april'],['/zp/#rainbow','rainbow','rainbow'],['/zp/#dk','dk','dk'],['/zp/#prince','prince','prince'],['/zp/#damba','damba','damba'],['/zp/#circus','circus','circus'],['/zp/#festival','festival','festival'],['/zp/#metalurh','metalurh','metalurh'],['/zp/#city-hall','city-hall','city-hall'],['/zp/#dovzhenko','dovzhenko','dovzhenko'],['/zp/#route-kiosk','route-kiosk','april']]){
    const url=new URL(path,base)
    // A fragment-only navigation keeps the previous world alive. Test a fresh launch.
    url.search='qa&view='+label
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    assert.match(await page.title(),/Запоріжжя/)
    await page.waitForFunction(()=>window.sim?.stats.frames>6&&!window.sim.district.queue.length)
    const state=await page.evaluate(()=>{
      const {ui,player,renderer}=window.sim
      return [ui.atlas.selection.id,player.free(player.x,player.z),renderer.getContext().isContextLost(),player.drive]
    })
    assert.deepEqual(state,[id,true,false,label==='start'||label==='slash'])
    if(label.startsWith('walk'))assert.ok(await page.evaluate(()=>sim.ui.atlas.guide?.metres>400))
    const asset=await page.locator('script[src]').first().getAttribute('src')
    assert.ok(asset.startsWith('/zp/assets/'))
    assert.match((await page.request.get(new URL(asset,base).href)).headers()['content-type'],/javascript/)
    await page.screenshot({path:'dist/site/'+label+'.png'})
    console.log(path,state,asset)
    if(id==='home'){
      await page.keyboard.press('Shift+m')
      await page.locator('#places').waitFor()
      assert.equal(await page.locator('#list button').count(),cameras.length)
      await page.keyboard.press('Escape')
      // The menu gesture starts both audio imports. Navigating before they
      // complete aborts valid asset requests and masks real network failures.
      await page.waitForFunction(()=>!!sim.ui.ambience&&!!sim.ui.engine)
    }
  }
  // Smoke-test each street entrance here. The full reverse and night
  // camera sweep runs separately against the standalone build.
  const links=[...stalevarivViews.filter(v=>!v.id.endsWith('-side')).map(v=>({v,hash:'stalevariv-'+v.id})),
    ...platformViews.filter(v=>v.id==='stometrivka'||v.id==='market-return'||v.id==='metal-190'||v.id==='metal-blocks'||v.id.startsWith('stairs-')||v.id.endsWith('-walk')).map(v=>({v,hash:'stop-'+v.id})),
    ...avenueViews.map(v=>({v,hash:'sobornyi-'+v.id})),
    ...reveals.filter(v=>['tre-portrait','fan-front','f87141809-0-night'].includes(v.id)).map(v=>({v,hash:'facade-'+v.id})),
    ...shoreViews.filter(v=>['arch','steel-walk','preobrazhensky','old-dnipro','east-tower','quay','palace','canopy'].includes(v.id)).map(v=>({v,hash:'river-'+v.id})),
    ...[...archViews,...surveyViews].filter(v=>v.id.startsWith('avenue')||v.id==='petishkin190'||v.id.endsWith('High')||['znuSide','joint192','cafe153','aprilGallery','metalurhGate','dumka','clock171','meat','metal9','sichTower','roses216','roses218Side','arches222','gallery228','pairs234','slab150','gap163553678e0a','metal16','metal24','afina'].includes(v.id)).map(v=>({v,hash:'arch-'+v.id}))]
  for(const {v,hash} of links){
    const url=new URL('/zp/?qa='+v.id+'#'+hash,base)
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.sim?.stats.frames>6&&!window.sim.district.queue.length)
    const state=await page.evaluate(()=>{
      const {player:p,sky,renderer}=window.sim
      return {x:p.x,z:p.z,hour:sky.hour,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    })
    assert.ok(Math.hypot(state.x-v.x,state.z-v.z)<.01&&state.free&&!state.lost,v.id)
    assert.ok(Math.abs(state.hour-(v.hour??14))<.1,v.id)
    console.log(url.hash,state)
  }
  assert.deepEqual(errors,[])
})
