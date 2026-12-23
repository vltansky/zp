import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {withBrowser,shot} from './harness.mjs'
import {mount} from './mount.mjs'

// The portrait prompt and the sideways phone HUD, without the renderer:
// `node qa/landscape.mjs [screenshot dir]`.
const dir=process.argv[2]
// Without the game's viewport tag a phone lays the page out 980 px wide.
const viewportTag=(await readFile('index.html','utf8')).match(/<meta name="viewport"[^>]*>/)[0]
const phone={hasTouch:true,isMobile:true,html:viewportTag+'<canvas id="game"></canvas><div id="ui"></div>'}
const prompt=`
  import {landscapePrompt} from './src/landscape.ts'
  window.calls=[]
  Element.prototype.requestFullscreen=async function(){
    calls.push('fullscreen '+navigator.userActivation.isActive)
    Object.defineProperty(document,'fullscreenElement',{configurable:true,value:this})
  }
  if(window.ios)Object.defineProperty(screen.orientation,'lock',{value:undefined})
  else screen.orientation.lock=async to=>{calls.push(to);throw new DOMException('denied','NotSupportedError')}
  landscapePrompt()
`
const hud=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {menuReady} from './src/menu.ts'
  const place={id:'test',name:'проспект Соборний, 189',p:[0,0]}
  const player={drive:true,speed:12,model:0,world:{cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]}}}
  window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['ВАЗ-2109','Daewoo Nexia','ЗАЗ-1102 Таврія','ВАЗ-2107','ЗАЗ-968М','Daewoo Lanos','ВАЗ-2106','Москвич-2140'],new PerspectiveCamera(),{})
  cityChat(controls,()=>{},()=>{}).status({status:'Онлайн · 3 гравці',tone:'online',action:'У соло',name:'Гість'},true)
  menuReady()
  controls.mode()
