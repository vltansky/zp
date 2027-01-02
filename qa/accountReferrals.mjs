import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {withBrowser} from './harness.mjs'
import {bundle,chatShell,mount} from './mount.mjs'
// Usage: node qa/accountReferrals.mjs [folder for pictures]
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const code='0123456789'
const source=`
  import {configurePlayerAccount,openPlayerAccount} from './src/accountEntry.ts'
  import {rememberReferral} from './src/referral.ts'
  import {vipOpen} from './src/vipCars.ts'
  window.vipOpen=vipOpen
  rememberReferral()
  configurePlayerAccount(()=>({nickname:'Форріс',car:'Таврія'}),undefined,undefined,undefined,()=>!window.paused)
  window.account=(entry='menu')=>openPlayerAccount(entry)
`
await withBrowser(async browser=>{
  // The provider returns without ref. Intercept every request, including analytics,
  // so the real client can navigate across origins without touching live accounts.
  const script=await bundle(source+`
    import {prepareHostedSignIn} from './src/accountEntry.ts'
    window.login=()=>prepareHostedSignIn('connect','google')
  `)
  for(const loss of [false,true]){
    const events=[],bodies=[]
    const {page}=await mount(browser,'',{html:chatShell,css:false,
      // The steps below are statistics, which a player has to allow first.
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true
        try{localStorage.setItem('zp-statistics-v1','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')}catch{/* about:blank */}`,
      route:request=>{
        const url=new URL(request.url())
        if(url.pathname==='/t'){
          for(const {event,data} of request.postDataJSON().events)if(event==='zp_account')events.push(data)
          return {status:204}
        }
        if(url.pathname.endsWith('/session'))return {json:request.headers()['x-zp-login']?
          {member,profile:null}:bodies.length?{member,profile:{nickname:'Test'}}:{member:null}}
        if(url.pathname.endsWith('/initialize')){
          bodies.push(request.postDataJSON())
          return {json:loss?{}:{referral:'credited'}}
        }
      }})
    const site='https://vltansky.com/zp/'
    await page.goto(site+'?ref='+code)
    await page.addScriptTag({content:script})
    await page.evaluate(lost=>{
      window.login()
      if(lost)localStorage.removeItem('zp-ref')
    },loss)
    await page.goto('https://login.example.org/')
    await page.goto(site+'?account=connected')
    await page.addScriptTag({content:script})
    for(let i=0;i<60&&!events.some(e=>e.step==='ok');i++)await page.waitForTimeout(100)
    assert.equal(bodies.length,1)
    assert.equal(bodies[0].ref,loss?undefined:code)
    const saw=(step,reason)=>events.some(e=>e.step===step&&e.reason===reason&&e.way==='google')
    assert.ok(saw('ref_start','present'),JSON.stringify(events))
    assert.ok(saw('ref_return',loss?'lost':'retained'))
    assert.equal(saw('ref_credit','credited'),!loss)
    assert.ok(saw('ok','new'))
    assert.ok(!JSON.stringify(events).includes(code))
    await page.close()
  }
  // Accelerate the real client's five-second samples. Server time and receipt
  // validation run separately in guestReferral.spec.ts.
  for(const returning of [true,false]){
    const reports=[]
    const {page,errors}=await mount(browser,source.replace('()=>!window.paused)','()=>!window.paused,()=>[window.x,0])'),{
      html:chatShell,css:false,query:'ref='+code,
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true
        Object.defineProperty(navigator,'webdriver',{value:false})
        if(${returning})localStorage.setItem('zp-played','1')
        window.x=0
        const interval=window.setInterval
        window.setInterval=(fn,ms,...rest)=>ms===5000?(window.sample=fn,0):interval(fn,ms,...rest)`,
      route:request=>{
        if(request.url().endsWith('/guest')){
          reports.push(request.postDataJSON())
          return {json:{status:'progress',seconds:reports.length===1?0:60,ticket:'test'}}
        }
        return {json:{}}
      }})
    if(returning)assert.equal(await page.evaluate(()=>localStorage.getItem('zp-invite-browser')),null)
    else{
      await page.waitForFunction(()=>localStorage.getItem('zp-guest-receipt')==='test')
      await page.evaluate(()=>{
        window.dispatchEvent(new Event('keydown'))
        for(let i=0;i<15;i++)window.sample()
        window.paused=true
        for(let i=0;i<15;i++){window.x++;window.sample()}
        window.paused=false
        for(let i=0;i<13;i++){window.x++;window.sample()}
      })
      for(let i=0;i<30&&reports.length<2;i++)await page.waitForTimeout(50)
      assert.deepEqual(reports.map(r=>r.seconds),[0,60])
      assert.equal(reports[1].ticket,'test')
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  const open=async(data,viewport,query='x',scope=member,profile={nickname:'Форріс',car:'Таврія'})=>{
    const sent=[]
    const {page,errors}=await mount(browser,source,{html:chatShell,viewport,query,deviceScaleFactor:2,
      init:`window.__ZP_WIX_ACCOUNT__=window.__ZP_WIX_HOSTED__=true;${scope?`sessionStorage.setItem('zp-wix-player','${scope}')`:''}`,
      route:request=>{
        const route=new URL(request.url()).pathname.split('/api/zp/account')[1]
        if(route==='/session'&&data===null)return {json:{}}
        if(route==='/session')return {json:{member,profile,timed:true,...(data?.remaining&&{
          remaining:data.remaining,role:'vip',badge:'vip.'+(Date.now()+180000)+'.'+'a'.repeat(86)})}}
        if(route==='/photos')return {json:{photos:[]}}
        if(route==='/referrals/week')return {json:{top:[{nickname:'<b>name</b>',score:13,title:'diamond'}],rank:12,score:2}}
        if(route==='/referrals')return data?{json:data}:{status:404,json:{error:'off'}}
        if(route==='/play'||route==='/initialize'){sent.push([route,request.postDataJSON()]);return {json:data?.remaining?{done:true,remaining:0}:{done:false}}}
      }})
    return {page,errors,sent}
  }
  const show=async page=>{
    await page.evaluate(()=>window.account())
    await page.waitForSelector('#playerAccount [data-member]:not([hidden])')
  }
  {
    const {page,errors}=await open(null,{width:390,height:780},'x','')
    await page.evaluate(()=>window.account('vip'))
    await page.waitForSelector('[data-guest]')
    for(const provider of ['google','facebook']){
      const way=await page.evaluate(id=>{
        const link=document.querySelector('[data-wix-social] a[href*="idp='+id+'"]')
        link.addEventListener('click',event=>event.preventDefault(),{once:true})
        link.click()
        return sessionStorage.getItem('zp-account-way')
      },provider)
      assert.equal(way,provider)
    }
    await page.evaluate(()=>document.querySelector('[data-wix-email]').dispatchEvent(new Event('submit',{cancelable:true})))
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-account-way')),'email')
    assert.match(await page.innerText('[data-vip-intro]'),/30 хвилин VIP.*за першого друга.*Threads/s)
    await page.click('[data-vip-intro] summary')
    assert.match(await page.innerText('[data-vip-intro] dl'),/1 друг\s.*[+]30 хв VIP.*25 друзів.*[+]3 год VIP.*250 друзів.*VIP назавжди/s)
    await page.click('[data-vip-intro] summary')
    assert.equal(await page.isVisible('[data-sync-info]'),false)
    if(out)await page.screenshot({path:join(out,'vip-guest.png')})
    await page.click('#playerAccount [data-close]')
    await page.evaluate(()=>window.account())
    await page.waitForSelector('[data-sync-info]')
    assert.equal(await page.isVisible('[data-vip-intro]'),false)
    assert.deepEqual(errors,[])
    await page.close()
  }
  const report={total:{opened:75,joined:25,active:14,played:9,seconds:98000},
    people:[{nickname:'Форріс',opened:61,joined:23,active:13,played:9,seconds:97000},{nickname:'<b>x</b>',opened:14,joined:2,active:1,played:0,seconds:1000}]}
  for(const [name,viewport,data] of [['desktop',{width:1000,height:900},{code,joined:23,played:9,report}],
    ['phone',{width:390,height:780},{code,joined:23,played:9,report}],['player',{width:390,height:780},{code,joined:23,played:9}]]){
    const {page,errors}=await open({...data,opened:61},viewport)
    await page.evaluate(()=>{
      Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data}})
      navigator.clipboard.writeText=async text=>{window.copied=text}
      window.account('vip')
    })
    await page.waitForSelector('#referralLink')
    assert.equal(await page.isVisible('[data-vip-intro]'),false)
    assert.equal(await page.locator('.vipProgress:visible').count(),1)
    if(out)await page.screenshot({path:join(out,'vip-'+name+'.png')})
    await page.click('[data-share-post]')
    await page.click('[data-copy-post]')
    const link=await page.inputValue('#referralLink')
    const shared=await page.evaluate(()=>window.shared)
    assert.equal(shared.url,link)
    assert.match(shared.text,/Запоріжжям/)
    assert.equal(await page.evaluate(()=>window.copied),shared.text+'\n'+link)
    assert.equal(await page.textContent('#playerAccountTitle'),'VIP')
    assert.equal(await page.locator('[data-member]').isVisible(),false)
    await page.click('#playerAccount [data-close]')
    await show(page)
    assert.equal(await page.textContent('#playerAccountTitle'),'Обліковий запис')
    await page.waitForSelector('[data-referrals]:not([hidden])')
    assert.match(await page.inputValue('#referralLink'),new RegExp('/\\?ref='+code+'$'))
    assert.equal(await page.textContent('[data-joined]'),'23')
    assert.equal(await page.textContent('[data-played]'),'9')
    assert.match(await page.textContent('[data-next]'),/9 \/ 10 → \+4 год VIP/)
    assert.equal(await page.textContent('[data-opened]'),'61')
    await page.click('[data-week] summary')
    await page.waitForSelector('[data-top] dt')
    assert.deepEqual(await page.locator('[data-top] dt').allTextContents(),['1. <b>name</b> · Діамантовий VIP','Ваше місце · 12'])
    await page.click('[data-week] summary')
    assert.equal(await page.locator('[data-inviters]').isVisible(),!!data.report)
    if(data.report){
      await page.click('[data-inviters] summary')
      assert.deepEqual(await page.locator('[data-inviters] h4').allTextContents(),['Усього','Форріс','<b>x</b>'])
      assert.deepEqual(await page.locator('[data-inviter-list] section:first-child dd').allTextContents(),['75','25','14','9','27.2 год'])
    }
    await page.evaluate(()=>{navigator.clipboard.writeText=async text=>{window.copied=text}})
    await page.click('[data-referral-form] button')
    await page.waitForFunction(()=>window.copied)
    assert.equal(await page.evaluate(()=>window.copied),await page.inputValue('#referralLink'))
    await page.locator(data.report?'[data-inviter-list]':'[data-referrals]').scrollIntoViewIfNeeded()
    if(out)await page.screenshot({path:join(out,'referrals-'+name+'.png')})
    assert.equal(await page.evaluate(()=>{const p=document.querySelector('#playerAccount');return p.scrollWidth>p.clientWidth}),false)
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    const {page}=await open(undefined,{width:1000,height:760})
    await show(page)
    await page.waitForTimeout(300)
    assert.equal(await page.locator('[data-referrals]').isVisible(),false,'no section while the site does not support it')
    await page.close()
  }
  {
    const {page,sent}=await open({code,joined:0,played:0},{width:1000,height:760},'ref='+code+'&account=connected','',null)
    for(let i=0;i<50&&!sent.length;i++)await page.waitForTimeout(100)
    assert.deepEqual(sent[0]?.[0],'/initialize')
    assert.equal(sent[0][1].ref,code,'a new account carries the link it came from')
    await page.close()
  }
  {
    const {page,sent}=await open({code,joined:0,played:0},{width:1000,height:760})
    await page.waitForTimeout(500)
    await page.keyboard.press('w')
    await page.waitForTimeout(5500)
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'))})
    for(let i=0;i<20&&!sent.length;i++)await page.waitForTimeout(100)
    assert.deepEqual(sent[0],['/play',{seconds:5}])
    await page.close()
  }
  {
    const {page,sent,errors}=await open({code,joined:35,played:25,remaining:3600},{width:390,height:780})
    await show(page)
    await page.waitForSelector('[data-referrals]:not([hidden])')
    assert.match(await page.textContent('[data-balance]'),/1 год 0 хв/)
    assert.match(await page.textContent('[data-next]'),/25 \/ 50 → \+10 год VIP/)
    assert.equal(await page.evaluate(()=>window.vipOpen()),true)
    await page.evaluate(()=>{window.paused=true})
    await page.keyboard.press('w')
    await page.waitForTimeout(5100)
    assert.deepEqual(sent,[])
    await page.evaluate(()=>{window.paused=false})
    await page.keyboard.press('w')
    await page.waitForTimeout(5100)
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'))})
    await page.waitForFunction(()=>!window.vipOpen())
    assert.deepEqual(sent,[['/play',{seconds:5}]])
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('The link copies, totals show, new accounts carry the code and active time is reported.')
})
