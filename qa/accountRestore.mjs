import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'

const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const profile={nickname:'Мрія',car:'Таврія'}
const script=await bundle(`
  import {configurePlayerAccount} from './src/accountEntry.ts'
  import {saveScope,readSave,chosenCarKey} from './src/playerSave.ts'
  window.restoredAccount={member:saveScope,nickname:readSave('zp-nick'),car:readSave(chosenCarKey)}
  configurePlayerAccount(()=>({nickname:'Гість',car:'Нива'}))
`)

await withBrowser(async browser=>{
  async function open(session,scope){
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
      if(new URL(route.request().url()).pathname==='/api/zp/account/session'){
        return session ? route.fulfill({json:session}) : route.fulfill({status:503,json:{error:'Wix unavailable'}})
      }
      return route.fulfill({contentType:'text/html',body:'<div id="ui"></div><script>'+script+'</script>'})
    })
    await page.goto('http://localhost/zp/')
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
  await signedIn.reload()
  await signedIn.waitForFunction(member=>window.restoredAccount?.member===member,member,{timeout:5000})
  assert.deepEqual(await signedIn.evaluate(()=>window.restoredAccount),{member,...profile,nickname:'Локальна зміна'})
  await signedIn.close()

  const expired=await open({member:null},member)
  await expired.waitForFunction(()=>window.restoredAccount?.member===null,undefined,{timeout:5000})
  assert.equal(await expired.locator('#playerAccount[open]').count(),0)
  await expired.close()

  for(const session of [{member:null},null]){
    const guest=await open(session)
    assert.equal(await guest.evaluate(()=>window.restoredAccount?.member),null)
    assert.equal(await guest.locator('#playerAccount[open]').count(),0)
    await guest.close()
  }
  console.log('Wix account restored across a new tab and refresh, and guest startup remains available.')
})
