import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

// Tag a player from the list, and see a message that calls this player.
const out=process.env.SHOT
await withBrowser(async browser=>{
  for(const touch of [false,true]){
    const {page,errors}=await mount(browser,`import {cityChat} from './src/cityChat.ts'
window.game={cityChat}`,{query:'qa'+(touch?'&touch=1':''),viewport:touch?{width:390,height:844}:{width:1000,height:600},
      hasTouch:touch,deviceScaleFactor:2,html:chatShell+'<button id="chatMenu" hidden></button>'})
    await page.evaluate(touch=>{
      document.body.classList.toggle('touchUi',touch)
      document.body.style.background='#5d7480'
      window.sent=[];window.toasts=[]
      const people=[{name:'Гість 1',label:'Гість 1',me:true},{name:'Гість 2',label:'Оля'},{name:'Гість 3',label:'Олег К'},{name:'Гість 4',label:'Макс'}]
      people[0].label='Влад'
      window.chat=game.cityChat({touch,release(){},toast:t=>toasts.push(t)},text=>sent.push(text),()=>{},()=>true,()=>{},()=>people)
      chat.status({status:'Онлайн · 4 гравці',action:'У соло',tone:'online',online:true,name:'Влад'},true)
    },touch)
    const input=page.locator('#message'),list=page.locator('#tagList'),names=()=>list.locator('button').allTextContents()
    const open=()=>touch?page.locator('#barChat').tap():page.keyboard.press('t')
    await page.evaluate(()=>chat.append('Гість 2','@Влад, їдемо на Хортицю?',false,'Оля',true))
    assert.deepEqual(await page.evaluate(()=>toasts),['Оля згадує вас у чаті'])
    assert.equal(await page.locator('#cityLog .tagged mark[data-me]').textContent(),'@Влад')
    if(touch)assert.equal(await page.locator('#phoneFeed .tagged mark[data-me]').count(),1)
    if(out)await page.screenshot({path:`${out}-${touch?'phone':'desktop'}-called.png`})

    await open()
    await input.fill('Привіт')
    // The button works on layouts with no @ key and adds the space before it.
    const at=page.locator('#tagPlayer')
    await(touch?at.tap():at.click())
    assert.equal(await input.inputValue(),'Привіт @')
    assert.deepEqual(await names(),['Макс','Олег К','Оля'])
    assert.equal(await input.evaluate(e=>e===document.activeElement),true)
    await input.pressSequentially('Ол')
    assert.deepEqual(await names(),['Олег К','Оля'])
    if(out)await page.screenshot({path:`${out}-${touch?'phone':'desktop'}-list.png`})
    if(touch)await list.locator('button').nth(1).tap()
    else{
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
    }
    assert.equal(await input.inputValue(),'Привіт @Оля ')
    assert.equal(await list.isVisible(),false)
    assert.equal(await input.evaluate(e=>e===document.activeElement),true)
    assert.equal(await page.evaluate(()=>sent.length),0)
    await page.keyboard.press('Enter')
    assert.deepEqual(await page.evaluate(()=>sent),['Привіт @Оля'])
    await page.evaluate(()=>{chat.finish();chat.append('Гість 1',sent[0],true,'Влад')})
    // Escape closes the list first and keeps the draft.
    await open()
    await input.pressSequentially('@М')
    await page.keyboard.press('Escape')
    assert.equal(await list.isVisible(),false)
    assert.equal(await input.inputValue(),'@М')
    await page.keyboard.press('Escape')
    assert.equal(await input.isVisible(),false)
    // Own words and a muted player never call.
    await page.evaluate(()=>chat.append('Гість 1','я @Влад',true,'Влад'))
    assert.equal(await page.evaluate(()=>toasts.length),1)
    // The open history uses the available height without pushing the input or tags offscreen.
    await page.evaluate(()=>{
      for(let i=0;i<40;i++)chat.append('Гість 2','Повідомлення '+i,false,'Оля')
    })
    await open()
    const log=page.locator('#cityLog')
    const remaining=()=>log.evaluate(e=>e.scrollHeight-e.scrollTop-e.clientHeight)
    assert.ok((await log.boundingBox()).height>(touch?500:300))
    assert.ok(await remaining()<=1)
    if(touch){
      // Simulate the visual viewport resize independently of the game canvas.
      const keyboard=height=>page.evaluate(height=>{
        Object.defineProperty(visualViewport,'height',{value:height,configurable:true})
        visualViewport.dispatchEvent(new Event('resize'))
      },height)
      await keyboard(420)
      // A fullscreen phone can report the keyboard height without the
      // accessory toolbar. Leave the entire field and Send above both.
      const normal=await input.boundingBox()
      await page.evaluate(()=>document.documentElement.requestFullscreen())
      await input.fill('Зустрінемось на площі')
      const send=page.locator('#cityChat form button:not([type=button])')
      for(const control of [input,send]){
        const box=await control.boundingBox()
        assert.ok(box.y+box.height<=420-56,'keyboard toolbar covers the editor')
      }
      assert.ok((await log.boundingBox()).height>60)
      await input.fill('')
      await page.evaluate(()=>document.exitFullscreen())
      assert.equal((await input.boundingBox()).y,normal.y)
      assert.ok(await remaining()<=1)
      await log.evaluate(e=>{e.scrollTop=50})
      await keyboard(380)
      assert.equal(await log.evaluate(e=>e.scrollTop),50)
      await page.setViewportSize({width:844,height:390})
      await log.evaluate(e=>{e.scrollTop=e.scrollHeight})
      await keyboard(180)
      await page.evaluate(()=>document.documentElement.requestFullscreen())
      assert.ok(await remaining()<=1)
      assert.ok((await log.boundingBox()).height>=30)
    }
    await input.fill('@')
    const field=await input.boundingBox(),tags=await list.boundingBox()
    assert.ok(tags.height>=40&&tags.y+tags.height<=field.y)
    assert.ok(field.y+field.height<=(touch?180:600))
    if(touch)await page.evaluate(()=>document.exitFullscreen())
    await (touch?page.locator('#cancelChat').tap():page.keyboard.press('Escape'))
    if(!touch)await page.keyboard.press('Escape')
    assert.equal(await input.isVisible(),false)
    if(touch){
      await page.setViewportSize({width:390,height:844})
      await page.evaluate(()=>delete visualViewport.height)
    }
    // A mute survives closing the editor. Restore only one sender, preserving the draft.
    await open()
    await page.evaluate(()=>{
      window.changes=[]
      chat.onMute=name=>changes.push([name,chat.muted.has(name)])
      chat.append('Гість 3','Привіт',false,'Олег К',true)
      chat.append('Гість 2','Скарга',false,'Оля',true)
    })
    const press=button=>touch?button.tap():button.click()
    // A name tags its player at the caret, keeps the draft and mutes nobody.
    const sender=name=>log.getByRole('button',{name,exact:true}).last()
    await input.fill('Привіт')
    await press(sender('Оля'))
    assert.equal(await input.inputValue(),'Привіт @Оля ')
    await input.pressSequentially('і @Ол')
    await press(sender('Олег К'))
    assert.equal(await input.inputValue(),'Привіт @Оля і @Олег К ')
    assert.equal(await list.isVisible(),false)
    assert.equal(await input.evaluate(e=>e===document.activeElement),true)
    assert.equal(await page.evaluate(()=>chat.muted.size),0)
    if(out)await page.screenshot({path:`${out}-${touch?'phone':'desktop'}-name.png`})
    await press(page.locator('#cancelChat'))
    // With the editor closed, a name opens it. A phone hides the history then.
    if(touch)await open()
    await press(sender('Оля'))
    assert.equal(await input.inputValue(),'@Оля ')
    assert.deepEqual(await page.evaluate(()=>changes),[])
    // A report is what mutes.
    for(const name of ['Гість 3','Гість 2'])await press(log.locator(`[data-sender="${name}"] .report`).last())
    assert.equal(await log.locator('[data-sender="Гість 2"]').count(),0)
    await press(page.locator('#cancelChat'))
    await open()
    await input.fill('Моя чернетка')
    const restore=page.getByRole('button',{name:'Увімкнути повідомлення · Оля'})
    assert.equal(await restore.isVisible(),true)
    await press(restore)
    assert.equal(await input.inputValue(),'Моя чернетка')
    assert.deepEqual(await page.evaluate(()=>changes),[['Гість 3',true],['Гість 2',true],['Гість 2',false]])
    await page.evaluate(()=>{
      chat.append('Гість 2','Видно',false,'Оля')
      chat.append('Гість 3','Приховано',false,'Олег К')
    })
    assert.deepEqual(await log.locator('[data-sender="Гість 2"] bdi').allTextContents(),['Видно'])
    assert.equal(await log.locator('[data-sender="Гість 3"]').count(),0)
    await page.evaluate(()=>chat.resetHistory())
    assert.equal(await page.getByRole('button',{name:/Увімкнути повідомлення/}).count(),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('PASS tags: list, keyboard, touch, highlight, notice, name tags, report mutes, selective unmute')
})