`
await withBrowser(async browser=>{
  const upright={width:390,height:844},sideways={width:844,height:390}
  const {page,errors}=await mount(browser,prompt,{...phone,query:'',viewport:upright})
  const box=page.locator('#rotate')
  assert.ok(await box.isVisible())
  assert.equal(await box.locator('h2').innerText(),'Поверніть телефон горизонтально')
  for(const [width,height] of [[320,568],[375,667],[390,844]]){
    await page.setViewportSize({width,height})
    const outside=await box.locator(':scope>*').evaluateAll(all=>all.filter(e=>{
      const b=e.getBoundingClientRect();return b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight
    }).map(e=>e.tagName))
    assert.deepEqual(outside,[],'the prompt fits '+width)
  }
  await page.setViewportSize(sideways)
  assert.ok(await box.isHidden(),'turning the phone hides it')
  await page.setViewportSize(upright)
  assert.ok(await box.isVisible(),'turning back asks again')
  await box.locator('svg').tap()
  await page.waitForFunction(()=>calls.length===2)
  assert.deepEqual(await page.evaluate(()=>calls),['fullscreen true','landscape'],'a tap turns the screen where it can')
  await box.getByRole('button',{name:'Грати вертикально'}).tap()
  assert.equal(await box.count(),0)
  assert.equal(await page.evaluate(()=>calls.length),2,'staying upright locks nothing')
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-upright')),'1')
  await page.setViewportSize(sideways);await page.setViewportSize(upright)
  assert.equal(await box.count(),0,'the choice survives a turn')
  assert.deepEqual(errors,[])
  await page.close()

  for(const [name,options,count] of [
    ['chosen earlier',{...phone,init:()=>sessionStorage.setItem('zp-upright','1')},0],
    ['without storage',{...phone,init:()=>Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('denied')}})},1],
    ['captures',{...phone,query:'qa'},0],['desktop',{},0]
  ]){
    const view=await mount(browser,prompt,{query:'',viewport:upright,...options})
    assert.equal(await view.page.locator('#rotate').count(),count,name)
    if(count){
      await view.page.locator('#rotate button').tap()
      assert.equal(await view.page.locator('#rotate').count(),0)
    }
    assert.deepEqual(view.errors,[])
    await view.page.close()
  }
  const ios=await mount(browser,prompt,{...phone,query:'',viewport:upright,init:()=>{window.ios=true}})
  await ios.page.locator('#rotate svg').tap()
  assert.deepEqual(await ios.page.evaluate(()=>calls),[],'no lock, no fullscreen')
  assert.deepEqual(ios.errors,[])
  await ios.page.close()

  // Every readout at once. Phones under 800 px wide have no camera cutout to clear.
  const drive=await mount(browser,hud,{...phone,viewport:sideways}),p=drive.page
  await p.addStyleTag({content:'#game{width:100vw;height:100dvh;background:#8a9a8c}'})
  const cdp=await p.context().newCDPSession(p)
  await p.evaluate(()=>{
    for(const [id,text] of [['goal','12400 м · 12:34'],['toast','Для виходу з автомобіля потрібно зупинитися'],['ride','Сісти в маршрутку №3']]){
      const e=document.getElementById(id);e.textContent=text;e.hidden=false
    }
    document.getElementById('name').textContent='бульвар Марії Примаченко, 14а'
    document.getElementById('addr').textContent='Вознесенівський район'
    document.getElementById('kmh').textContent='188'
  })
  for(const [width,height] of [[568,320],[667,375],[740,360],[812,375],[844,390],[932,430]])for(const inset of width<800?[0]:[0,59]){
    await p.setViewportSize({width,height})
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:inset,right:inset,bottom:inset&&21}})
    const report=await p.evaluate(inset=>{
      const ids=['base','Space','Nitro','radar','menuBtn','fullBtn','speed','place','goal','toast','action']
      const boxes=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]).filter(([,e])=>e.checkVisibility()).map(([id,e])=>{
        const {left:l,top:t,right:r,bottom:b}=e.getBoundingClientRect();return [id,{l,t,r,b}]
      }))
      const all=Object.entries(boxes),hit=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b
      const middle={l:innerWidth*.36,r:innerWidth*.64,t:innerHeight*.38,b:innerHeight*.8}
      return {boxes,
        overlaps:all.flatMap(([a,x],i)=>all.slice(i+1).filter(([,y])=>hit(x,y)).map(([b])=>a+'/'+b)),
        clipped:all.filter(([,b])=>b.l<inset||b.t<0||b.r>innerWidth-inset||b.b>innerHeight-(inset&&21)).map(([id])=>id),
        middle:all.filter(([,b])=>hit(b,middle)).map(([id])=>id),
        small:['base','Space','Nitro','menuBtn','fullBtn','radar'].filter(id=>boxes[id]&&Math.min(boxes[id].r-boxes[id].l,boxes[id].b-boxes[id].t)<48)}
    },inset)
    const {boxes,...faults}=report,at=`${width}x${height} inset ${inset} `+JSON.stringify(boxes)
    await shot(p,dir,`hud-${width}-${inset}`)
    assert.deepEqual(faults,{overlaps:[],clipped:[],middle:[],small:[]},at)
    assert.ok(boxes.fullBtn&&boxes.base.r<width*.42&&boxes.Space.l>width*.6,'thumb zones '+at)
  }
  // The chat opens only from the menu, so its button has to be in view.
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}})
  for(const size of [{width:667,height:375},sideways]){
    await p.setViewportSize(size)
    await p.locator('#menuBtn').tap()
    for(const id of ['resume','tab-settings','chatMenu','requestBtn']){
      const b=await p.locator('#'+id).boundingBox(),frame=await p.locator('#settings').boundingBox()
      assert.ok(b.y>=frame.y&&b.y+b.height<=frame.y+frame.height,id+' fits the menu at '+size.width)
    }
    await shot(p,dir,'menu-'+size.width)
    await p.locator('#resume').tap()
  }
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:59,right:59,bottom:21}})
  await p.setViewportSize({width:568,height:320})
  await p.evaluate(()=>{for(const id of ['ride','goal','toast'])document.getElementById(id).hidden=true})
  await p.locator('#menuBtn').tap()
  await p.locator('#tab-transport').tap()
  await p.locator('#chooseMenu').tap()
  await p.waitForFunction(()=>document.getElementById('chooser').getAnimations().every(a=>a.playState==='finished'))
  // The smallest screen scrolls the cards. Larger ones show them all.
  for(const [width,height] of [[568,320],[667,375],[844,390]]){
    await p.setViewportSize({width,height})
    const panel=await p.locator('#chooser .cards').evaluate(e=>{
      const b=e.getBoundingClientRect();return {inside:b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight,hidden:e.scrollHeight-e.clientHeight}
    })
    assert.ok(panel.inside&&(height===320||panel.hidden<=1),'the vehicle choice fits '+width+' '+JSON.stringify(panel))
  }
  assert.ok(await p.locator('#pad').isHidden(),'pedals never cover the choice')
  await shot(p,dir,'chooser')
  await p.keyboard.press('Escape')
  // Menus stay clear of the cutout too.
  await p.setViewportSize(sideways)
  for(const id of ['settings','places']){
    await p.evaluate(id=>document.getElementById(id).showModal(),id)
    // The sheet fills the screen, its contents keep to the safe part.
    const cut=await p.locator('#'+id).evaluate(e=>[...e.querySelectorAll('button,select,input,canvas')].filter(c=>c.checkVisibility()).filter(c=>{
      const b=c.getBoundingClientRect();return b.left<59||b.right>785
    }).map(c=>c.id||c.textContent))
    assert.deepEqual(cut,[],id+' clears the cutout')
    await shot(p,dir,id)
    await p.evaluate(id=>document.getElementById(id).close(),id)
  }
  // In portrait the menu alone keeps the top corner.
  await p.setViewportSize(upright)
  assert.ok(await p.locator('#fullBtn').isHidden())
  assert.deepEqual(drive.errors,[])
  await p.close()
})
console.log('Portrait prompt and landscape HUD checked')
