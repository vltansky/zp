import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'

const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const profile={nickname:'Мрія',car:'Таврія'}
const script=await bundle(`
  import {configurePlayerAccount,openPlayerAccount} from './src/accountEntry.ts'
  import {playerStore,saveScope,readSave,chosenCarKey} from './src/playerSave.ts'
  window.openAccount=()=>openPlayerAccount('menu')
  window.discover=()=>playerStore.setItem('zp-album','["bridge"]')
  window.restoredAccount={member:saveScope,nickname:readSave('zp-nick'),car:readSave(chosenCarKey)}
  configurePlayerAccount(()=>window.restoredAccount,undefined,name=>window.restoredAccount.nickname=name)
`)
const tuningScript=await bundle(`
  import {tuningPanel} from './src/tuningPanel.ts'
  window.tuning=tuningPanel(()=>{})
  document.body.append(window.tuning.root)
  window.tuning.refresh(2)
`)

await withBrowser(async browser=>{
  async function open(session,scope,connect=false){
    const page=await browser.newPage()
    await page.addInitScript(scope=>{
      window.__ZP_WIX_ACCOUNT__=true
      window.__ZP_WIX_HOSTED__=true
      if(scope&&!sessionStorage.getItem('qa-scope-seeded')){
        sessionStorage.setItem('qa-scope-seeded','1')
        sessionStorage.setItem('zp-wix-player',scope)
      }
    },scope)
    await page.route('**/*',route=>{
      if(route.request().url().startsWith('https://lh3.googleusercontent.com/')){
        return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'image/png',path:'public/zp-192.png'})
      }
      if(route.request().url().endsWith('/save')){
        Object.assign(session.profile,route.request().postDataJSON().profile)
        return route.fulfill({json:{}})
      }
      if(route.request().url().endsWith('/photos'))return route.fulfill({json:{photos:[]}})
      if(new URL(route.request().url()).pathname==='/api/zp/account/session'){
        return session ? route.fulfill({json:{...session,...(route.request().headers()['x-zp-google']==='1'&&{defaults:{nickname:'Лада',photo:'https://lh3.googleusercontent.com/a/test'}})}}) : route.fulfill({status:503,json:{error:'Wix unavailable'}})
      }
      return route.fulfill({contentType:'text/html',body:'<div id="ui"></div><script>'+script+'</script>'})
    })
    if(connect==='google')await page.addInitScript(()=>{
      if(location.search==='?account=connected')sessionStorage.setItem('zp-google-login','1')
    })
    else if(connect)await page.addInitScript(()=>{
      if(location.search==='?account=connected')sessionStorage.setItem('zp-account-pending-profile',JSON.stringify({nickname:'Січ'}))
    })
    await page.goto('http://localhost/zp/'+(connect?'?account=connected':''))
    return page
  }

  const signedIn=await open({member,profile})
  await signedIn.waitForFunction(member=>window.restoredAccount?.member===member,member,{timeout:5000})
  assert.deepEqual(await signedIn.evaluate(()=>window.restoredAccount),{member,...profile})
  assert.equal(await signedIn.locator('#playerAccount[open]').count(),0)
  await signedIn.reload()
  assert.deepEqual(await signedIn.evaluate(()=>window.restoredAccount),{member,...profile})
  // A fresh tab must keep a local edit that Wix has not received yet.
  await signedIn.evaluate(member=>{
    localStorage.setItem('zp-member:'+member+':zp-nick','Локальна зміна')
    sessionStorage.removeItem('zp-wix-player')
  },member)
  // The check runs while the city loads, so a reload there restarts the whole download.
  let loads=0
  const count=frame=>{if(frame===signedIn.mainFrame())loads++}
  signedIn.on('framenavigated',count)
  const checked=signedIn.waitForResponse('**/api/zp/account/session')
  await signedIn.reload()
  await checked
  await signedIn.waitForTimeout(500)
  signedIn.off('framenavigated',count)
  assert.equal(loads,1,'a new tab of a signed-in player reloaded while loading')
  assert.deepEqual(await signedIn.evaluate(()=>window.restoredAccount),{member,...profile,nickname:'Локальна зміна'})
  await signedIn.goto('http://localhost/zp/?account=ready')
  const field=signedIn.locator('#cardNick')
  const save=()=>signedIn.waitForRequest('**/save',{timeout:10000}).then(req=>req.postDataJSON())
  // Slow browsers can send the nickname and avatar in separate debounce windows.
  const rename=save()
  await field.fill('Дніпро!')
  await field.press('Enter')
  assert.equal((await rename).profile.nickname,'Дніпро')
  assert.equal(await signedIn.evaluate(()=>window.restoredAccount.nickname),'Дніпро')
  const sent=save()
  await signedIn.evaluate(()=>{
    window.discover()
    window.dispatchEvent(new Event('pagehide'))
  })
  assert.deepEqual(await sent,{profile:{},progress:{'zp-album':'["bridge"]'}})
  const photo=save()
  const chooser=signedIn.waitForEvent('filechooser')
  await signedIn.locator('[data-face]').click()
  await (await chooser).setFiles({
    name:'avatar.png',mimeType:'image/png',buffer:await signedIn.screenshot(),
  })
  assert.match((await photo).profile.avatar,/^data:image\/jpeg;base64,/)
  await signedIn.goto('http://localhost/zp/?account=ready')
  assert.equal(await field.inputValue(),'Дніпро')
  await signedIn.locator('[data-face] img').waitFor({timeout:3000})
  assert.equal(await signedIn.locator('[data-level]').textContent(),'1 · 10 XP')
  await signedIn.locator('[data-achievements] summary').click()
  const scout=signedIn.locator('[data-award="scout"]')
  assert.equal(await signedIn.locator('[data-award="guide"]').isDisabled(),true)
  const equip=save()
  await scout.click()
  assert.equal((await equip).profile.title,'scout')
  await signedIn.goto('http://localhost/zp/?account=ready')
  await signedIn.locator('[data-title]').waitFor({timeout:5000})
  assert.equal(await signedIn.locator('[data-title]').textContent(),'Слідопит')
  await signedIn.locator('[data-achievements] summary').click()
  const remove=save()
  await scout.click()
  assert.equal((await remove).profile.title,'')
  assert.equal(await signedIn.locator('[data-title]').isHidden(),true)
  await signedIn.close()

  const other=await open({member,profile:{...profile,title:'scout'},progress:{
    'zp-stats':'[["phone",3700,5110,[["Nexia",70]],123]]',
    'zp-finds':'{"dam":{"at":2},"tower":{"at":8}}','zp-album':'["dam"]',
  }},member)
  await other.goto('http://localhost/zp/?account=ready')
  await other.locator('[data-title]').waitFor({timeout:5000})
  assert.equal(await other.locator('[data-level]').textContent(),'1 · 20 XP')
  assert.equal(await other.locator('[data-places]').textContent(),'2')
  assert.equal(await other.locator('[data-favourite]').textContent(),'Nexia')
  assert.match(await other.locator('[data-distance]').textContent(),/5,1/)
  assert.match(await other.locator('[data-playtime]').textContent(),/1.*1/)
  assert.equal(await other.locator('[data-reward] progress').getAttribute('value'),'3700')
  assert.equal(await other.locator('[data-reward] progress').getAttribute('max'),'7200')
  assert.equal(await other.locator('[data-award="time-plate"]').isEnabled(),true)
  assert.equal(await other.locator('[data-award="time-gold"]').isEnabled(),false)
  await other.close()

  const connected=await open({member,profile:{nickname:'',car:'Таврія'}},null,true)
  await connected.waitForFunction(()=>window.restoredAccount?.nickname==='Січ',undefined,{timeout:5000})
  assert.equal(await connected.locator('#cardNick').inputValue(),'Січ')
  await connected.close()

  for(const [nickname,avatar] of [['',''],['Козак',''],['','stork'],['Козак','star']]){
    const google=await open({member,profile:{nickname,avatar,car:'Таврія'}},null,'google')
    await google.waitForFunction(()=>location.search===''&&window.restoredAccount?.member,undefined,{timeout:5000})
    await google.locator('#cardNick').waitFor({timeout:5000})
    assert.equal(await google.locator('#cardNick').inputValue(),nickname||'Лада')
    // A symbol chosen before the picker was removed still beats the Google photo.
    if(avatar)assert.equal(await google.locator('[data-face] svg').count(),1)
    else assert.match(await google.getAttribute('[data-face] img','src',{timeout:3000}),/^data:image\/jpeg;/)
    await google.close()
  }
  const expired=await open({member:null},member)
  await expired.waitForFunction(()=>window.restoredAccount?.member===null,undefined,{timeout:5000})
  assert.equal(await expired.locator('#playerAccount[open]').count(),0)
  // The next tab must not open under the account that signed out.
  await expired.evaluate(()=>sessionStorage.removeItem('zp-wix-player'))
  await expired.reload()
  assert.equal(await expired.evaluate(()=>window.restoredAccount.member),null)
  await expired.close()

  // A login that ended by itself keeps the save, and the window offers to sign in again or leave.
  const ended=await open({member:null})
  await ended.evaluate(member=>{
    localStorage.setItem('zp-wix-last-player',member)
    localStorage.setItem('zp-member:'+member+':zp-nick','Мрія')
  },member)
  const asked=ended.waitForResponse('**/api/zp/account/session')
  await ended.reload()
  await asked
  await ended.waitForTimeout(500)
  assert.deepEqual(await ended.evaluate(()=>[window.restoredAccount.member,window.restoredAccount.nickname]),[member,'Мрія'])
  await ended.evaluate(()=>window.openAccount())
  await ended.locator('[data-social-login=google]').waitFor({timeout:5000})
  assert.equal(await ended.locator('[data-leave]').isVisible(),true)
  assert.match(await ended.locator('[data-note]').textContent(),/Сеанс завершився/)
  assert.equal(await ended.evaluate(()=>window.restoredAccount.member),member)
  await ended.close()

  for(const session of [{member:null},null]){
    const guest=await open(session)
    assert.equal(await guest.evaluate(()=>window.restoredAccount?.member),null)
    assert.equal(await guest.locator('#playerAccount[open]').count(),0)
    await guest.close()
  }
  // A guest's choice in the tuning menu waits for the garage after the game is closed.
  const shop=await browser.newPage()
  await shop.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<body><script>'+tuningScript+'</script>'}))
  await shop.addInitScript(()=>localStorage.setItem('zp-stats','[["phone",4000,5110,[],123]]'))
  const rim=shop.locator('[data-finish=rim-white]')
  await shop.goto('http://localhost/zp/')
  assert.equal(await rim.getAttribute('aria-pressed'),'false')
  await rim.click()
  await shop.reload()
  assert.equal(await rim.getAttribute('aria-pressed'),'true')
  await shop.evaluate(()=>window.tuning.refresh(3))
  assert.equal(await rim.getAttribute('aria-pressed'),'false','another car took the same choice')
  await shop.close()
  console.log('Wix account restored across a new tab and refresh, and guest startup remains available.')
})
