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
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {menuReady} from './src/menu.ts'
  const place={id:'test',name:'проспект Соборний, 189',p:[0,0]}
  const player={drive:true,speed:12,model:0,world:{cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[],areas:[],roads:[],walks:[]}}}
  window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,carNames(['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','Daewoo Lanos']),new PerspectiveCamera(),{})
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
        window.checks=0
        Object.defineProperty(navigator,'storage',{value:{
          persisted:async()=>{window.checks++;return true},persist:async()=>{window.checks++}
        }})
        Object.defineProperties(document,{fullscreenEnabled:{value:false},webkitFullscreenEnabled:{value:false}})
      },query:standalone?'qa&installed':'qa'})
    assert.equal(await page.evaluate(()=>window.checks),Number(standalone))
    await page.locator('#menuBtn').tap()
    assert.equal(await page.locator('#installMenu').isVisible(),!standalone)
    await page.locator('#tab-settings').tap()
    assert.ok(await page.locator('#fullOption').isHidden())
    assert.equal(await page.locator('#homeScreen').isVisible(),!standalone)
    if(!standalone){
      await page.locator('#homeScreen summary').tap()
      assert.match(await page.locator('#homeScreen ol').innerText(),/На Початковий екран/)
      assert.ok(await page.locator('#homeScreen button').isHidden())
      await shot(page,dir,'install-ios')
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  // The first meaningful drive ends on a deliberate exit or pause, never mid-drive.
  const icon=await readFile('public/zp-192.png')
  const ios=await mount(browser,`
    import {addWords} from './src/i18n.ts'
    import words from './src/en.ts'
    addWords(words)
    ${hud}
    player.visitClub=()=>false
    player.toggle=()=>{player.drive=!player.drive;return true}
  `,{...phone,html:'<html lang="en">'+phone.html+'</html>',viewport:upright,userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15',
    route:req=>req.url().endsWith('/zp/zp-192.png')?{contentType:'image/png',body:icon}:undefined})
  const game=ios.page,sheet=game.locator('#installSheet')
  await game.evaluate(()=>{
    controls.installation.moved(1000)
    controls.installation.moved(1)
    controls.installation.finish()
  })
  assert.ok(await sheet.isHidden())
  await game.evaluate(()=>{
    for(let i=0;i<24;i++)controls.installation.moved(1)
  })
  assert.ok(await sheet.isHidden())
  await game.evaluate(()=>document.querySelector('#mode').click())
  await sheet.waitFor({timeout:5000})
  assert.equal(await game.evaluate(()=>controls.paused),true)
  assert.equal(await game.locator('#installNow').innerText(),'Install game')
  await shot(game,dir,'first-drive')
  await game.locator('#installLater').tap()
  await game.waitForFunction(()=>!controls.paused)
  assert.equal(await game.evaluate(()=>localStorage.getItem('zp-install-shown')),'1')
  await game.evaluate(()=>controls.installation.finish())
  assert.ok(await sheet.isHidden())
  await game.locator('#menuBtn').tap()
  await game.evaluate(()=>Promise.all(document.querySelector('#settings').getAnimations().map(a=>a.finished)))
  await shot(game,dir,'install-menu')
  await game.locator('#installMenu').tap()
  await game.locator('#installNow').tap()
  assert.match(await sheet.innerText(),/Open as Web App/)
  await shot(game,dir,'install-steps')
  await game.setViewportSize(sideways)
  await game.locator('#installLater').tap()
  assert.ok(await game.locator('#settings').isVisible())
  await game.setViewportSize({width:667,height:375})
  // Rotation can leave the install row below the fold in the scrollable rail.
  const installButton=game.locator('#installMenu')
  await installButton.tap({trial:true})
  const rail=await game.locator('.rail').boundingBox()
  const bounds=await installButton.boundingBox()
  assert.ok(bounds.y>=0&&bounds.x>=rail.x&&bounds.height>=44&&bounds.width>=44&&bounds.y+bounds.height<=375&&bounds.x+bounds.width<=rail.x+rail.width+1)
  for(const id of ['chatMenu','requestBtn']){
    const box=await game.locator('#'+id).boundingBox()
    assert.ok(box.y>=0&&box.y+box.height<=375&&box.x+box.width<=bounds.x+1)
  }
  await shot(game,dir,'install-sideways')
  assert.equal(await game.evaluate(()=>controls.paused),true)
  assert.deepEqual(ios.errors,[])
  await game.close()
  // iPadOS can use a desktop Safari user agent and support fullscreen.
  const ipad=await mount(browser,`
    import {addWords} from './src/i18n.ts'
    import words from './src/en.ts'
    import {installGame} from './src/installGame.ts'
    addWords(words)
    installGame(document.querySelector('details'))
  `,{...phone,html:'<html lang="en"><details hidden></details></html>',init:()=>{
    Object.defineProperties(navigator,{platform:{value:'MacIntel'},maxTouchPoints:{value:5}})
  }})
  await ipad.page.locator('summary').tap()
  assert.match(await ipad.page.locator('details ol').innerText(),/Open as Web App/)
  assert.deepEqual(ipad.errors,[])
  await ipad.page.close()
  const android=await mount(browser,hud,{...phone,viewport:upright,userAgent:'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile'})
  const a=android.page
  await a.evaluate(()=>{for(let i=0;i<30;i++)controls.installation.moved(1)})
  await a.locator('#menuBtn').tap()
  const apk=a.locator('.androidApk')
  assert.equal(await apk.count(),2,'the install window and the menu offer the file')
  assert.match(await apk.first().getAttribute('href'),/\.apk$/)
  await shot(a,dir,'install-android-apk')
  await a.locator('#installNow').tap()
  assert.match(await a.locator('#installSheet').innerText(),/Chrome/)
  await a.locator('#installLater').tap()
  await a.locator('#tab-settings').tap()
  await a.locator('#homeScreen summary').tap()
  const install=a.locator('#homeScreen button')
  assert.ok(await install.isHidden())
  assert.match(await a.locator('#homeScreen ol').innerText(),/Chrome/)
  for(const outcome of ['dismissed','accepted']){
    assert.equal(await a.evaluate(outcome=>{
      const event=new Event('beforeinstallprompt',{cancelable:true})
      event.prompt=async()=>{window.prompts=(window.prompts||0)+1}
      event.userChoice=Promise.resolve({outcome})
      return window.dispatchEvent(event)
    },outcome),false)
    if(outcome==='accepted')await a.locator('#homeScreen summary').tap()
    assert.ok(await install.isVisible())
    assert.ok(await a.locator('#homeScreen ol').isHidden())
    await shot(a,dir,'install-android')
    if(outcome==='accepted'){
      await a.locator('#menuBack').tap()
      await a.locator('#installMenu').tap()
      await a.locator('#installNow').tap()
      assert.ok(await a.locator('#installMenu').isHidden())
      assert.ok(await a.locator('#installSheet').isHidden())
    }else await install.tap()
    assert.ok(await install.isHidden())
    assert.equal(await a.locator('#homeScreen').isHidden(),outcome==='accepted')
  }
  assert.equal(await a.evaluate(()=>window.prompts),2)
  await a.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
  assert.equal(await a.evaluate(()=>localStorage.getItem('zp-installed')),'1')
  assert.deepEqual(android.errors,[])
  await a.close()
  // Windows and Mac get the app itself, in place of the browser's own installation.
  for(const [system,own,other] of [['Windows NT 10.0; Win64; x64','win.exe','mac.dmg'],['Macintosh; Intel Mac OS X 10_15_7','mac.dmg','win.exe']]){
    const {page,errors}=await mount(browser,hud+`
      import {appMenu} from './src/desktopDownload.ts'
      appMenu(document.querySelector('#settings .extras'))
    `,{viewport:{width:1280,height:800},userAgent:`Mozilla/5.0 (${system}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36`,
      route:req=>req.url().endsWith('/zp/zp-192.png')?{contentType:'image/png',body:icon}:undefined})
    await page.keyboard.press('Escape')
    await page.locator('#settings').waitFor()
    await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{};event.userChoice=new Promise(()=>{});dispatchEvent(event)})
    assert.ok(await page.locator('#installMenu').isHidden(),'one way to install')
    await page.locator('.getDesktop').click()
    const card=page.locator('#desktopSheet')
    assert.match(await card.locator('.main').getAttribute('href'),new RegExp(own+'$'))
    assert.match(await card.locator('.other').getAttribute('href'),new RegExp(other+'$'))
    assert.equal(/Докладніше/.test(await card.innerText()),own==='win.exe')
    assert.ok(await card.locator('.main').evaluate(e=>e===document.activeElement))
    await shot(page,dir,'install-'+own)
    await page.keyboard.press('Escape')
    await card.waitFor({state:'detached'})
    assert.ok(await page.locator('#settings').isVisible(),'the menu stays under the card')
    assert.deepEqual(errors,[])
    await page.close()
  }
  // Elsewhere, as on Linux, installation is available only once the browser offers it.
  const desktop=await mount(browser,hud,{viewport:{width:1280,height:800},userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36',
    route:req=>req.url().endsWith('/zp/zp-192.png')?{contentType:'image/png',body:icon}:undefined,
    init:()=>{
      window.requests=0
      Object.defineProperty(navigator,'storage',{value:{
        persisted:async()=>false,persist:async()=>{window.requests++;throw Error('storage denied')}
      }})
    }})
  const d=desktop.page
  await d.keyboard.press('Escape')
  await d.locator('#settings').waitFor()
  assert.ok(await d.locator('#installMenu').isHidden())
  assert.equal(await d.evaluate(()=>window.requests),0)
  for(const outcome of ['dismissed','accepted']){
    await d.evaluate(outcome=>{
      const event=new Event('beforeinstallprompt',{cancelable:true})
      event.prompt=async()=>{window.prompts=(window.prompts||0)+1}
      event.userChoice=Promise.resolve({outcome})
      dispatchEvent(event)
    },outcome)
    await d.evaluate(()=>Promise.all(document.querySelector('#settings').getAnimations().map(a=>a.finished)))
    await shot(d,dir,'desktop-menu')
    await d.locator('#installMenu').click()
    assert.match(await d.locator('#installSheet').innerText(),/окремому вікні/)
    assert.equal(await d.evaluate(()=>window.requests),0)
    await shot(d,dir,'desktop-install')
    await d.locator('#installNow').click()
    assert.ok(await d.locator('#installMenu').isHidden())
    assert.ok(await d.locator('#installSheet').isHidden())
    assert.ok(await d.locator('#settings').isVisible())
  }
  await d.evaluate(()=>dispatchEvent(new Event('appinstalled')))
  await d.waitForFunction(()=>window.requests===1)
  assert.equal(await d.evaluate(()=>window.prompts),2)
  assert.deepEqual(desktop.errors,[])
  await d.close()
  if(process.argv.includes('--install-only'))return
  // Every readout at once. Phones under 800 px wide have no camera cutout to clear.
  const drive=await mount(browser,hud,{...phone,viewport:sideways}),p=drive.page
  await p.addStyleTag({content:'#game{width:100vw;height:100dvh;background:#8a9a8c}'})
  await p.evaluate(()=>{
    window.turns=[]
    screen.orientation.lock=async mode=>{window.turns.push(mode)}
  })
  for(const viewport of [upright,sideways]){
    await p.setViewportSize(viewport)
    await p.locator('#menuBtn').tap()
    await p.locator('#tab-settings').tap()
    const full=p.locator('#full')
    await full.scrollIntoViewIfNeeded()
    await full.tap()
    await p.waitForFunction(()=>!!document.fullscreenElement)
    assert.deepEqual(await p.evaluate(()=>window.turns),[])
    await p.evaluate(()=>document.exitFullscreen())
    await p.evaluate(()=>document.getElementById('resume').click())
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
      const ids=['base','FootBrake','Nitro','radar','menuBtn','requestHud','speed','place','goal','toast','action']
      const boxes=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]).filter(([,e])=>e.checkVisibility()).map(([id,e])=>{
        const {left:l,top:t,right:r,bottom:b}=e.getBoundingClientRect();return [id,{l,t,r,b}]
      }))
      const all=Object.entries(boxes),hit=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b
      const middle={l:innerWidth*.36,r:innerWidth*.64,t:innerHeight*.38,b:innerHeight*.8}
      return {boxes,
        overlaps:all.flatMap(([a,x],i)=>all.slice(i+1).filter(([,y])=>hit(x,y)).map(([b])=>a+'/'+b)),
        clipped:all.filter(([,b])=>b.l<inset||b.t<0||b.r>innerWidth-inset||b.b>innerHeight-(inset&&21)).map(([id])=>id),
        middle:all.filter(([,b])=>hit(b,middle)).map(([id])=>id),
        small:['base','FootBrake','Nitro','menuBtn','radar'].filter(id=>boxes[id]&&Math.min(boxes[id].r-boxes[id].l,boxes[id].b-boxes[id].t)<48)}
    },inset)
    const {boxes,...faults}=report,at=`${width}x${height} inset ${inset} `+JSON.stringify(boxes)
    await shot(p,dir,`hud-${width}-${inset}`)
    assert.deepEqual(faults,{overlaps:[],clipped:[],middle:[],small:[]},at)
    assert.ok(boxes.requestHud&&boxes.base.r<width*.42&&boxes.FootBrake.l>width*.6,'thumb zones '+at)
  }
  // Each shortcut must scroll fully into view and take a tap inside the rail.
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}})
  for(const size of [{width:667,height:375},sideways]){
    await p.setViewportSize(size)
    await p.locator('#menuBtn').tap()
    for(const id of ['resume','tab-settings','chatMenu','requestBtn']){
      const button=p.locator('#'+id)
      await button.evaluate(e=>e.scrollIntoView({block:'center'}))
      await button.tap({trial:true})
      const b=await button.boundingBox(),frame=await p.locator('.rail').boundingBox()
      assert.ok(b.y>=frame.y&&b.y+b.height<=frame.y+frame.height,id+' fits the menu at '+size.width+' '+JSON.stringify({b,frame}))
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
  for(const id of ['requestHud','gamesBtn','menuBtn'])assert.ok(await p.locator('#'+id).isHidden(),id+' never covers a car')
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
  assert.deepEqual(drive.errors,[])
  await p.close()
})
console.log(process.argv.includes('--install-only')?'Install controls checked':'Mobile tip and landscape HUD checked')
