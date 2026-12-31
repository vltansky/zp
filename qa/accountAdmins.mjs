import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'
// Usage: node qa/accountAdmins.mjs [folder for pictures]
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
    chat.append('Гість 1','Вітаю в Запоріжжі!',false,'Козак',true,true)
    chat.append('Гість 2','Привіт!',false,'Адмін',true)
  }
`
await withBrowser(async browser=>{
  const open=async(rights,viewport)=>{
    let emails=['friend@example.com']
    const {page,errors}=await mount(browser,source,{html:chatShell,viewport,query:'x',deviceScaleFactor:2,
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true;sessionStorage.setItem('zp-wix-player','${member}')`,
      route:request=>{
        const route=new URL(request.url()).pathname.split('/api/zp/account')[1]
        if(route==='/session')return {json:{member,profile:{nickname:'Козак',car:'Таврія'},...rights}}
        if(route==='/photos')return {json:{photos:[]}}
        if(route==='/admins'){
          const change=request.postDataJSON()
          if(change?.email==='bad@example.com')return {status:502,json:{error:'down'}}
          if(change)emails=change.admin?[...emails,change.email].sort():emails.filter(e=>e!==change.email)
          return {json:{emails}}
        }
      }})
    await page.evaluate(()=>window.account())
    await page.waitForSelector('#playerAccount [data-member]:not([hidden])')
    return {page,errors}
  }
  for(const [name,viewport] of [['desktop',{width:1000,height:760}],['phone',{width:390,height:780}]]){
    const {page,errors}=await open({admin:true,owner:true},viewport)
    const rows=page.locator('[data-admin-list] li span')
    await rows.first().waitFor()
    await page.fill('#adminEmail','new@example.com')
    await page.click('[data-admin-form] button')
    await rows.nth(1).waitFor()
    assert.deepEqual(await rows.allTextContents(),['friend@example.com','new@example.com'])
    assert.equal(await page.inputValue('#adminEmail'),'')
    assert.equal(await page.getAttribute('[data-nickname]','data-role'),'Адмін')
    if(out)await page.screenshot({path:join(out,name+'.png')})
    await page.click('[data-admin-list] li:first-child button')
    await page.waitForFunction(()=>document.querySelectorAll('[data-admin-list] li').length===1)
    // A failed change keeps the typed address.
    await page.fill('#adminEmail','bad@example.com')
    await page.press('#adminEmail','Enter')
    await page.waitForSelector('[data-note][data-error]')
    assert.equal(await page.inputValue('#adminEmail'),'bad@example.com')
    assert.equal(await page.evaluate(()=>document.querySelector('#playerAccount').scrollWidth>document.querySelector('#playerAccount').clientWidth),false)
    assert.deepEqual(errors,[])
    await page.close()
  }
  const {page}=await open({},{width:1000,height:760})
  assert.equal(await page.locator('[data-admins]').isVisible(),false,'only the owner sees the list')
  assert.equal(await page.getAttribute('[data-nickname]','data-role'),null)
  await page.click('#playerAccount [data-close]')
  await page.evaluate(()=>window.chat())
  assert.deepEqual(await page.locator('#cityLog div>button:first-child').evaluateAll(list=>list.map(b=>b.dataset.role)),['Адмін',undefined],
    'a nickname does not make a badge')
  if(out)await page.locator('#cityChat').screenshot({path:join(out,'chat.png')})
  console.log('The owner adds and removes admins, others see no list, and only the relay flag draws a badge.')
})
