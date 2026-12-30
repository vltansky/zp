import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {withBrowser,shot} from './harness.mjs'
import {mount} from './mount.mjs'

// The startup tip and the sideways phone HUD, without the renderer:
// `node qa/landscape.mjs [screenshot dir]`.
const dir=process.argv[2]
// Without the game's viewport tag a phone lays the page out 980 px wide.
const viewportTag=(await readFile('index.html','utf8')).match(/<meta name="viewport"[^>]*>/)[0]
const phone={hasTouch:true,isMobile:true,html:viewportTag+'<canvas id="game"></canvas><div id="ui"></div>'}
const prompt=`
  import {desktopTip} from './src/landscape.ts'
  desktopTip()
`
const hud=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {menuReady} from './src/menu.ts'
  const place={id:'test',name:'проспект Соборний, 189',p:[0,0]}
  const player={drive:true,speed:12,model:0,world:{cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]}}}
  window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','VAZ-2104','VAZ-2101','Škoda Octavia'],new PerspectiveCamera(),{})
  cityChat(controls,()=>{},()=>{}).status({status:'Онлайн · 3 гравці',tone:'online',action:'У соло',name:'Гість'},true)
  menuReady()
  controls.mode()
`
await withBrowser(async browser=>{
  const upright={width:390,height:844},sideways={width:844,height:390}
  for(const [query,mobile,shown] of [['',true,true],['qa',true,false],['',false,false]]){
    const {page,errors}=await mount(browser,prompt,{...phone,query,viewport:upright,hasTouch:mobile,isMobile:mobile,
      html:viewportTag+'<div id="loading"><p id="invite">Торкніться, щоб поїхати</p></div>'})
    assert.equal(await page.locator('#rotate').count(),0)
    const tip=page.locator('#desktopTip')
    assert.equal(await tip.count(),Number(shown))
    if(shown){
      assert.match(await tip.innerText(),/комп’ютері/)
      for(const viewport of [{width:320,height:568},upright,{width:568,height:320},sideways]){
        await page.setViewportSize(viewport)
        const box=await tip.boundingBox(),invite=await page.locator('#invite').boundingBox()
        assert.ok(box.x>=0&&box.x+box.width<=viewport.width&&box.y>=0&&box.y+box.height<=invite.y)
      }
      await page.locator('#loading').evaluate(e=>e.remove())
      assert.equal(await tip.count(),0)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  for(const standalone of [false,true]){
    const {page,errors}=await mount(browser,hud,{...phone,viewport:upright,userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15',init:()=>{
        Object.defineProperty(navigator,'standalone',{value:location.search.includes('installed')})
        Object.defineProperties(document,{fullscreenEnabled:{value:false},webkitFullscreenEnabled:{value:false}})
      },query:standalone?'qa&installed':'qa'})
    assert.ok(await page.locator('#fullBtn').isHidden())
    await page.locator('#menuBtn').tap()
    await page.locator('#tab-settings').tap()
    assert.ok(await page.locator('#fullOption').isHidden())
    assert.equal(await page.locator('#homeScreen').isVisible(),!standalone)
    if(!standalone){
      await page.locator('#homeScreen summary').tap()
      assert.match(await page.locator('#homeScreen p').innerText(),/На Початковий екран/)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  // Every readout at once. Phones under 800 px wide have no camera cutout to clear.
  const drive=await mount(browser,hud,{...phone,viewport:sideways}),p=drive.page
  await p.addStyleTag({content:'#game{width:100vw;height:100dvh;background:#8a9a8c}'})
  await p.evaluate(()=>{
    window.turns=[]
    screen.orientation.lock=async mode=>{window.turns.push(mode)}
  })
  for(const viewport of [upright,sideways]){
    await p.setViewportSize(viewport)
    const full=p.locator('#fullBtn')
    assert.ok(await full.isVisible())
    const box=await full.boundingBox(),menu=await p.locator('#menuBtn').boundingBox()
    assert.ok(box.width>=48&&box.x+box.width<=menu.x)
    await full.tap()
    await p.waitForFunction(()=>!!document.fullscreenElement)
    assert.ok(await full.isHidden())
    assert.deepEqual(await p.evaluate(()=>window.turns),[])
    await p.evaluate(()=>document.exitFullscreen())
    await full.waitFor()
  }
  console.log('Fullscreen entry, exit, rotation and iPhone Home Screen checked')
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
      const ids=['base','FootBrake','Nitro','radar','menuBtn','fullBtn','speed','place','goal','toast','action']
      const boxes=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]).filter(([,e])=>e.checkVisibility()).map(([id,e])=>{
        const {left:l,top:t,right:r,bottom:b}=e.getBoundingClientRect();return [id,{l,t,r,b}]
      }))
      const all=Object.entries(boxes),hit=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b
      const middle={l:innerWidth*.36,r:innerWidth*.64,t:innerHeight*.38,b:innerHeight*.8}
      return {boxes,
        overlaps:all.flatMap(([a,x],i)=>all.slice(i+1).filter(([,y])=>hit(x,y)).map(([b])=>a+'/'+b)),
        clipped:all.filter(([,b])=>b.l<inset||b.t<0||b.r>innerWidth-inset||b.b>innerHeight-(inset&&21)).map(([id])=>id),
        middle:all.filter(([,b])=>hit(b,middle)).map(([id])=>id),
        small:['base','FootBrake','Nitro','menuBtn','fullBtn','radar'].filter(id=>boxes[id]&&Math.min(boxes[id].r-boxes[id].l,boxes[id].b-boxes[id].t)<48)}
    },inset)
    const {boxes,...faults}=report,at=`${width}x${height} inset ${inset} `+JSON.stringify(boxes)
    await shot(p,dir,`hud-${width}-${inset}`)
    assert.deepEqual(faults,{overlaps:[],clipped:[],middle:[],small:[]},at)
    assert.ok(boxes.fullBtn&&boxes.base.r<width*.42&&boxes.FootBrake.l>width*.6,'thumb zones '+at)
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
  for(const id of ['requestHud','gamesBtn','menuBtn','fullBtn'])assert.ok(await p.locator('#'+id).isHidden(),id+' never covers a car')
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
  // Turning the phone keeps fullscreen available.
  await p.setViewportSize(upright)
  assert.ok(await p.locator('#fullBtn').isVisible())
  assert.deepEqual(drive.errors,[])
  await p.close()
})
console.log('Mobile tip and landscape HUD checked')
