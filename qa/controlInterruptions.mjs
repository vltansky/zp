import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Mount the game controls without the renderer or a live relay.
await withBrowser(async browser=>{
  const plate=await mount(browser,`
    import {platePicker,plateDigits} from './src/personalPlate.ts'
    import {plate} from './src/carFinish.ts'
    import {paintCar} from './src/carPaint.ts'
    const refresh=platePicker(document.getElementById('ui'))
    refresh(3599)
    window.refresh=refresh
    window.digits=plateDigits
    window.ownPlate=()=>{
      const car=plate('AP 1102 AT'),stock=car.material
      paintCar(car,undefined,plateDigits())
      const peer=car.clone()
      paintCar(peer)
      const plain=peer.material===stock
      paintCar(peer,undefined,'5678','kosmos')
      const separate=peer.material!==car.material&&peer.material.userData.digits==='5678'&&
        peer.material.userData.area==='kosmos'&&car.material.userData.digits==='0123'
      paintCar(peer)
      return plain&&separate&&car.material!==stock&&peer.material===stock
    }
  `)
  const digits=plate.page.locator('.plateDigits input')
  assert.equal(await digits.isHidden(),true)
  await plate.page.evaluate(()=>refresh(3600))
  await digits.fill('0123')
  assert.equal(await plate.page.evaluate(()=>ownPlate()),true)
  await digits.fill('123')
  assert.equal(await plate.page.evaluate(()=>window.digits()),'0123')
  await plate.page.evaluate(()=>refresh(3600))
  assert.equal(await digits.inputValue(),'0123')
  await digits.fill('')
  assert.equal(await plate.page.evaluate(()=>window.digits()),'')
  assert.deepEqual(plate.errors,[])
  await plate.page.close()
  const source=`
    import {PerspectiveCamera} from 'three'
    import {hud} from './src/cityHud.ts'
    import {Controls} from './src/control.ts'
    import {cityChat} from './src/cityChat.ts'
    import {menuReady} from './src/menu.ts'
    const place={id:'test',name:'Запоріжжя',p:[0,0]}
    const player={drive:true,x:0,z:0,speed:12,model:0,world:{ground:()=>0,cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]}}}
    window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['car'],new PerspectiveCamera(),{})
    cityChat(controls,()=>{},()=>{}).status({status:'Онлайн · 3 гравці',tone:'online',action:'У соло',name:'Гість'},true)
    window.setPlayers=names=>{controls.room={...hud('online',names.length,names[0]),names}}
    menuReady()
  `
  const prizes=await mount(browser,source+`
    import {timeAwards} from './src/playerBadges.ts'
    import {ownScore} from './src/scoreboard.ts'
    window.score=ownScore
    window.notify=()=>window.dispatchEvent(new CustomEvent('zp-reward',{detail:timeAwards(4000)[1]}))
  `,{viewport:{width:1100,height:760},init:()=>localStorage.setItem('zp-stats',JSON.stringify([['a',4000,100,[],1]]))})
  const earned=prizes.page
  await earned.evaluate(()=>Object.assign(controls.player,{x:36,z:-166,side:0,speed:0}))
  await earned.keyboard.press('Escape')
  assert.equal(await earned.locator('#shareInvitation').count(),0)
  await earned.locator('.rewardSummary button').first().click({timeout:3000})
  assert.equal(await earned.locator('.rewardList>div').count(),4)
  await earned.locator('.rewardList>div').first().locator('button').last().click()
  assert.equal(await earned.evaluate(()=>window.score()[4].title),'time-plate')
  await earned.locator('.districtPick select').selectOption('kosmos')
  await earned.locator('.plateDigits input').fill('0123')
  assert.equal(await earned.evaluate(()=>window.score()[4].plate),undefined)
  await earned.locator('.plateShare input').check({force:true})
  assert.deepEqual(await earned.evaluate(()=>window.score()[4]),{title:'time-plate',plate:'0123',district:'kosmos'})
  await earned.locator('#pane-transport .paintLocked').first().click()
  assert.match(await earned.locator('#pane-transport .colours span').innerText(),/54 хв/)
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-car-colours')),null)
  await earned.locator('.tuningMenu summary').click()
  const workshop=earned.locator('.tuningMenu')
  assert.match(await workshop.locator('strong').innerText(),/1:06 .*1:15/)
  assert.match(await workshop.locator('strong').innerText(),/Залишилось 9 хв/)
  assert.equal(await workshop.locator('[data-fresh]').count(),4)
  await workshop.locator('.rim').nth(3).click()
  const apply=workshop.locator('.tuneActions button').last()
  assert.ok(await apply.isDisabled())
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),null)
  await workshop.locator('.rim').nth(1).click()
  await workshop.locator('.film').nth(1).click()
  assert.equal(await workshop.locator('[data-fresh]').count(),2)
  assert.equal(await apply.innerText(),'GPS до СТО')
  await apply.click()
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),null)
  assert.deepEqual(await earned.evaluate(()=>controls.atlas.goal),[1444,-520])
  await earned.evaluate(()=>{
    Object.assign(controls.player,{x:1444,z:-520,speed:6})
    controls.garage()
  })
  assert.equal(await earned.locator('#garageService').isVisible(),false)
  assert.match(await earned.locator('#garageGuide').innerText(),/Зупиніться тут/)
  await earned.evaluate(()=>{controls.player.speed=0;controls.garage()})
  assert.ok(await earned.evaluate(()=>{
    controls.toast('Ви на місці')
    return document.querySelector('#toast').getBoundingClientRect().bottom<=document.querySelector('#garageService').getBoundingClientRect().top
  }),'arrival hint clears the garage button')
  await earned.keyboard.press('7')
  await earned.waitForFunction(()=>document.querySelector('.tuningMenu .film:nth-of-type(2)')?.getAttribute('aria-pressed')==='true',null,{timeout:4000})
  assert.equal(await apply.innerText(),'Встановити')
  await apply.click()
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'5')
  await workshop.locator('.bodyFinish').nth(1).click()
  await apply.click()
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'37')
  await workshop.locator('.bodyFinish').nth(2).click()
  assert.ok(await apply.isDisabled())
  await workshop.locator('.bodyFinish').first().click()
  await apply.click()
  await workshop.locator('.film').nth(3).click()
  assert.ok(await apply.isDisabled())
  await earned.keyboard.press('Escape')
  await earned.evaluate(()=>window.notify())
  await earned.locator('.rewardNotice button').first().click({timeout:2500})
  assert.match(await earned.evaluate(()=>localStorage.getItem('zp-car-colours')),/mint/)
  await earned.locator('.rewardNotice button').first().click()
  assert.doesNotMatch(await earned.evaluate(()=>localStorage.getItem('zp-car-colours')),/mint/)
  await earned.keyboard.press('Escape')
  await earned.waitForTimeout(100)
  assert.equal(await earned.locator('.rewardSummary').isHidden(),true)
  assert.match(await earned.locator('.tuneShortcut').innerText(),/9 хв/)
  await earned.locator('.tuneShortcut').click()
  await workshop.locator('.rim').nth(5).click()
  assert.ok(await apply.isDisabled())
  await earned.keyboard.press('Escape')
  await earned.evaluate(()=>{
    localStorage.setItem('zp-stats',JSON.stringify([['a',4500,100,[],1]]))
    window.dispatchEvent(new CustomEvent('zp-tuning-unlock',{detail:{target:4500,after:4500,shared:false}}))
  })
  await earned.getByRole('button',{name:'Спробувати',exact:true}).click({timeout:3000})
  await earned.waitForFunction(()=>document.querySelectorAll('.tuningMenu .bodyFinish')[2].getAttribute('aria-pressed')==='true',null,{timeout:3000})
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'5')
  await earned.keyboard.press('Escape')
  await earned.evaluate(()=>{
    localStorage.setItem('zp-stats',JSON.stringify([['a',5401,100,[],1]]))
    window.dispatchEvent(new CustomEvent('zp-tuning-unlock',{detail:{target:5400,after:5401,shared:false}}))
  })
  await earned.getByRole('button',{name:'Спробувати',exact:true}).click({timeout:3000})
  await earned.waitForFunction(()=>document.querySelectorAll('.tuningMenu .film')[2].getAttribute('aria-pressed')==='true',null,{timeout:3000})
  assert.equal(await workshop.locator('.film').nth(2).getAttribute('aria-pressed'),'true')
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'5')
  await apply.click()
  // The saved plan keeps the previous stripe preview when the glass changes.
  assert.equal(await workshop.locator('[data-finish=body-stripes]').getAttribute('aria-pressed'),'true')
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'70')
  await earned.evaluate(()=>{
    localStorage.setItem('zp-stats',JSON.stringify([['a',6300,100,[],1]]))
    window.dispatchEvent(new Event('zp-progress-restored'))
  })
  const chrome=workshop.locator('[data-finish=rim-chrome]')
  assert.equal(await chrome.getAttribute('data-vip'),null)
  await chrome.click()
  await workshop.locator('[data-finish=body-stripes]').click()
  await apply.click({timeout:3000})
  assert.equal(await earned.evaluate(()=>localStorage.getItem('zp-tuning-2107')),'90')
  assert.deepEqual(prizes.errors,[])
  await earned.close()
  const vip=await mount(browser,`
    import {tuningPanel} from './src/tuningPanel.ts'
    const panel=tuningPanel(()=>{})
    document.querySelector('#ui').append(panel.root)
    localStorage.setItem('zp-stats',JSON.stringify([['a',7200,100,[],1]]))
    panel.refresh(0)
  `,{html:'<div id="ui" style="pointer-events:auto"></div>',init:'window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true',route:r=>r.url().includes('/api/zp/account')?{json:{}}:undefined})
  // The lobby-only panel allows unlocked previews but never writes a setup.
  await vip.page.locator('.bodyFinish').nth(1).click({force:true,timeout:3000})
  assert.equal(await vip.page.locator('.tuneActions button').last().isDisabled(),true)
  assert.equal(await vip.page.locator('.bodyFinish').nth(1).getAttribute('aria-pressed'),'true')
  await vip.page.locator('.bodyFinish').nth(3).click({force:true,timeout:3000})
  await vip.page.getByText('Отримати VIP',{exact:true}).click({force:true,timeout:3000})
  await vip.page.locator('dialog[open][data-vip]').waitFor({timeout:4000})
  assert.equal(await vip.page.evaluate(()=>localStorage.getItem('zp-tuning-2107')),null)
  assert.deepEqual(vip.errors,[])
  await vip.page.close()
  const streetOpacity=page=>page.evaluate(()=>{
    const place=document.getElementById('place')
    place.classList.add('arrived')
    place.getAnimations().forEach(a=>a.finish())
    return getComputedStyle(place).opacity
  })
  const desktop=await mount(browser,source,{viewport:{width:1280,height:720}})
  const pc=desktop.page
  const activeId=page=>page.evaluate(()=>document.activeElement.id)
  const keyFocus=async(page,key,id)=>{
    await page.keyboard.press(key)
    assert.equal(await activeId(page),id,key+' focuses '+id)
  }
  await keyFocus(pc,'Escape','resume')
  await keyFocus(pc,'ArrowDown','gamesMenu')
  await keyFocus(pc,'ArrowRight','quickPhoto')
  await keyFocus(pc,'ArrowRight','quickTransport')
  await keyFocus(pc,'ArrowLeft','quickPhoto')
  await keyFocus(pc,'ArrowLeft','gamesMenu')
  await keyFocus(pc,'ArrowDown','quickPhoto')
  await keyFocus(pc,'ArrowDown','quickTransport')
  await keyFocus(pc,'ArrowDown','quickTuning')
  await keyFocus(pc,'ArrowDown','quickGarage')
  await keyFocus(pc,'ArrowDown','tab-world')
  await keyFocus(pc,'End','tab-settings')
  await keyFocus(pc,'Home','tab-world')
  await keyFocus(pc,'Enter','hour')
  await keyFocus(pc,'ArrowDown','time')
  const time=pc.locator('#time')
  const hour=Number(await time.inputValue())
  await keyFocus(pc,'ArrowRight','time')
  assert.ok(Number(await time.inputValue())>hour,'the slider keeps its native arrow controls')
  await pc.keyboard.press('ArrowDown')
  await pc.keyboard.press('ArrowRight')
  await pc.keyboard.press('ArrowDown')
  assert.equal(await pc.evaluate(()=>document.activeElement?.getAttribute('data-weather')),'Overcast')
  await pc.keyboard.press('ArrowLeft')
  await keyFocus(pc,'ArrowLeft','tab-world')
  await keyFocus(pc,'2','tab-places')
  await keyFocus(pc,'1','tab-world')
  await keyFocus(pc,'ArrowDown','tab-places')
  assert.equal(await pc.locator('#tab-places').getAttribute('aria-selected'),'true')
  await keyFocus(pc,'ArrowRight','openMap')
  await keyFocus(pc,'ArrowLeft','tab-places')
  await keyFocus(pc,'ArrowRight','openMap')
  await keyFocus(pc,'ArrowDown','openSearch')
  await keyFocus(pc,'Enter','searchInput')
  await keyFocus(pc,'Escape','openSearch')
  await pc.keyboard.press('Escape')
  await pc.locator('#settings').waitFor({state:'hidden'})
  await keyFocus(pc,'c','tab-settings')
  await keyFocus(pc,'ArrowRight','nickname')
  await keyFocus(pc,'ArrowLeft','nickname')
  await pc.keyboard.press('Escape')
  await pc.evaluate(()=>{controls.mode();document.getElementById('kmh').textContent='188'})
  // A complete handbrake tap between renders still reaches the car.
  const brakeTime=await pc.evaluate(()=>{
    const emit=(type,timeStamp)=>{
      const e=new KeyboardEvent(type,{code:'Space',key:' ',cancelable:true})
      Object.defineProperty(e,'timeStamp',{value:timeStamp})
      window.dispatchEvent(e)
    }
    emit('keydown',5);emit('keyup',19)
    let total=0
    const tick=(dt,f,s,fast,brake)=>{if(brake)total+=dt}
    controls.timing.frame(controls.player,controls.keys,30,.03,tick)
    emit('keydown',31)
    window.dispatchEvent(new Event('blur'))
    controls.timing.frame(controls.player,controls.keys,60,.03,tick)
    return total
  })
  assert.ok(Math.abs(brakeTime-.014)<1e-9)
  for(const width of [540,1024,1280,1920]){
    await pc.setViewportSize({width,height:720})
    const radar=await pc.locator('#radar').boundingBox(),speed=await pc.locator('#speed').boundingBox()
    // The invitation to write to us and the menu stay in every state, clear of the map corner and the street name.
    for(const state of ['driving','passenger','sailing','looking']){
      const fault=await pc.evaluate(state=>{
        const had=document.body.classList.contains(state)
        document.body.classList.add(state)
        const box=q=>document.querySelector(q).getBoundingClientRect()
        const bar=['#requestHud','#menuBtn'].map(box),rest=['#place','#radar','#speed'].map(box)
        if(!had)document.body.classList.remove(state)
        const hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
        return bar.some(b=>!b.width||b.left<0||b.right>innerWidth||b.top<0||rest.some(r=>hit(b,r)))||hit(rest[0],rest[1])||hit(rest[0],rest[2])
      },state)
      assert.equal(fault,false,'corner bar while '+state+' at '+width)
    }
    assert.ok(radar.width>=108&&radar.width<=156&&radar.x+radar.width<width/2&&speed.x>width/2&&speed.x+speed.width<=width,'map on the left, speed on the right at '+width)
    assert.equal(await pc.locator('#speed #gear,#speed #nitro').filter({visible:true}).count(),0,'free driving has no nitro to count')
    assert.equal(await pc.locator('#radioBtn').count(),1)
    assert.equal(await pc.locator('#action button').filter({visible:true}).count(),0,'touch buttons stay off the car, R opens the radio')
  }
  await pc.evaluate(()=>{controls.player.tank={level:.4,limited:true};controls.nitroGauge()})
  assert.ok(await pc.locator('#speed #nitro').isVisible(),'a race shows the nitro left')
  await pc.evaluate(()=>{controls.player.tank={level:1};controls.nitroGauge()})
  await pc.evaluate(()=>{controls.player.drive=false;controls.mode()})
  assert.equal((await pc.locator('#radar').boundingBox()).width,156,'walking keeps the driving minimap')
  // The key works while the mouse is captured. The button lives in the settings.
  const filled=on=>pc.waitForFunction(on=>!!document.fullscreenElement===on,on,{timeout:5000})
  await pc.keyboard.press('u')
  await filled(true)
  assert.equal(await pc.evaluate(()=>controls.paused),false,'full screen keeps the game running')
  await pc.keyboard.press('u')
  await filled(false)
  const room=pc.locator('#roomList')
  const players=names=>pc.evaluate(names=>setPlayers(names),names)
  await pc.keyboard.down('w')
  await pc.keyboard.down('Tab')
  assert.ok(await room.isVisible())
  assert.equal(await pc.locator('#roomTitle').innerText(),'Соло')
  assert.deepEqual(await pc.evaluate(()=>[...controls.keys]),['KeyW'])
  assert.equal(await pc.locator('#roomNames .self').innerText().then(t=>t.replace(/\s+/g,' ')),'Ви 0 хв 0 км 0 0','the own results show without anybody else')
  await pc.evaluate(()=>{
    localStorage.setItem('zp-stats',JSON.stringify([['a',4000,52300,[],1]]))
    controls.room={status:'Онлайн',tone:'online',action:'',online:true,name:'Гість 8',names:['Гість 2','Гість 8','Гість 5'],
      scores:new Map([['Гість 5',[90000,1250000,41,17]]]),away:new Set(['Гість 2'])}
  })
  assert.deepEqual(await pc.locator('#roomNames small.away').allInnerTexts(),['Відійшов'])
  assert.deepEqual(await pc.locator('#roomNames bdi').allTextContents(),['Гість 5','Гість 8','Гість 2'],'the longest time leads, no score goes last')
  assert.match(await pc.locator('#roomNames li').nth(1).innerText(),/25 год\s+1\s250 км\s+41\s+17/)
  assert.match(await pc.locator('#roomNames .self').innerText(),/Ви\s+1 год 6 хв\s+52 км/)
  assert.equal(await pc.locator('#roomNames li').nth(3).locator('.time').innerText(),'')
  assert.deepEqual(await pc.locator('#roomNames .veteran').allTextContents(),['Гість 5'])
  assert.equal(await pc.locator('#roomReward progress').getAttribute('max'),'7200')
  assert.equal(await pc.locator('#roomReward progress').getAttribute('value'),'4000')
  await pc.evaluate(()=>localStorage.removeItem('zp-stats'))
  await players(['Гість 8','Гість 2'])
  assert.equal(await pc.locator('#roomTitle').innerText(),'Онлайн · 2 гравці')
  assert.equal(await pc.locator('#roomNames small').innerText(),'Ви')
  await players(['Гість 8','<i>new</i>','Гість 9'])
  assert.deepEqual(await pc.locator('#roomNames bdi').allTextContents(),['Гість 8','<i>new</i>','Гість 9'])
  await players(Array.from({length:100},(_,i)=>'Гість '+i))
  await pc.keyboard.press('PageDown')
  assert.ok(await pc.locator('#roomNames').evaluate(list=>list.scrollTop>0))
  await pc.keyboard.up('Tab')
  assert.ok(await room.isHidden())
  await pc.keyboard.up('w')
  await pc.keyboard.down('Tab')
  await pc.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert.ok(await room.isHidden())
  await pc.keyboard.up('Tab')
  await pc.keyboard.down('Tab')
  await pc.keyboard.press('t')
  assert.ok(await room.isHidden())
  await pc.keyboard.up('Tab')
  await pc.keyboard.down('Tab')
  assert.ok(await room.isHidden())
  await pc.keyboard.up('Tab')
  await pc.keyboard.press('Escape')
  await pc.locator('#goal').evaluate(b=>{b.hidden=false})
  assert.ok(await pc.locator('#radar').isVisible(),'a walking route keeps the map')
  await pc.locator('#goal').evaluate(b=>{b.hidden=true})
  await pc.keyboard.press('c')
  await pc.keyboard.down('Tab')
  assert.ok(await room.isHidden())
  await pc.keyboard.up('Tab')
  assert.equal(await streetOpacity(pc),'1','the street stays beside the map')
  assert.ok(await pc.locator('#streetOption').isHidden(),'a computer needs no setting for it')
  await pc.locator('#fullHud').check()
  assert.ok(await pc.locator('#streetOption').isHidden())
  assert.equal(await streetOpacity(pc),'1','full HUD always shows the street')
  await pc.keyboard.press('Escape')
  assert.ok(await pc.locator('#radar').isVisible(),'full HUD keeps the walking map')
  assert.equal(await pc.evaluate(()=>localStorage.getItem('zp-full-hud')),'1')
  await pc.locator('#fullHud').blur()
  await pc.keyboard.press('h')
  await pc.locator('#ui').waitFor({state:'hidden',timeout:2000})
  await pc.keyboard.press('h')
  await pc.setViewportSize({width:1280,height:720})
  // #303. A host may deny pointer lock. Real mouse events stop at the edge
  // of the viewport, so keep stepping controls with no new movement events.
  await pc.evaluate(()=>{
    const p=controls.player
    controls.engine=controls.ambience=undefined
    Object.assign(p,{drive:true,x:0,y:0,z:0,view:0,pitch:0,speed:0,side:0,tank:{},roadContact:{distance:0},tick(){},updateGhost(){}})
    Object.assign(p.world,{crossingAt(){},near:()=>({edges:[]})})
    controls.mode()
    // A detached target makes Chrome reject the lock through the normal API.
    const canvas=document.getElementById('game')
    canvas.requestPointerLock=canvas.requestPointerLock.bind(document.createElement('canvas'))
  })
  const orbit=()=>pc.evaluate(()=>{
    const p=controls.player
    let angle=0
    for(let i=0;i<160;i++){
      const start=p.view
      // Only tick the driving controls, leave the map and HUD asleep.
      controls.last=1000+i*40
      controls.frame(.04,controls.last)
      const delta=p.view-start
      angle+=Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    return angle
  })
  await pc.mouse.move(640,360)
  await pc.mouse.move(1279,360)
  assert.equal(await orbit(),0,'hover alone never spins the camera')
  await pc.mouse.move(640,360)
  await pc.mouse.down()
  await pc.mouse.move(1279,360)
  assert.equal(await pc.evaluate(()=>document.pointerLockElement===null),true)
  assert.match(await pc.locator('#toast').innerText(),/ліву кнопку миші/)
  assert.ok(await orbit()>2*Math.PI,'keep orbiting right without pointer lock')
  await pc.mouse.move(640,360)
  assert.equal(await orbit(),0,'moving off the edge stops the orbit')
  await pc.mouse.move(0,360)
  assert.ok(await orbit() < -2*Math.PI,'keep orbiting left')
  await pc.mouse.up()
  assert.equal(await orbit(),0,'release stops the orbit')
  await pc.mouse.down()
  await pc.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert.equal(await orbit(),0,'blur clears a held edge')
  await pc.mouse.up()
  await pc.keyboard.press('z')
  await pc.mouse.down()
  assert.equal(await orbit(),0,'the cabin keeps normal mouse look')
  await pc.mouse.up()
  await pc.keyboard.press('z')
  await pc.evaluate(()=>{delete document.getElementById('game').requestPointerLock})
  await pc.mouse.down()
  await pc.waitForFunction(()=>document.pointerLockElement===document.getElementById('game'),null,{timeout:3000})
  assert.equal(await orbit(),0,'a locked pointer never auto-turns')
  const turns=await pc.evaluate(()=>{
    const p=controls.player,canvas=document.pointerLockElement
    let angle=0
    for(let i=0;i<48;i++){
      const start=p.view
      canvas.dispatchEvent(new MouseEvent('mousemove',{movementX:100}))
      const delta=p.view-start
      angle+=Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    return angle
  })
  assert.ok(turns>4*Math.PI,'normal captured mouse deltas keep wrapping')
  await pc.mouse.up()
  assert.deepEqual(desktop.errors,[])
  await pc.close()
  const title=await mount(browser,source,{query:'menu',html:'<canvas id="game"></canvas><div id="ui"></div><div id="loading"></div>'})
  assert.equal(await activeId(title.page),'playCity')
  await keyFocus(title.page,'ArrowDown','cityRequest')
  await keyFocus(title.page,'ArrowRight','playCity')
  await keyFocus(title.page,'ArrowLeft','cityRequest')
  await keyFocus(title.page,'ArrowUp','playCity')
  await title.page.keyboard.press('Enter')
  await title.page.locator('#cityMenu').waitFor({state:'hidden'})
  assert.deepEqual(title.errors,[])
  await title.page.close()
  // Measure the bare HUD. The timed first-play guide can cover the room button
  // during the landscape rotation on slower runners.
  const {page,errors}=await mount(browser,source,{
    viewport:{width:844,height:390},hasTouch:true,query:'qa&touch=1',
    init:"localStorage.setItem('zp-controls-guide','1');localStorage.setItem('zp-voice-guide','shown')"
  })
  assert.deepEqual(errors,[])
  await page.setViewportSize({width:390,height:844})
  await keyFocus(page,'Escape','resume')
  await keyFocus(page,'ArrowDown','gamesMenu')
  await keyFocus(page,'ArrowDown','quickPhoto')
  await keyFocus(page,'ArrowDown','quickTransport')
  await keyFocus(page,'ArrowDown','quickTuning')
  await keyFocus(page,'ArrowDown','quickGarage')
  await keyFocus(page,'ArrowDown','tab-world')
  await keyFocus(page,'ArrowDown','tab-places')
  assert.ok(await page.locator('#pane-places').isHidden())
  await keyFocus(page,'Enter','menuBack')
  await keyFocus(page,'ArrowDown','openMap')
  await keyFocus(page,'ArrowUp','menuBack')
  await keyFocus(page,'Enter','tab-places')
  await page.keyboard.press('Escape')
  assert.equal(await streetOpacity(page),'0')
  await page.locator('#menuBtn').tap()
  await page.locator('#tab-settings').tap()
  await page.locator('#keepStreet').tap()
  assert.equal(await streetOpacity(page),'1','touch setting keeps the street')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-keep-street')),'1')
  await page.keyboard.press('Escape')
  await page.evaluate(()=>{controls.mode();document.querySelector('#kmh').textContent='188'})
  const named=()=>page.locator('#ui > button:visible,#bar button:visible,#action button:visible,#pad button:visible,#cityChat button:visible').evaluateAll(bs=>bs.map(b=>b.id).sort())
  assert.deepEqual(await named(),['FootBrake','Nitro','barChat','barRoom','menuBtn','radar','requestHud','viewSeat'],'on the move only the pedals, camera toggle, map and corner bar stay')
  assert.equal(await page.evaluate(()=>{
    document.body.classList.add('naming')
    const shown=getComputedStyle(document.getElementById('action')).overflow
    document.body.classList.remove('naming')
    return shown
  }),'visible','the camera name above its button is not cut off')
  await page.evaluate(()=>{controls.player.speed=0;controls.mode()})
  for(const [width,height] of [[320,568],[375,667],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    const blocked=await page.evaluate(()=>{
      // The star (games) button is gone from the phone HUD; «Перегони» stays in the menu.
      const ids=['base','Nitro','FootBrake','radar','menuBtn','requestHud','photoHud','speed','viewSeat','radioBtn','barChat','barRoom']
      const boxes=ids.map(id=>document.getElementById(id).getBoundingClientRect())
      return ids.filter((id,i)=>{
        const b=boxes[i]
        if(boxes.some((a,j)=>i!==j&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))return true
        if(id==='speed')return false
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
        return Math.min(b.width,b.height)<(id==='requestHud'?44:id==='gamesBtn'?46:48)||!hit?.closest('#'+id)
      })
    })
    assert.deepEqual(blocked,[],'reachable controls at '+width)
    assert.equal(await page.locator('#speak').isVisible(),false)
    assert.ok(await page.locator('#base').evaluate(b=>Number(getComputedStyle(b).opacity)>0))
    assert.deepEqual(await named(),['FootBrake','Nitro','barChat','barRoom','menuBtn','mode','photoHud','radar','radioBtn','requestHud','viewSeat'])
    await page.locator('#menuBtn').tap()
    await page.locator('#chatMenu').tap()
    assert.equal(await page.locator('#speak').isVisible(),true)
    await page.locator('#chatToggle').tap()
  }
  const session=await page.context().newCDPSession(page)
  const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const keys=()=>page.evaluate(()=>[...controls.keys])
  const power=()=>page.evaluate(()=>controls.thumb.value.power)
  const centre=async id=>{
    const b=await page.locator('#'+id).boundingBox()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  const stick={id:1,...await centre('base')},nitro={id:2,...await centre('pad #Nitro')}
  const brake={id:2,...await centre('FootBrake')}
  await touch('touchStart',[stick,brake])
  for(const id of ['FootBrake','Nitro','FootBrake']){
    await touch('touchMove',[{...stick,x:stick.x+60},{id:2,...await centre('pad #'+id)}])
    await page.waitForFunction(id=>controls.keys.has(id),id,{timeout:2000})
    assert.deepEqual(await keys(),[id])
    assert.equal(await page.evaluate(()=>controls.thumb.wheel),1)
  }
  await touch('touchCancel')
  assert.deepEqual(await keys(),[])
  await touch('touchStart',[stick,nitro])
  await touch('touchMove',[{...stick,x:stick.x+60,y:stick.y-80},nitro])
  await page.waitForFunction(()=>controls.thumb.wheel===1)
  assert.deepEqual(await keys(),['Nitro'])
  await touch('touchCancel')
  assert.deepEqual(await keys(),[])
  assert.equal(await power(),0)
  await page.evaluate(()=>{controls.player.speed=0;controls.mode()})
  assert.ok(await page.locator('#mode').isVisible())
  await page.evaluate(()=>{controls.player.drive=false;controls.mode()})
  assert.equal(await page.locator('#mode').isVisible(),false)
  assert.ok(await page.locator('#viewSeat').isHidden())
  await touch('touchStart',[{id:1,...await centre('Space')}])
  assert.deepEqual(await keys(),['Space'])
  await touch('touchEnd')
  assert.deepEqual(await keys(),[])
  assert.deepEqual(await page.locator('#pad button:visible').evaluateAll(bs=>bs.map(b=>b.id)),['myCar','Space'])
  await page.evaluate(()=>{controls.smoke={lit:true,stage:'drag'};controls.mode()})
  assert.ok(await page.locator('#cigarette').isVisible(),'a lit cigarette brings its button')
  await page.evaluate(()=>{controls.smoke=undefined;controls.mode()})
  await page.evaluate(()=>{controls.player.drive=true;controls.mode()})
  const k=page.keyboard
  const failures=[]
  await touch('touchStart',[{x:100,y:290}])
  await touch('touchMove',[{x:145,y:200}])
  assert.ok(await power()>.9)
  await k.press('t')
  await page.locator('#message').waitFor({timeout:2000})
  if(process.argv[2])await page.screenshot({path:process.argv[2]})
  if(await power())failures.push('stick still active in chat')
  await touch('touchEnd')
  await k.down('w')
  await k.press('Escape')
  await k.down('w')
  if((await keys()).includes('KeyW'))failures.push('typing repeats after chat')
  await k.up('w')
  for(const event of ['blur','hidden','pause','touchcancel']){
    await k.down('a')
    assert.ok((await keys()).includes('KeyA'))
    if(event==='pause'){
      await k.press('Escape')
      await k.press('Escape')
    }else if(event==='hidden'){
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
      })
    }else await page.evaluate(type=>window.dispatchEvent(new Event(type)),event)
    assert.deepEqual(await keys(),[])
    await k.down('a')
    if((await keys()).includes('KeyA'))failures.push('steering repeats after '+event)
    await k.up('a')
  }
  await k.press('t')
  await k.type('wasd q e m p ')
  assert.deepEqual(await keys(),[])
  await k.press('Escape')
  await k.down('w')
  assert.deepEqual(await keys(),['KeyW'])
  await k.up('w')
  assert.deepEqual(await keys(),[])
  // Arrows hold the same axes as WASD and share their release paths.
  const prevented=code=>page.evaluate(code=>{
    const e=new KeyboardEvent('keydown',{code,key:code,bubbles:true,cancelable:true})
    document.activeElement.dispatchEvent(e)
    window.dispatchEvent(new KeyboardEvent('keyup',{code,key:code}))
    return e.defaultPrevented
  },code)
  assert.equal(await prevented('ArrowUp'),true,'gameplay arrows do not scroll the page')
  await k.down('w')
  await k.down('ArrowUp')
  await k.up('w')
  assert.deepEqual(await keys(),['ArrowUp'],'ArrowUp keeps moving after W lifts')
  await k.up('ArrowUp')
  assert.deepEqual(await keys(),[])
  for(const event of ['blur','hidden','chat']){
    await k.down('ArrowLeft')
    await k.down('d')
    if(event==='chat')await k.press('t')
    else if(event==='hidden'){
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
      })
    }else await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    assert.deepEqual(await keys(),[],'arrows clear on '+event)
    await k.up('d')
    await k.up('ArrowLeft')
    if(event==='chat'){
      await k.type('ab')
      for(const arrow of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])await k.press(arrow)
      assert.deepEqual(await keys(),[])
      assert.equal(await page.locator('#message').evaluate(i=>i.value),'ab')
      assert.equal(await page.locator('#message').evaluate(i=>i.selectionStart),2)
      await k.press('ArrowLeft')
      assert.equal(await page.locator('#message').evaluate(i=>i.selectionStart),1,'chat arrows move the caret')
      await page.locator('#message').fill('')
      await k.press('Escape')
    }
  }
  await page.evaluate(()=>{const i=document.createElement('input');i.id='field';i.value='abc';document.body.append(i)})
  await page.locator('#field').focus()
  await page.locator('#field').evaluate(i=>i.setSelectionRange(3,3))
  await k.down('ArrowLeft')
  await k.down('ArrowUp')
  assert.deepEqual(await keys(),[],'a focused field keeps its arrows')
  await k.up('ArrowLeft')
  await k.up('ArrowUp')
  assert.ok(await page.locator('#field').evaluate(i=>i.selectionStart<3),'field arrows move the caret')
  assert.equal(await prevented('ArrowDown'),false)
  await page.locator('#field').evaluate(i=>{i.blur();i.remove()})
  assert.deepEqual(errors,[])
  assert.ok(await page.locator('#pad #Nitro').isVisible())
  // Both shared keys are height controls in photo mode.
  await page.evaluate(()=>{controls.photo.toggle()})
  for(const code of ['Space','KeyQ']){
    const {x,y,width,height}=await page.locator('#'+code).boundingBox()
    const point={x:x+width/2,y:y+height/2}
    await touch('touchStart',[point])
    assert.ok((await keys()).includes(code))
    await k.down(code)
    await k.up(code)
    if(!(await keys()).includes(code))failures.push('keyboard release cancels held '+code)
    await touch('touchCancel')
    // The page can receive the cancel a frame after the browser accepts it.
    await page.waitForFunction(()=>!controls.keys.size)
    await touch('touchStart',[point])
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await k.down(code)
    assert.ok((await keys()).includes(code))
    await touch('touchEnd')
    if(!(await keys()).includes(code))failures.push('old touch cancels new '+code)
    await k.up(code)
    assert.deepEqual(await keys(),[])
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failures,[])
  console.log('PASS driving input interruptions')
})
