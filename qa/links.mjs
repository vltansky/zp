import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile, writeFile} from 'node:fs/promises'
import {withBrowser,watchErrors,loadGame,freshStandalone,patience} from './harness.mjs'
import {square} from '../src/blockLayout.ts'

const root=new URL('../dist/',import.meta.url)
const game=await freshStandalone()
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const cameras=JSON.parse(await readFile(new URL('quarterViews.json',import.meta.url)))
await mkdir(new URL('../dist/validation/',import.meta.url),{recursive:true})
const launches=[]
await withBrowser(async browser=>{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  page.setDefaultTimeout(patience)
  const errors=watchErrors(page,{console:true})
  async function check(id,expected) {
    const frame=await page.evaluate(()=>window.sim?.stats.frames??0)
    await page.waitForFunction(f=>window.sim?.stats.frames>f+6&&!sim.district.queue.length,frame)
    const state=await page.evaluate(()=>{
      const {player:p,world,sky,cam,ui}=sim
      return {x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,free:p.free(p.x,p.z),hour:sky.hour,weather:sky.weather,
        eye:cam.position.y-world.ground(p.x,p.z),fov:cam.fov,selected:ui.atlas.selection.id}
    })
    launches.push({id,...state})
    for(const key of ['x','z','yaw','pitch','fov'])assert.ok(Math.abs(state[key]-expected[key])<.001,id+' '+key+' '+state[key])
    assert.ok(state.free&&Math.abs(state.eye-1.64)<.05,id+' eye '+state.eye)
    if(id==='map')assert.equal(state.selected,'april')
    else {
      assert.equal(state.hour,expected.hour)
      assert.equal(state.weather,expected.weather??'Clear')
    }
  }
  // Changing just the fragment in one tab would skip the game's cold start.
  for(const id of ['left','corner-up','view2019','stand','path','to-yard','school','bypass','four-back','patriot-close','patriot-yard','twins','spire-fit']){
    await loadGame(page,{file:game,query:'qa&view='+id,hash:id,frames:false,noRaster:'runner'})
    await check(id,cameras.find(c=>c.id===id))
    console.log(id)
  }
  await page.keyboard.press('Shift+m')
  await page.locator('#list button').nth(4).click()
  await page.locator('#go').click()
  await check('map',square)
  assert.deepEqual(errors,[])
  await writeFile(new URL('validation/links.json',root),JSON.stringify({sha256,errors,launches},null,2)+'\n')
  console.log(launches.length,'starts including the map verified')
})
