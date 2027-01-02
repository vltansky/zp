import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'
// Usage: node qa/accountRoles.mjs [folder for pictures]
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const source=`
  import {configurePlayerAccount,openPlayerAccount} from './src/accountEntry.ts'
  import {cityChat} from './src/cityChat.ts'
  configurePlayerAccount(()=>({nickname:'Козак',car:'Таврія'}))
  window.account=()=>openPlayerAccount('menu')
  window.chat=()=>{
    const chat=cityChat({toast(){}},()=>{},()=>{})
    chat.status({status:'Онлайн · 2 гравці',action:'У соло',tone:'online',online:true,name:''},true)
    chat.append('Гість 1','Вітаю в Запоріжжі!',false,'Козак',true,'admin')
    chat.append('Гість 3','Катаємось?',false,'Мрія',true,'vip')
    chat.append('Гість 2','Привіт!',false,'Адмін',true)
  }
`
await withBrowser(async browser=>{
  const open=async(rights,viewport)=>{
    let roles=[{email:'friend@example.com',role:'admin'}]
    const {page,errors}=await mount(browser,source,{html:chatShell,viewport,query:'x',deviceScaleFactor:2,
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true;sessionStorage.setItem('zp-wix-player','${member}')`,
      route:request=>{
        const route=new URL(request.url()).pathname.split('/api/zp/account')[1]
        if(route==='/session')return {json:{member,profile:{nickname:'Козак',car:'Таврія'},...rights}}
        if(route==='/photos')return {json:{photos:[]}}
        if(route==='/roles'){
          const change=request.postDataJSON()
          if(change?.email==='bad@example.com')return {status:502,json:{error:'down'}}
          if(change)roles=[...roles.filter(r=>r.email!==change.email),...change.role?[{email:change.email,role:change.role}]:[]]
          return {json:{roles}}
        }
      }})
    await page.evaluate(()=>window.account())
    await page.waitForSelector('#playerAccount [data-member]:not([hidden])')
    return {page,errors}
  }
  for(const [name,viewport] of [['desktop',{width:1000,height:760}],['phone',{width:390,height:780}]]){
    const {page,errors}=await open({role:'admin',owner:true},viewport)
    const rows=page.locator('[data-role-list] li span')
    await rows.first().waitFor()
    await page.fill('#roleEmail','new@example.com')
    await page.click('[data-role-form] button')
    await rows.nth(1).waitFor()
    assert.deepEqual(await rows.allTextContents(),['friend@example.com','new@example.com'])
    assert.equal(await page.inputValue('#roleEmail'),'')
    assert.deepEqual(await rows.evaluateAll(list=>list.map(e=>e.dataset.badge)),['Адмін','VIP'])
    assert.equal(await page.getAttribute('[data-nickname]','data-badge'),'Адмін')
    if(out)await page.screenshot({path:join(out,name+'.png')})
    await page.click('[data-role-list] li:first-child button')
    await page.waitForFunction(()=>document.querySelectorAll('[data-role-list] li').length===1)
    // A failed change keeps the typed address.
    await page.fill('#roleEmail','bad@example.com')
    await page.press('#roleEmail','Enter')
    await page.waitForSelector('[data-note][data-error]')
    assert.equal(await page.inputValue('#roleEmail'),'bad@example.com')
    assert.equal(await page.evaluate(()=>document.querySelector('#playerAccount').scrollWidth>document.querySelector('#playerAccount').clientWidth),false)
    assert.deepEqual(errors,[])
    await page.close()
  }
  const {page}=await open({role:'vip'},{width:1000,height:760})
  assert.equal(await page.locator('[data-roles]').isVisible(),false,'only the owner sees the list')
  assert.equal(await page.getAttribute('[data-nickname]','data-badge'),'VIP')
  await page.click('#playerAccount [data-close]')
  await page.evaluate(()=>window.chat())
  assert.deepEqual(await page.locator('#cityLog div>button:first-child').evaluateAll(list=>list.map(b=>b.dataset.badge)),['Адмін','VIP',undefined],
    'a nickname does not make a badge')
  assert.equal(await page.locator('#moderate').isVisible(),false,'a VIP has no list of players')
  if(out)await page.locator('#cityChat').screenshot({path:join(out,'chat.png')})
  const list=await mount(browser,`
    import {moderation} from './src/moderation.ts'
    window.asked=[]
    const ui={paused:false,release(){},toast(){}}
    window.ui=ui
    window.list=moderation(ui,()=>[{name:'Гість 3',label:'Мрія',role:'vip',metres:1840},{name:'Гість 2',label:'Крикун',metres:12},{name:'Гість 4',label:'Козак',role:'admin'}],(...a)=>!!asked.push(a))
    window.list.open()`,{viewport:{width:390,height:700},deviceScaleFactor:2})
  const rows=list.page.locator('#moderation li')
  assert.deepEqual(await rows.evaluateAll(l=>l.map(r=>r.dataset.name)),['Гість 2','Гість 3','Гість 4'],'nearest first')
  assert.equal(await rows.nth(2).locator('button').count(),0,'admins cannot act on each other')
  const remove=rows.first().locator('button').nth(1)
  await remove.click()
  assert.deepEqual(await list.page.evaluate(()=>window.asked),[],'the first press only asks')
  if(out)await list.page.screenshot({path:join(out,'moderation.png')})
  await remove.click()
  assert.deepEqual(await list.page.evaluate(()=>window.asked),[['Гість 2','remove']])
  await list.page.fill('#moderation input','мрі')
  assert.equal(await list.page.locator('#moderation li:visible').count(),1)
  await list.page.evaluate(()=>window.list.gone('Гість 3'))
  assert.equal(await rows.count(),2)
  // The first Escape clears the search field.
  for(let i=0;i<2;i++)await list.page.keyboard.press('Escape')
  await list.page.waitForFunction(()=>!document.querySelector('#moderation').open&&!window.ui.paused)
  assert.deepEqual(list.errors,[])
  // The real client: the button appears only for a proven admin on a relay that supports it.
  const live=await mount(browser,`import {multiplayer} from './src/multiplayer.ts'
    window.sent=[];window.toasts=[]
    window.WebSocket=class{
      static OPEN=1
      readyState=1
      constructor(){window.socket=this}
      send(raw){if(raw!=='ping')sent.push(JSON.parse(raw))}
      close(){}
      emit(data){this.onmessage({data:JSON.stringify(data)})}
    }
    multiplayer({atlas:{},player:{drive:false,x:0,z:0},release(){},toast(t){toasts.push(t)}},{follow(){},guests(){},forget(){}},{add(){}})
    socket.emit({type:'welcome',roomId:'r',chat:true,name:'Гість 1',badges:true,moderation:true,
      roster:[{name:'Гість 2',pose:{type:'pose',seq:1,x:3,y:0,z:4,yaw:0,model:0,jump:false,nick:'Крикун'}}]})`,
    {query:'qa&multiplayer=local',html:chatShell})
  const button=live.page.locator('#moderate')
  assert.equal(await button.isVisible(),false)
  // `.cityTag` sets its own white, so the VIP colour over the head needs a stronger rule.
  assert.equal(await live.page.evaluate(()=>{
    const tag=document.createElement('div')
    tag.className='cityTag';tag.dataset.role='vip'
    document.body.append(tag)
    const {color}=getComputedStyle(tag)
    tag.remove()
    return color
  }),'rgb(255, 157, 232)')
  await live.page.evaluate(()=>socket.emit({type:'role',name:'Гість 1',role:'admin'}))
  await button.click()
  assert.match(await live.page.locator('#moderation li').innerText(),/Крикун\s+5 м/)
  const mute=live.page.locator('#moderation li button').first()
  await mute.click()
  await mute.click()
  assert.deepEqual(await live.page.evaluate(()=>sent.at(-1)),{type:'moderate',name:'Гість 2',act:'mute'})
  await live.page.evaluate(()=>socket.emit({type:'moderated',name:'Гість 2',act:'mute',ok:true}))
  assert.match(await live.page.evaluate(()=>toasts.at(-1)),/Крикун · чат вимкнено/)
  await live.page.evaluate(()=>socket.emit({type:'leave',name:'Гість 2'}))
  assert.equal(await live.page.locator('#moderation li').count(),0)
  assert.deepEqual(live.errors,[])
  console.log('The owner gives and removes roles, others see no list, and only the relay flag draws a badge.')
})
