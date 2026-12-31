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
  if(out)await page.locator('#cityChat').screenshot({path:join(out,'chat.png')})
  console.log('The owner gives and removes roles, others see no list, and only the relay flag draws a badge.')
})
