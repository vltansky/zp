import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {bundle} from './mount.mjs'
import {withBrowser} from './harness.mjs'

// Two real clients, including the actual HTML controls and rendered picnic
// props. Drive the avatars between stops directly to keep this check short.
const source=await bundle(`
  import * as T from 'three'
  import {multiplayer} from './src/multiplayer.ts'
  const cam=new T.PerspectiveCamera(),scene=window.scene=new T.Scene()
  const player=window.player={x:82,y:74,z:-455,yaw:0,drive:false,model:0,board(){this.drive=true},toggle(){this.drive=false}}
  const world={city:{places:[{id:'station',name:'Запоріжжя I',p:[5746,6098]}]},ground:()=>0}
  const crowd={guests(){},follow(){},forget(){},receive(){},snapshot(){}}
  const clips=['Idle','Walk','Run'].map(name=>new T.AnimationClip(name,1,[]))
  const atlas=window.atlas={}
  const controls=window.controls={player,atlas,photo:{active:false},release(){},mode(){},toast(text){window.notice=text}}
  const session=multiplayer(controls,crowd,scene,cam,[new T.Group()],new T.Group(),clips,()=>false)
  player.world=world
  window.move=(x,z)=>{Object.assign(player,{x,z});session.jump();tick()}
  window.tick=()=>session.frame(.15,performance.now(),true)
  setInterval(tick,150)
`)
await withBrowser(async browser=>{
  const context=await browser.newContext({viewport:{width:960,height:780}})
  const errors=[]
  async function tab(){
    const page=await context.newPage()
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<div id="ui"><dialog id="settings" class="pause"><nav class="rail"><button id="tab-summer">Літо з друзями</button></nav><div class="panes"><section role="tabpanel" id="pane-summer"><h3>Літо з друзями</h3><div id="summerCard"></div></section></div></dialog></div><select id="model" hidden></select><input type="range" max="24" step="any" id="time" hidden><select id="weather" hidden><option>Clear</option></select>'}))
    await page.goto('http://localhost/zp/?season=summer')
    await page.addStyleTag({content:await readFile('src/game.css','utf8')})
    await page.addScriptTag({content:source})
    return page
  }
  const a=await tab(),b=await tab()
  const both=[a,b]
  const click=(p,name)=>p.locator('#summerCard').getByRole('button',{name,exact:true}).click()
  const see=(p,text)=>p.locator('#summerCard').getByText(text,{exact:false}).first().waitFor()
  const walk=(x,z)=>Promise.all(both.map((p,i)=>p.evaluate(([x,z])=>move(x,z),[x+i*2,z])))
  const pair=async(left,right=left)=>{await click(a,left);await click(b,right)}
  const open=async p=>{
    await p.evaluate(()=>document.querySelector('#settings').showModal())
    await p.locator('#summerCard button').first().waitFor()
  }
  await a.locator('#speak').waitFor()
  for(const p of both){
    assert.equal(await p.locator('#cityChat :is(#tab-summer,#summerCard)').count(),0)
    assert.equal(await p.locator('#tab-summer').isVisible(),false)
  }
  if(process.argv[2])await a.screenshot({path:process.argv[2]+'/before.png',clip:{x:0,y:70,width:500,height:555}})
  await a.keyboard.press('u')
  assert.equal(await a.locator('#summerCard').isVisible(),false)
  await open(a)
  await a.locator('#summerCard button').first().click()
  await b.waitForFunction(()=>document.querySelector('#tab-summer').dataset.short==='Запрошення')
  assert.equal(await b.locator('#summerCard').isVisible(),false)
  await open(b)
  await click(b,'Ходімо!')
  await b.keyboard.press('Escape')
  await b.waitForFunction(()=>!document.querySelector('#summerCard').childElementCount)
  assert.equal(await b.locator('#tab-summer').isVisible(),false)
  await open(b)
  await pair('Передати м’яч')
  await click(a,'Передати м’яч')
  await see(b,'Паси · 3')
  await pair('Взяти ящик')
  assert.ok(await a.getByText('Здати ящик · +40 ₴').isDisabled())
  await click(a,'Маршрут')
  assert.deepEqual(await a.evaluate(()=>atlas.goal),[14.23,-336.79])
  await open(a)
  await walk(15,-335)
  await pair('Здати ящик · +40 ₴')
  await see(b,'Разом 80 ₴')
  await pair('Купити вугілля · 15 ₴','Купити продукти · 25 ₴')
  await see(a,'Разом 40 ₴')
  await a.evaluate(()=>{player.drive=true;tick()})
  await b.waitForFunction(()=>controls.rides.offered==='car')
  assert.ok(await b.evaluate(()=>controls.rides.board()))
  await click(b,'← Ліворуч')
  await a.waitForFunction(()=>window.notice?.includes('Ліворуч'))
  await click(a,'Скласти в багажник')
  await see(b,'У багажнику')
  await walk(-190,1756)
  await b.evaluate(()=>controls.rides.leave())
  await a.evaluate(()=>{player.drive=false;tick()})
  await click(b,'Розвантажити')
  await see(a,'✓ Поїздка')
  await pair('Поставити мангал','Розстелити плед')
  await pair('Розпалити вугілля','Нанизати овочі')
  await see(a,'На жару')
  assert.ok(await a.getByText('Перевернути шампури').isDisabled())
  if(process.argv[2])await a.screenshot({path:process.argv[2]+'/after.png',clip:{x:0,y:70,width:500,height:555}})
  await click(a,'Захід сонця')
  await b.waitForFunction(()=>document.querySelector('#time').valueAsNumber===19.75)
  await pair('Перевернути шампури','Зняти з вогню')
  await pair('Скуштувати')
  for(const page of both)await page.evaluate(()=>{player.swim={floating:true}})
  await pair('Скупатися')
  for(const page of both)await page.evaluate(()=>{player.swim=undefined})
  await see(a,'✓ Дніпро')
  await see(b,'Запоріжжя I')
  assert.ok(await b.getByText('Два квитки до моря · 40 ₴').isDisabled())
  await walk(5746,6098)
  await click(b,'Два квитки до моря · 40 ₴')
  await see(a,'Квитки в альбомі')
  await see(a,'Разом 0 ₴')
  await b.setViewportSize({width:375,height:680})
  await b.evaluate(()=>{document.body.classList.add('touchUi')})
  const bounds=await b.locator('#summerCard').boundingBox()
  assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=375)
  assert.equal(await b.locator('#cityLog div').count(),0)
  assert.ok(await a.evaluate(()=>scene.getObjectByName('summer-picnic').children.length>0))
  await click(b,'Завершити прогулянку')
  await see(a,'Запросити друга')
  for(const page of both){
    assert.ok(await page.evaluate(()=>!scene.getObjectByName('summer-picnic')))
    assert.equal(await page.evaluate(()=>Number(localStorage.getItem('zp-summer-memories'))&25),25)
  }
  assert.deepEqual(errors,[])
  console.log('PASS summer invitation, passes, two deliveries, joint shopping, passenger directions, trunk, grill, sunset, dinner, tickets and teardown')
})
