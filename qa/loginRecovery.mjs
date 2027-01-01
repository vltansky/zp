import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const source=`
  import {open} from './src/playerAccount.ts'
  window.show=()=>open('menu',()=>({nickname:'Січ',car:'Таврія'}),undefined,true)
  window.show()
`
await withBrowser(async browser=>{
  for(const [name,viewport] of [['phone',{width:390,height:780}],['desktop',{width:1280,height:800}]]){
    let down=true, attempts=0,init=0,mode='session'
    const {page,errors}=await mount(browser,source,{viewport,hasTouch:name==='phone',
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true;sessionStorage.setItem('zp-wix-player','${member}');localStorage.setItem('zp-member:${member}:zp-nick','Січ')`,
      route:request=>{
        const path=new URL(request.url()).pathname
        if(path.endsWith('/identity'))return {json:{member}}
        if(path.endsWith('/initialize')){
          init++
          assert.equal(request.headers()['x-zp-member'],member)
          return init===1?{status:503,json:{}}:{json:{}}
        }
        if(path.endsWith('/session')){
          attempts++
          if(mode==='expired')return {status:401,json:{}}
          if(mode==='init'&&init<2)return {json:{member}}
          return down?{status:502,json:{error:'unavailable'}}:{json:{member,profile:{nickname:'Січ',car:'Таврія'}}}
        }
        if(path.endsWith('/photos'))return mode==='init'?{status:502,json:{}}:{json:{photos:[]}}
        if(path.endsWith('/referrals'))return {json:{code:'test',joined:0,played:0}}
      }})
    await page.locator('[data-note][data-error]').waitFor({timeout:12000})
    if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+name+'.png'})
    assert.equal(attempts,3)
    assert.match(await page.locator('[data-note]').textContent(),/Ви увійшли/)
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),'zp-member:'+member+':zp-nick'),'Січ')
    down=false
    const retry=page.locator('[data-account-retry]')
    if(name==='phone')await retry.tap()
    else await retry.press('Enter')
    await page.locator('[data-member]').waitFor({timeout:5000})
    assert.equal(attempts,4)
    await page.locator('[data-close]').first().click()
    mode='expired'
    await page.evaluate(()=>window.show())
    assert.equal(attempts,5,'expired credentials must not loop')
    assert.match(await page.locator('[data-note]').textContent(),/Сеанс завершився/)
    await page.locator('[data-keep-playing]').click()
    assert.equal(await page.locator('#playerAccount').isVisible(),false)
    mode='init'
    await page.evaluate(()=>window.show())
    assert.equal(init,2,'a temporary initialization failure resolves without another login')
    assert.equal(await page.locator('[data-member]').isVisible(),true)
    assert.match(await page.locator('[data-note]').textContent(),/фото/)
    assert.deepEqual(errors,[])
    await page.close()
  }
})
