import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {shot,withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// The pause menu under thumbs, without the renderer:
// `node qa/mobileMenu.mjs [screenshot dir]`.
// Every section on every phone keeps its controls inside the screen and the
// cutouts, at 44 px or more, reachable by scrolling down and never sideways.
const dir=process.argv[2]
const viewportTag=(await readFile('index.html','utf8')).match(/<meta name="viewport"[^>]*>/)[0]
const source=`
  import {PerspectiveCamera} from 'three'
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {cityChat} from './src/cityChat.ts'
  import {cityServers} from './src/cityServers.ts'
  import {menuReady} from './src/menu.ts'
  import {changeRequestPanel} from './src/changeRequestPanel.ts'
  import {createDesk} from './src/games/index.ts'
  import city from './data/city.json'
  const {places}=city
  const world={cells:new Map(),city,street:()=>({edge:{r:{name:'проспект Соборний'}}})}
  const player={drive:true,speed:0,model:2,x:0,z:0,yaw:0,world}
  const models=['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','Daewoo Lanos']
  window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},places[0],carNames(models),new PerspectiveCamera(),{})
  cityChat(controls,()=>{},()=>{}).status({status:'Онлайн · 3 гравці',tone:'online',action:'У соло',name:'Гість'},true)
  window.fetch=async()=>({ok:true,json:async()=>({seats:200,online:[200,41,1]})})
  window.moved=[]
  window.servers=cityServers('wss://relay.invalid/',()=>2,n=>moved.push(n))
  servers.show(2)
  changeRequestPanel(controls,models)
  const desk=createDesk({root:document.getElementById('ui'),hold(){},restoreWeather(){},player,world})
  controls.openGames=()=>desk.open()
  menuReady()
  controls.mode()
`
const phones=[
  {name:'667x375',width:667,height:375},
  {name:'844x390',width:844,height:390,insets:{left:47,right:47,bottom:21}},
  {name:'932x430',width:932,height:430,insets:{left:59,right:59,bottom:21}},
  {name:'568x320',width:568,height:320},
  {name:'390x844',width:390,height:844,insets:{top:47,bottom:34}},
  {name:'320x568',width:320,height:568}
]
const tabs=['world','places','transport','controls','settings']

// Everything wrong with the open section. `insets` are the cutouts.
const faults=(page,insets)=>page.evaluate(({top=0,right=0,bottom=0,left=0})=>{
  const menu=document.getElementById('settings'),panes=menu.querySelector('.panes'),name=e=>e.id||e.textContent.trim().slice(0,30)
  const safe={l:left,t:top,r:innerWidth-right,b:innerHeight-bottom}
  const box=e=>e.getBoundingClientRect(),found=[]
  const inside=(b,o)=>b.left>=o.l-.5&&b.right<=o.r+.5&&b.top>=o.t-.5&&b.bottom<=o.b+.5
  // Tapping a lower tab scrolls the rail on short phones. Only X stays pinned.
  const close=document.getElementById('closeMenu'),back=document.getElementById('menuBack')
  const checkClose=()=>{
    const b=box(close)
    if(!close.checkVisibility()||!inside(b,safe))found.push('closeMenu is cut off')
    else if(!close.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))found.push('closeMenu is covered')
  }
  checkClose()
  const rail=menu.querySelector('.rail'),resume=document.getElementById('resume')
  rail.scrollTop=rail.scrollHeight
  checkClose()
  rail.scrollTop=0
  if(resume.checkVisibility()&&!inside(box(resume),safe))found.push('resume is cut off at the top')
  if(back.checkVisibility()&&!inside(box(back),safe))found.push('menuBack is cut off')
  if(menu.scrollWidth>innerWidth||panes.scrollWidth>panes.clientWidth)found.push('scrolls sideways')
  const all=[...menu.querySelectorAll('button,select,input,label,.links a')].filter(e=>e.checkVisibility())
  for(const e of all){
    // A switch answers to its whole row.
    const target=e.matches('input[type=checkbox]')?e.closest('label'):e,b=box(target)
    if(target.offsetHeight<44||target.offsetWidth<44)found.push(name(e)+' is '+target.offsetWidth+'x'+target.offsetHeight)
    if(b.left<safe.l||b.right>safe.r)found.push(name(e)+' leaves the screen')
    if(e.matches('button')&&e.scrollWidth>e.clientWidth+1)found.push(name(e)+' clips its text')
    if(panes.contains(e)&&!e.matches('label')){
      e.scrollIntoView({block:'center'})
      const c=box(e),hit=document.elementFromPoint(c.left+c.width/2,c.top+c.height/2)
      if(!hit||!(e===hit||e.contains(hit)||hit.contains(e)&&hit.matches('label')))found.push(name(e)+' is covered by '+(hit?.id||hit?.className||hit?.tagName))
    }
  }
  // Everything in the list of sections can be brought into view.
  for(const e of menu.querySelectorAll('.rail :is(button,a)')){
    if(!e.checkVisibility())continue
    e.scrollIntoView({block:'center'})
    if(!inside(box(e),safe))found.push(name(e)+' cannot be reached')
  }
  menu.scrollTop=rail.scrollTop=0
  // Tiles and rows never touch each other.
  const pressable=all.filter(e=>e.matches('button')&&!panes.contains(e)).map(e=>{
    const {left,right,top,bottom}=box(e)
    return [name(e),{left,right,top,bottom}]
  })
  pressable.forEach(([a,x],i)=>{for(const [b,y] of pressable.slice(i+1))
    if(x.left<y.right-.5&&y.left<x.right-.5&&x.top<y.bottom-.5&&y.top<x.bottom-.5)found.push(a+' overlaps '+b)})
  panes.scrollTop=0
  return found
},insets)

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{hasTouch:true,isMobile:true,deviceScaleFactor:2,viewport:{width:844,height:390},
    html:viewportTag+'<canvas id="game"></canvas><div id="ui"></div>'})
  await page.addStyleTag({content:'#game{width:100vw;height:100dvh;background:linear-gradient(#8fb2cf,#8a9a8c 55%,#555)}'})
  const cdp=await page.context().newCDPSession(page)
  const open=()=>page.evaluate(()=>document.getElementById('settings').open)
  const still=async()=>{
    // A press lingers after the finger lifts, and its transition starts a frame later.
    await page.waitForFunction(()=>!document.querySelector('#settings :active'))
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'))
  }
  for(const {name,insets={},...size} of phones){
    await page.setViewportSize(size)
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
    await page.locator('#menuBtn').tap()
    await still()
    const upright=size.height>size.width,back=page.locator('#menuBack')
    // An upright phone goes through the list, on its side both are in view.
    const section=async tab=>{
      if(await back.isVisible())await back.tap()
      await page.locator('#tab-'+tab).tap()
    }
    assert.equal(await page.locator('#menuPlace').innerText()!=='',true)
    assert.deepEqual(await faults(page,insets),[],name+' list')
    await shot(page,dir,name+'-list')
    assert.deepEqual(await page.locator('.rail .quickActions button').evaluateAll(all=>all.map(b=>b.id)),['gamesMenu','quickPhoto','quickTransport'])
    await page.evaluate(()=>{controls.player.model=2;controls.player.borrowed={}})
    await page.locator('#quickTransport').tap()
    assert.equal(await open(),false)
    await page.locator('#chooser .cards button').nth(2).tap()
    assert.equal(await page.evaluate(()=>controls.player.model),1)
    assert.equal(await page.evaluate(()=>controls.player.borrowed),undefined)
    assert.ok(await page.locator('#chooser').isHidden())
    await page.locator('#menuBtn').tap()
    await still()
    for(const tab of tabs){
      await section(tab)
      assert.equal(await back.isVisible(),upright)
      assert.deepEqual(await page.locator('[role=tabpanel]').filter({visible:true}).evaluateAll(all=>all.map(e=>e.id)),['pane-'+tab])
      assert.equal(await page.locator('#tab-'+tab).getAttribute('aria-selected'),'true')
      await still()
      assert.deepEqual(await faults(page,insets),[],name+' '+tab)
      await shot(page,dir,name+'-'+tab)
    }
    // A section opens at its heading, even after a long one was scrolled.
    await page.evaluate(()=>{document.querySelector('.panes').scrollTop=400})
    await section('transport')
    assert.equal(await page.evaluate(()=>document.querySelector('.panes').scrollTop),0)
    await page.locator('#closeMenu').tap()
    assert.equal(await open(),false,name+' closes')
    await page.waitForFunction(()=>!controls.paused)
    // The list of sections has the cross too, also after it was scrolled.
    await page.locator('#menuBtn').tap();await still()
    await page.evaluate(()=>{const m=document.getElementById('settings');m.scrollTop=m.scrollHeight})
    await page.locator('#closeMenu').tap()
    assert.equal(await open(),false,name+' closes from the list')
    await page.locator('#menuBtn').tap();await still()
    await page.locator('#resume').tap()
    assert.equal(await open(),false)
    // The server list opens over the settings, and a move returns to the city.
    await page.locator('#menuBtn').tap();await still()
    await section('settings')
    assert.match(await page.locator('#cityServer').innerText(),/^2 · Змінити/)
    await page.locator('#cityServer').tap()
    await page.locator('#servers [data-city="3"]').waitFor();await still()
    await shot(page,dir,name+'-open-servers')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#servers').isHidden()&&await open(),'Escape returns to the settings')
    assert.equal(await page.evaluate(()=>controls.paused),true)
    await page.locator('#cityServer').tap()
    await page.locator('#servers [data-city="3"]').tap()
    assert.equal(await open(),false,name+' moves')
    await page.waitForFunction(()=>!controls.paused)
    assert.equal(await page.evaluate(()=>moved.pop()),3)
    if(upright){
      // The phone's own Back returns to the list first, then to the city.
      await page.locator('#menuBtn').tap();await still()
      await section('places')
      const cancel=()=>page.evaluate(()=>document.getElementById('settings').dispatchEvent(new Event('cancel',{cancelable:true})))
      await cancel()
      assert.ok(await open()&&!await back.isVisible(),'Back leaves the section')
      await cancel()
      assert.equal(await open(),false,'Back leaves the menu')
    }
    // The windows opened from the menu.
    for(const [from,to] of [['openMap','places'],['openSearch','search'],['gamesMenu','gameDesk'],['requestBtn','changeRequest']]){
      await page.locator('#menuBtn').tap();await still()
      if(from.startsWith('open'))await section('places')
      await page.locator('#'+from).tap()
      const dialog=page.locator('#'+to)
      await dialog.waitFor();await still()
      if(to==='gameDesk'){
        // The time trial has initial focus. Campaign missions follow the quick games in a scrollable list.
        const lap=dialog.getByRole('button',{name:/^Коло на час/})
        assert.ok(await lap.evaluate(e=>e.matches(':focus')),name+' time trial')
        await lap.tap({trial:true})
        await dialog.locator('.next').scrollIntoViewIfNeeded()
        await dialog.locator('.next').tap({trial:true})
      }
      assert.deepEqual(await page.evaluate(({id,top=0,right=0,bottom=0,left=0})=>{
        const need={places:['.close','#go','#zoom'],search:['.close','#searchInput'],gameDesk:['.close','.next'],changeRequest:['.close','.send','.modes']}[id]
        const root=document.getElementById(id)
        return [...need.filter(q=>{
          const b=root.querySelector(q).getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
          return b.left<left||b.top<top||b.right>innerWidth-right||b.bottom>innerHeight-bottom||!root.contains(hit)
        }),...[...root.querySelectorAll('button,#searchList li')].filter(e=>e.checkVisibility()&&e.offsetHeight<44).map(e=>e.className+' '+e.textContent.slice(0,20)+' '+e.offsetHeight)]
      },{id:to,...insets}),[],name+' '+to)
      await shot(page,dir,name+'-open-'+to)
      await page.evaluate(()=>{for(const d of [...document.querySelectorAll('dialog[open]')].reverse())d.close()})
    }
  }
  assert.deepEqual(errors,[])
  await page.close()
},{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
console.log('Mobile menu checked on '+phones.map(p=>p.name).join(', '))
