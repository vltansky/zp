import {visitPlace} from './placeMenu.mjs'
import {driveGaps,sampleDrive} from './driveGaps.mjs'
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {createHash} from 'node:crypto'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const sha256=createHash('sha256').update(await readFile(new URL('../dist/Zaporizhzhia.html',import.meta.url))).digest('hex')
const dir=fileURLToPath(new URL('../dist/'+(process.argv[2]||'checks')+'/',import.meta.url))
await mkdir(dir,{recursive:true})
const browser=await launch({throttle:true})
// The no-teleport sweep presses R, which intentionally switches on live radio.
// Simulate offline play so we still catch every attempted HTTP request.
const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
const events=[],errors=[]
// Hold the bounded set of PNGs until Chrome releases its temporary
// profile. Writing both at once can exhaust free space during a run.
const shots=new Map()
const shot=async name=>{shots.set(name,await page.screenshot())}
const frames=async n=>page.waitForFunction(f=>sim.stats.frames>=f,await page.evaluate(n=>sim.stats.frames+n,n))
const settle=async()=>{await frames(4);await page.waitForFunction(()=>sim.district.queue.length===0);await frames(3)}
const log=(name,data)=>{events.push({name,...data});console.log(name,data)}
const status=()=>page.evaluate(()=>{
  const p=sim.player
  return {x:p.x,z:p.z,y:p.y,speed:p.speed,heading:p.yaw,drive:p.drive,free:p.free(p.x,p.z),tiles:sim.district.pages.size}
})
const cameraOffset=()=>page.evaluate(()=>{
  const {player:p,cam}=sim
  return Math.hypot(cam.position.x-p.x,cam.position.z-p.z)
})
const hold=async(key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key)}
const press=async key=>{await page.keyboard.press(key);await frames(3)}
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(r.url().startsWith('http'))errors.push('External resource request')})
try{
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  await settle()
  const arrival=await status()
  for(const key of ['r',...'0123456789']){
    await page.keyboard.press(key)
    const {x,z,drive}=await status()
    assert.deepEqual([x,z,drive],[arrival.x,arrival.z,arrival.drive],key+' must not teleport')
  }
  log('Poliak Square car',arrival)
  assert.equal(await page.evaluate(()=>sim.ui.atlas.selection.id),'april')
  assert.ok(Math.hypot(arrival.x-69,arrival.z+478)<3&&Math.cos(arrival.heading-2.255)>.99,'faces the two towers on Sobornyi')
  assert.ok(await page.evaluate(()=>sim.world.street(sim.player.x,sim.player.z,false,true).d<.01),'centred in the middle lane')
  // Moving traffic may already be passing through the stationary spawn.
  // Check the whole car against the street and static obstacles regardless.
  assert.ok(arrival.drive&&await page.evaluate(()=>{
    const p=sim.player
    if(!p.ghost||!p.free(p.x,p.z,true,p.yaw,true))return false
    let traffic=false
    for(const d of p.discs){
      const x=p.x+Math.sin(p.yaw)*d,z=p.z-Math.cos(p.yaw)*d
      if(p.world.wet(x,z,p.y))return false
      if(p.trafficAt(x,z,p.girth))traffic=true
    }
    return traffic||p.free(p.x,p.z)
  }),'a fresh car is ghosted and clear of the environment')
  assert.ok(await page.evaluate(()=>sim.car.visible&&!sim.walker.body.visible))
  assert.ok(await cameraOffset()>2.15,'the car is framed on launch')
  await shot('opening')
  // Changing the light count recompiles receiving materials on the first slow frame.
  const casters=()=>page.evaluate(()=>sim.sky.scene.children.filter(o=>o.isDirectionalLight&&o.visible&&o.castShadow).length)
  const full=await casters()
  await page.evaluate(()=>sim.sky.reduce(true))
  assert.equal(await casters(),full)
  await page.evaluate(()=>sim.sky.reduce(false))
  assert.deepEqual(await page.evaluate(()=>[sim.sky.hour,sim.sky.weather,sim.sky.scene.fog.density]),[8,'Clear',0])
  const originalHour=await page.evaluate(()=>sim.sky.hour)
  const beam=()=>page.evaluate(()=>sim.sky.headlights.position.toArray())
  await page.evaluate(()=>{sim.sky.hour=21.5;sim.sky.set()})
  await frames(3)
  const lit=await beam()
  await page.evaluate(()=>sim.player.view=2.55)
  await frames(3)
  assert.deepEqual(await beam(),lit,'orbiting a parked car leaves its beams fixed')
  await page.evaluate(hour=>{sim.player.view=0;sim.sky.hour=hour;sim.sky.set()},originalHour)
  // Lens materials consume the restored daylight in the next render.
  await frames(3)
  assert.ok(await page.evaluate(()=>sim.car.getObjectByName('Underbody')?.visible))
  // Only the 2109 uses the separate brake lens material. The opening car is a Tavria.
  await press('v');await press('3')
  const lens=()=>page.evaluate(()=>sim.car.getObjectByName('Red lenses').material.emissiveIntensity)
  const running=await lens()
  await page.keyboard.down('Space');await frames(3)
  assert.ok(await lens()>running)
  await page.keyboard.up('Space');await frames(3)
  assert.equal(await lens(),running)
  await page.mouse.move(600,400)
  const view=await page.evaluate(()=>sim.player.view)
  await page.mouse.move(710,400,{steps:4})
  assert.ok(await page.evaluate(v=>Math.abs(sim.player.view-v)>.2,view),'mouse looks without a button')
  // V opens the transport chooser. Card n + 2 drives garage model n.
  for(const [card,name] of [['4','ЗАЗ-1102 Таврія'],['5','Daewoo Nexia'],['6','ЗАЗ-968М Запорожець'],['7','ЗАЗ-965 Запорожець'],['q','Daewoo Lanos'],['2','VAZ-2107'],['3','ВАЗ-2109']]){
    await press('v')
    assert.ok(await page.evaluate(()=>!document.querySelector('#chooser').hidden),'V opens the transport chooser')
    await press(card)
    assert.ok(await page.evaluate(()=>sim.player.drive&&document.querySelector('#chooser').hidden))
    // Wheel blur stays attached while models swap, so child order changes.
    assert.ok(await page.evaluate(name=>sim.car.children.some(o=>o.name===name&&o.visible),name),name)
    assert.ok(await page.evaluate(()=>sim.car.getObjectByName('Seated driver')?.visible))
    assert.ok(await page.evaluate(()=>sim.car.getObjectByName('WheelFrontLeft')?.visible))
  }
  await press('e')
  assert.ok((await status()).drive,'E leaves the driver at the wheel')
  await press('f')
  assert.ok(await page.evaluate(()=>sim.player.byCar&&sim.car.visible&&!sim.walker.body.visible
    &&sim.car.getObjectByName('Seated driver')?.visible===false),'F leaves the empty car visible in first person')
  await visitPlace(page)
  const start=await status()
  assert.ok(start.free&&await page.evaluate(()=>Math.hypot(sim.city.places[0].p[0]-sim.player.x,sim.city.places[0].p[1]-sim.player.z)<.05),'The Places menu returns to the walkable home position')
  assert.ok(await cameraOffset()<.01,'walking camera stays at eye level')
  await press('Shift+m')
  await shot('map')
  await page.locator('#layer').click();await shot('satellite')
  assert.ok(await page.evaluate(()=>sim.ui.atlas.satellite&&sim.ui.atlas.image.naturalWidth>1000))
  await page.locator('#layer').click()
  await page.locator('#pose').click();await settle()
  const angle=await status()
  const [pose]=JSON.parse(await readFile(new URL('cameras.json',import.meta.url),'utf8'))
  assert.ok(Math.hypot(angle.x-pose.x,angle.z-pose.z)<.02 && Math.abs(angle.heading-pose.yaw)<.001 && angle.free)
  log('Home photo position',angle)
  await page.setViewportSize({width:860,height:1200});await press('h');await settle();await shot('oblique')
  await page.setViewportSize({width:1280,height:800});await press('h');await press('Shift+m')
  await page.locator('#list button').nth(5).click()
  await page.locator('#mark').click();await settle()
  assert.ok(await page.locator('#goal').isVisible())
  await page.locator('#goal').click();await page.waitForFunction(()=>!sim.ui.atlas.goal)
  await press('Shift+m')
  await page.locator('#go').click()
  await settle()
  const tele=await status()
  log('Boulevard map teleport',tele)
  assert.ok(Math.hypot(tele.x-466,tele.z+101)<6)
  for(const [name,x,z] of [['Арка з плющем',pose.x,pose.z],['Ворота',0,-105.04],['Подвір’я',-24,-123.5],['Кіоск',-6,-194]]){
    await visitPlace(page,name);await settle()
    const place=await status()
    assert.ok(Math.hypot(place.x-x,place.z-z)<.02&&!place.drive&&place.free)
    log('Home view '+name,place)
  }
  await visitPlace(page);await settle()
  // Any mouse move turns, so measure from the drag start, not the menu button.
  await page.mouse.move(507,304);const grab=await status()
  await page.mouse.down();await page.mouse.move(585,352,{steps:4});await page.mouse.up()
  const turned=await status()
  assert.ok(Math.abs(turned.heading-grab.heading)>.1)
  await visitPlace(page)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>sim.walker.motion==='Walk'&&!sim.walker.body.visible)
  await page.waitForFunction(()=>Math.hypot(sim.player.x-36,sim.player.z+166.5)>.25)
  await page.keyboard.up('w')
  const step=await status();log('Walk',step)
  assert.ok(Math.hypot(step.x-start.x,step.z-start.z)>.18)
  await visitPlace(page)
  await page.keyboard.down('s')
  await page.waitForFunction(()=>sim.walker.motion==='Walk'&&!sim.walker.body.visible&&sim.player.x>36.55)
  const facing=await page.evaluate(()=>sim.walker.body.rotation.y)
  await page.keyboard.up('s')
  await page.waitForFunction(()=>sim.walker.motion==='Idle')
  await frames(18)
  const sameDirection=await page.evaluate(facing=>Math.cos(sim.walker.body.rotation.y-facing),facing)
  assert.ok(sameDirection>.98,'the avatar keeps facing its last walking direction when it stops')
  await visitPlace(page)
  await page.keyboard.down('Shift');await page.keyboard.down('w')
  await page.waitForFunction(()=>sim.walker.motion==='Run'&&!sim.walker.body.visible)
  await page.waitForFunction(()=>Math.hypot(sim.city.places[0].p[0]-sim.player.x,sim.city.places[0].p[1]-sim.player.z)>9,undefined,{timeout:10000})
  await page.waitForFunction(()=>{const p=sim.player;return !p.free(p.x+Math.sin(p.yaw)*.22,p.z-Math.cos(p.yaw)*.22)},{},{timeout:8000})
  await page.waitForTimeout(320);await page.keyboard.up('w');await page.keyboard.up('Shift')
  await page.waitForFunction(()=>sim.walker.motion==='Idle')
  const wall=await status()
  log('Walk into home',wall)
  assert.ok(wall.free&&wall.z< -150)
  await shot('wall')
  await visitPlace(page);await press('e')
  assert.ok(!(await status()).drive,'E does not summon a car')
  await press('f');await settle()
  const a=await status()
  log('Drive mode',a);assert.ok(a.drive)
  assert.ok(await cameraOffset()>2.15,'driving camera frames the car from outside')
  assert.ok(await page.evaluate(()=>sim.car.visible&&!sim.walker.body.visible&&!!sim.car.getObjectByName('WheelFrontLeft')))
  await shot('chase')
  await page.keyboard.down('w')
  const moving=driveGaps(await page.evaluate(sampleDrive,2500))
  log('Home acceleration 1280x800 balanced',moving)
  const b=await status()
  assert.ok(await page.evaluate(()=>Math.abs(sim.car.getObjectByName('WheelFrontLeft').rotation.x)>.001))
  await page.keyboard.up('w');await hold('Space',1200);await frames(2)
  const c=await status()
  log('Drive',b);log('Brake',c)
  assert.ok(Math.hypot(b.x-a.x,b.z-a.z)>2&&b.free&&Math.abs(c.speed)<Math.abs(b.speed))
  await press('f');assert.equal((await status()).drive,false)
  await visitPlace(page);await press('c');await shot('settings')
  // The menu is localized. Graphics levels are indexed in the same
  // order as Atmosphere. Weather options have explicit string values.
  await page.selectOption('#quality',{index:2})
  await page.click('#tab-world');await page.click('[data-weather=Rain]')
  await page.locator('#hour').fill('23:59')
  assert.equal(await page.locator('#weatherClock').textContent(),'23:59')
  await page.locator('#time').fill('21')
  await press('Escape');await settle();await shot('rain')
  assert.ok(await page.evaluate(()=>sim.sky.drops.visible&&sim.sky.hour===21&&sim.sky.quality===2))
  await press('c');await page.selectOption('#quality',{index:1});await page.click('#tab-world');await page.click('[data-weather=Clear]')
  await page.locator('#time').fill('9.5');await press('Escape')
  assert.ok(await page.evaluate(()=>sim.sky.quality===1&&sim.sky.weather==='Clear'&&sim.sky.hour===9.5))
  await visitPlace(page)
  await settle()
  const result=await page.evaluate(async()=>{
    const samples=[],complete=[],gl=sim.renderer.getContext()
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    for(let n=0;n<126;n++){
      await new Promise(r=>requestAnimationFrame(r))
      if(n>5){
        samples.push(sim.stats.dt*1000)
        complete.push(performance.now())
      }
    }
    const actual=(complete.length-1)*1000/(complete.at(-1)-complete[0])
    samples.sort((a,b)=>a-b)
    return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown',frames:samples.length,fps:actual,median:samples[59],p95:samples[113],calls:sim.stats.draws,triangles:sim.stats.triangles}
  })
  log('Home 1280x800 balanced',result)
  await page.setViewportSize({width:390,height:844});await settle();await shot('mobile')
  await press('Shift+m');await shot('map-mobile');await press('Escape')
  await page.setViewportSize({width:1280,height:800})
  await press('h')
  for(const [name,x,z,yaw,pitch,hour] of [['courtyard',-19,-162,1.64,.175,16],['river',-1911.61,517.18,.67,.012,10]]){
    await page.evaluate(({x,z,yaw,pitch,hour})=>{
      const p=sim.player
      sim.sky.hour=hour;sim.sky.set()
      Object.assign(p,{x,z,yaw,pitch,y:sim.world.ground(x,z)})
    },{x,z,yaw,pitch,hour})
    await settle();await shot(name)
    const place=await status();log(name,place);assert.ok(place.free)
  }
  assert.deepEqual(errors,[])
  log('Completed',{ok:true})
} catch(e){
  await shot('error')
  console.error(e.message)
  errors.push(e.message);process.exitCode=1
} finally{
  console.log('Errors',errors)
  await browser.close()
  await writeFile(dir+'play.json',JSON.stringify({sha256,events,errors},null,2))
  for(const [name,bytes] of shots)await writeFile(dir+name+'.png',bytes)
}
