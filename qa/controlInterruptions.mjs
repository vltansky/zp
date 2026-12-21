import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Mount the game controls without the renderer or a live relay.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import {PerspectiveCamera} from 'three'
    import {Controls} from './src/control.ts'
    import {cityChat} from './src/cityChat.ts'
    import {menuReady} from './src/menu.ts'
    const place={id:'test',name:'Запоріжжя',p:[0,0]}
    const player={drive:true,speed:12,model:0,world:{cells:new Map(),city:{bounds:[0,0,100,100],places:[place],buildings:[]}}}
    window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['car'],new PerspectiveCamera(),{})
    cityChat(controls,()=>{},()=>{}).status({status:'Онлайн · 3 гравці',tone:'online',action:'У соло',name:'Гість'},true)
    menuReady()
  `,{viewport:{width:844,height:390},hasTouch:true,query:'qa&touch=1'})
  assert.deepEqual(errors,[])
  await page.evaluate(()=>{controls.mode();document.querySelector('#kmh').textContent='188'})
  for(const [width,height] of [[320,568],[375,667],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    const blocked=await page.evaluate(()=>{
      const ids=['Gas','Space','radar','menuBtn','speed']
      const boxes=ids.map(id=>document.getElementById(id).getBoundingClientRect())
      return ids.filter((id,i)=>{
        const b=boxes[i]
        if(boxes.some((a,j)=>i!==j&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))return true
        if(id==='speed')return false
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
        return Math.min(b.width,b.height)<48||!hit?.closest('#'+id)
      })
    })
    assert.deepEqual(blocked,[],'reachable controls at '+width)
    assert.equal(await page.locator('#speak').isVisible(),false)
    assert.equal(await page.locator('#base').evaluate(b=>getComputedStyle(b).opacity),'0')
    assert.deepEqual(await page.locator('#ui > button:visible,#action button:visible,#pad button:visible,#cityChat button:visible').evaluateAll(bs=>bs.map(b=>b.id).sort()),['Gas','Space','menuBtn','radar'])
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
  const stick={id:1,...await centre('base')},gas={id:2,...await centre('Gas')}
  await touch('touchStart',[stick,gas])
  await touch('touchMove',[{...stick,x:stick.x+60,y:stick.y-80},gas])
  assert.ok((await keys()).includes('Gas'))
  assert.equal(await page.evaluate(()=>controls.thumb.wheel),1)
  await touch('touchMove',[stick,{...gas,y:gas.y-60}])
  await page.waitForFunction(()=>controls.thumb.gas?.boost,null,{timeout:3000})
  await touch('touchMove',[stick,gas])
  await page.waitForFunction(()=>!controls.thumb.gas?.boost&&controls.keys.has('Gas'),null,{timeout:3000})
  await touch('touchCancel')
  assert.equal(await page.evaluate(()=>controls.thumb.gas),undefined)
  assert.deepEqual(await keys(),[])
  assert.equal(await power(),0)
  await page.evaluate(()=>{controls.player.speed=0;controls.mode()})
  assert.ok(await page.locator('#mode').isVisible())
  await page.evaluate(()=>{controls.player.drive=false;controls.mode()})
  assert.equal(await page.locator('#mode,#pad button').filter({visible:true}).count(),0)
  await page.touchscreen.tap(580,200)
  assert.ok(await page.evaluate(()=>controls.jumpTap))
  await page.locator('#menuBtn').tap()
  await page.locator('#tab-controls').tap()
  await page.locator('#extraButtons').check()
  await page.locator('#resume').tap()
  assert.deepEqual(await page.locator('#pad button:visible').evaluateAll(bs=>bs.map(b=>b.id)),['Space'])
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
  for(const code of ['Space','KeyQ']){
    // The second shared key is now a height control in photo mode only.
    if(code==='KeyQ')await page.evaluate(()=>{controls.photo.toggle()})
    const {x,y,width,height}=await page.locator('#'+code).boundingBox()
    const point={x:x+width/2,y:y+height/2}
    await touch('touchStart',[point])
    assert.ok((await keys()).includes(code))
    await k.down(code)
    await k.up(code)
    if(!(await keys()).includes(code))failures.push('keyboard release cancels held '+code)
    await touch('touchCancel')
    assert.deepEqual(await keys(),[])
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
