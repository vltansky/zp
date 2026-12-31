import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {withBrowser} from './harness.mjs'
import {bundle,chatShell} from './mount.mjs'
import {readGameCss} from './readCss.mjs'
// Usage: node qa/accountDeletion.mjs [folder for pictures]
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const prefix='zp-member:'+member+':'
const script=await bundle(`
  import {configurePlayerAccount,openPlayerAccount} from './src/accountEntry.ts'
  import {playerStore} from './src/playerSave.ts'
  configurePlayerAccount(()=>({nickname:'Форріс',car:'Таврія'}),message=>{document.body.dataset.toast=message})
  window.account=()=>openPlayerAccount('menu')
  window.edit=()=>playerStore.setItem('zp-nick','Нова назва')
  // The game saves its statistics while the page closes.
  addEventListener('pagehide',()=>playerStore.setItem('zp-late','1'))
`)
const css=await readGameCss('src/game.css')

await withBrowser(async browser=>{
  async function open({query='',signedIn=true,scope=signedIn,deletable=true,deleting=false,answer,viewport={width:1000,height:900}}={}){
    const site={signedIn,deleting,sent:[],logout:'',photos:[{id:'one',date:1000},{id:'two',date:2000}]}
    const page=await browser.newPage({viewport,deviceScaleFactor:2})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(([member,prefix,scope])=>{
      window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true
      // The blank page between a form post and its redirect has no storage.
      if(origin==='null'||localStorage.getItem('qa-seeded'))return
      localStorage.setItem('qa-seeded','1')
      localStorage.setItem('zp-nick','Гість')
      if(scope){
        sessionStorage.setItem('zp-wix-player',member)
        localStorage.setItem(prefix+'zp-nick','Форріс')
      }
    },[member,prefix,scope])
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url()),method=request.method()
      const path=url.pathname.split('/api/zp/account')[1]
      if(url.pathname==='/api/auth/logout'){
        site.logout=url.searchParams.get('returnToUrl')
        return route.fulfill({status:303,headers:{location:site.logout}})
      }
      if(!path)return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="uk"><style>'+css+'</style>'+chatShell+'<script>'+script+'</script>'})
      if(method!=='GET')site.sent.push([method,path,request.headers()['content-type']==='application/json'?request.postDataJSON():null])
      if(path==='/session')return route.fulfill({json:!site.signedIn?{member:null}:site.deleting?{member,deleting:true}
        :{member,profile:{nickname:'Форріс',car:'Таврія'},...deletable&&{deletable}}})
      if(path==='/photos')return route.fulfill({json:{photos:site.photos,...deletable&&{deletable}}})
      if(path==='/referrals')return route.fulfill({json:{code:'0123456789',joined:0,played:0}})
      if(path==='/delete')return answer(site,route)
      return route.fulfill({json:{}})
    })
    await page.goto('http://localhost/zp/'+query)
    return {page,site,errors}
  }
  const done=(site,route)=>{site.signedIn=false;return route.fulfill({json:{deleted:true}})}
  const ask='#playerAccount [data-deletion]:not([hidden])'
  const confirm=async page=>{
    assert.equal(await page.isDisabled('[data-danger]'),true)
    await page.check('[data-deletion] input')
    await page.click('[data-danger]')
  }
  const left=page=>page.evaluate(prefix=>({
    member:Object.keys(localStorage).filter(key=>key.startsWith(prefix)||key==='zp-wix-last-player'),
    guest:localStorage.getItem('zp-nick'),scope:sessionStorage.getItem('zp-wix-player')}),prefix)
  async function finished({page,site,errors}){
    await page.waitForFunction(()=>document.body?.dataset.toast==='Обліковий запис видалено.')
    assert.equal(site.logout,'/zp/?account=deleted')
    assert.deepEqual(await left(page),{member:[],guest:'Гість',scope:null})
    assert.equal(new URL(page.url()).search,'')
    assert.deepEqual(errors,[])
    await page.close()
  }

  for(const [name,viewport] of [['desktop',{width:1000,height:900}],['phone',{width:390,height:780}]]){
    const game=await open({viewport,answer:done}),{page,site}=game
    await page.evaluate(()=>window.account())
    await page.click('[data-delete-account]')
    await page.waitForSelector(ask)
    assert.equal(await page.locator('[data-member]').isVisible(),false)
    if(out)await page.screenshot({path:join(out,'deletion-'+name+'.png')})
    assert.equal(await page.evaluate(()=>{const p=document.querySelector('#playerAccount');return p.scrollWidth>p.clientWidth}),false)
    await page.click('[data-keep]')
    assert.equal(await page.locator('[data-member]').isVisible(),true)
    await page.locator('[data-delete-account]').scrollIntoViewIfNeeded()
    if(out)await page.screenshot({path:join(out,'account-'+name+'.png')})
    await page.click('[data-delete-account]')
    await page.evaluate(()=>window.edit())
    await confirm(page)
    await finished(game)
    const paths=site.sent.map(([,path])=>path)
    assert.equal(paths.at(-1),'/delete','no save follows the deletion')
    assert.deepEqual(site.sent.at(-1),['POST','/delete',{confirm:true}])
  }
  {
    // The site stopped half way. A new page continues instead of showing an empty account.
    const game=await open({answer:(site,route)=>{
      if(site.deleting)return done(site,route)
      site.deleting=true
      return route.fulfill({status:502,json:{error:'failed'}})
    }}),{page}=game
    await page.evaluate(()=>window.account())
    await page.click('[data-delete-account]')
    await confirm(page)
    await page.waitForSelector('#playerAccount [data-note][data-error]')
    assert.equal(await page.locator('[data-keep]').isVisible(),false)
    await page.reload()
    await page.waitForSelector(ask)
    assert.equal(await page.locator('[data-keep]').isVisible(),false)
    assert.match(await page.textContent('[data-note]'),/не завершилося/)
    await confirm(page)
    await finished(game)
  }
  {
    // The account is gone but the reply never arrived.
    const game=await open({answer:(site,route)=>{site.signedIn=false;return route.abort()}})
    await game.page.evaluate(()=>window.account())
    await game.page.click('[data-delete-account]')
    await confirm(game.page)
    await finished(game)
  }
  {
    // The public page sends a guest here. The wish survives signing in.
    const {page,site}=await open({query:'?account=delete',signedIn:false,answer:done})
    await page.waitForSelector('[data-guest]:not([hidden])')
    assert.equal(await page.textContent('[data-note]'),'Увійдіть, щоб видалити обліковий запис.')
    await page.evaluate(()=>document.querySelector('[data-social-login=google]').addEventListener('click',event=>event.preventDefault()))
    await page.click('[data-social-login=google]')
    site.signedIn=true
    await page.goto('http://localhost/zp/?account=connected')
    await page.waitForSelector(ask)
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-account-entry')),null,'the next visit opens the usual window')
    await page.close()
  }
  {
    // A new tab where Wix still knows the player.
    const {page}=await open({query:'?account=delete',scope:false,answer:done})
    await page.waitForSelector(ask)
    await page.close()
  }
  {
    const {page,site}=await open({answer:done})
    page.on('dialog',dialog=>dialog.accept())
    await page.evaluate(()=>window.account())
    await page.waitForSelector('[data-cloud]:not([hidden])')
    await page.click('[data-downloads] div:first-child button:last-child')
    await page.waitForFunction(()=>document.querySelector('[data-downloads]').childElementCount===1)
    assert.deepEqual(site.sent.at(-1),['DELETE','/photos/one',null])
    await page.close()
  }
  {
    const {page}=await open({query:'?account=delete',deletable:false})
    await page.waitForSelector('#playerAccount [data-member]:not([hidden])')
    await page.waitForSelector('[data-cloud]:not([hidden])')
    assert.equal(await page.locator('[data-delete-account]').isVisible(),false)
    assert.equal(await page.locator(ask).count(),0)
    assert.equal(await page.locator('[data-downloads] div:first-child button').count(),1)
    assert.equal(await page.textContent('[data-note]'),'Цей обліковий запис не можна видалити тут.')
    await page.close()
  }
  console.log('Deletion asks first, clears this browser, resumes after a failure and stays hidden without site support.')
})
