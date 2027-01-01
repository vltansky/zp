import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {World} from './src/geography.ts'
  import {Player} from './src/motion.ts'
  import {own} from './src/roleBadge.ts'
  import city from './data/city.json'
  const player=new Player(new World(city))
  const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965','Daewoo Lanos']
  window.doneCount=0
  window.pass=badge=>{own.badge=badge;window.dispatchEvent(new Event('zp-badge'))}
  window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],carNames(models),new PerspectiveCamera(),{cars:[]})
  uiTest.openArrivalSetup(()=>{window.doneCount++})
`

await withBrowser(async browser=>{
  // Changing the starting point must not finish the car sheet or replace its draft.
  const start=await mount(browser,source,{viewport:{width:390,height:844},hasTouch:true})
  try{
    const {page,errors}=start
    page.setDefaultTimeout(6000)
    const choose=async key=>{
      await page.locator('[data-spawn-toggle]').tap()
      await page.locator('[data-spawn="'+key+'"]').tap()
    }
    const go=()=>page.locator('#arrivalSetup .next').tap()
    const again=async()=>{
      await page.waitForFunction(()=>!uiTest.paused)
      await page.evaluate(()=>uiTest.openArrivalSetup())
    }
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('zp-spawn-choice')))
    await go()
    assert.equal(await saved(),null)
    await again()
    await page.locator('#arrivalSetup .nick').fill('Лада')
    await choose('map')
    await page.locator('#list button').nth(1).tap()
    await page.locator('#homeMap').tap()
    assert.equal(await page.locator('#arrivalSetup .nick').inputValue(),'Лада')
    assert.equal(await page.locator('[data-spawn-home]').isChecked(),false)
    await go()
    assert.equal((await saved()).kind,'point')
    assert.equal(await page.evaluate(()=>localStorage.getItem('zp-home')),null)
    await again()
    await choose('island')
    await go()
    assert.deepEqual(await saved(),{kind:'place',id:'island'})
    assert.ok(await page.evaluate(()=>{
      const {x,z,world}=uiTest.player
      const p=world.city.places.find(p=>p.id==='island').p
      return Math.hypot(x-p[0],z-p[1])<=120
    }))
    await again()
    await choose('random')
    await go()
    assert.deepEqual(await saved(),{kind:'random'})
    await again()
    await choose('search')
    await page.locator('#searchInput').fill('Соборний 152')
    await page.locator('#searchList li:has(b)').first().tap()
    await page.locator('[data-spawn-home]').check()
    await go()
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('zp-home')).p))
    assert.equal(await saved(),null)
    assert.deepEqual(errors,[])
  }finally{await start.page.close()}

  // 1. Hosted account enabled, guest state: car picker, drive spec, arrows, 1-click social login, Enter-to-go.
  const guest=await mount(browser,source,{
    hasTouch:true,
    viewport:{width:390,height:844},
    init:()=>{
      window.__ZP_WIX_ACCOUNT__=true
      window.__ZP_WIX_HOSTED__=true
    },
    route:req=>new URL(req.url()).pathname.startsWith('/api/zp/account/')?{contentType:'application/json',body:JSON.stringify({member:null})}:undefined,
  })
  try{
    const {page,errors}=guest
    await page.locator('#arrivalSetup[open]').waitFor()
    assert.equal(await page.evaluate(()=>uiTest.paused),true)
    assert.equal(await page.locator('#arrivalSetup .garage img').count(),13)
    assert.match(await page.locator('#arrivalSetup [data-car-spec]').innerText(),/Передній привід/)

    // Portrait phones keep a clear top window for the 3D showroom car; every viewport keeps .next visible.
    for(const [width,height] of [[568,320],[320,568],[390,844],[844,390],[1280,800]]){
      await page.setViewportSize({width,height})
      assert.ok(await page.locator('#arrivalSetup').evaluate((d,[w,h])=>{
        const go=d.querySelector('.next').getBoundingClientRect()
        const sheet=d.querySelector('.sheet').getBoundingClientRect()
        const clearTop=w<=860&&h>w?sheet.top>=h*.28:true
        return d.scrollWidth<=d.clientWidth&&go.top>=0&&go.bottom<=innerHeight&&clearTop&&
          d.querySelectorAll('.garage [aria-pressed=true]').length===1
      },[width,height]),width+'x'+height)
    }

    // Arrow navigation across the grid updates live car + drive-type badge.
    await page.locator('#arrivalSetup .garage button[data-model="0"]').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(()=>uiTest.player.model),1)
    assert.match(await page.locator('#arrivalSetup [data-car-spec]').innerText(),/Передній привід/)
    await page.keyboard.press('Home')
    assert.equal(await page.evaluate(()=>uiTest.player.model),0)
    assert.match(await page.locator('#arrivalSetup [data-car-spec]').innerText(),/Задній привід/)

    // Selecting an extra street car swaps live and persists it immediately.
    for(const [index,body,name] of [[10,10,'Chevrolet Aveo'],[9,6,'Škoda Octavia']]){
      await page.locator('#arrivalSetup .garage button[data-model="'+index+'"]').click()
      assert.deepEqual(await page.evaluate(()=>[
        uiTest.player.model,
        uiTest.player.borrowed?.model??null,
        document.querySelector('#model').selectedIndex,
        localStorage.getItem('zp-account-car'),
      ]),[3,body,index,name])
    }

    // VIP cars are on show for everyone and open only once the pass arrives.
    const bmw=page.locator('#arrivalSetup .garage button[data-model="11"]')
    const car=()=>page.evaluate(()=>[uiTest.player.model,uiTest.player.borrowed?.model??null,localStorage.getItem('zp-account-car')])
    await bmw.click({force:true})
    assert.equal(await bmw.getAttribute('aria-disabled'),'true')
    assert.deepEqual(await car(),[3,6,'Škoda Octavia'])
    assert.match(await page.locator('#arrivalSetup [data-car-spec]').innerText(),/BMW M5 · .*VIP/)
    await page.evaluate(()=>pass('vip.'+(Date.now()+36e5)+'.'+'a'.repeat(86)))
    assert.equal(await bmw.getAttribute('aria-disabled'),'false')
    await bmw.click()
    assert.deepEqual((await car()).slice(1),[14,'BMW M5'])
    await page.evaluate(()=>pass(''))
    await page.locator('#arrivalSetup .garage button[data-model="9"]').click()

    // Hosted accounts expose 1-click Google/Facebook links plus fallback to #playerAccount.
    await page.fill('#arrivalSetup input.nick','Козак 16')
    const google=page.locator('#arrivalSetup [data-social-login="google"]')
    const facebook=page.locator('#arrivalSetup [data-social-login="facebook"]')
    assert.match(await google.getAttribute('href'),/idp=google/)
    assert.match(await facebook.getAttribute('href'),/idp=facebook/)
    await page.evaluate(()=>{
      document.querySelector('#arrivalSetup [data-social-login="google"]').addEventListener('click',e=>e.preventDefault())
    })
    await google.click()
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-google-login')),'1')
    assert.deepEqual(await page.evaluate(()=>[
      sessionStorage.getItem('zp-account-entry'),
      JSON.parse(sessionStorage.getItem('zp-account-pending-profile')),
    ]),['connect',{nickname:'Козак 16',car:'Škoda Octavia'}])

    const otherBtn=page.locator('#arrivalSetup [data-login-progress]')
    assert.equal(await otherBtn.innerText(),'Інші способи входу')
    await otherBtn.click()
    await page.locator('#playerAccount[open]').waitFor()
    await page.locator('#playerAccount [data-continue-guest]').click()
    await page.locator('#playerAccount[open]').waitFor({state:'detached'})
    assert.equal(await page.locator('#arrivalSetup[open]').count(),1)
    assert.equal(await page.evaluate(()=>uiTest.paused),true)

    // Pressing Enter inside the nickname input commits the name and starts driving directly.
    await page.fill('#arrivalSetup input.nick','Хортиця')
    await page.locator('#arrivalSetup input.nick').press('Enter')
    await page.locator('#arrivalSetup[open]').waitFor({state:'detached'})
    assert.deepEqual(await page.evaluate(()=>[uiTest.paused,uiTest.nick,document.querySelector('#nickname').value,window.doneCount]),
      [false,'Хортиця','Хортиця',1])
    assert.deepEqual(errors,[])
  }finally{await guest.page.close()}

  // 2. Signed-in member state: restores preferred car & nick and shows saved-progress status.
  const memberId='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  const signedIn=await mount(browser,source,{
    viewport:{width:1280,height:800},
    init:()=>{
      window.__ZP_WIX_ACCOUNT__=true
      window.__ZP_WIX_HOSTED__=true
      sessionStorage.setItem('zp-wix-player','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
      localStorage.setItem('zp-member:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb:zp-nick','Дніпро')
      localStorage.setItem('zp-member:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb:zp-account-car','ЗАЗ-965')
    },
    route:req=>new URL(req.url()).pathname.startsWith('/api/zp/account/')?{contentType:'application/json',body:JSON.stringify({member:memberId,profile:{nickname:'Дніпро',car:'ЗАЗ-965',home:{p:[964,1031],target:[964,1030]}}})}:undefined,
  })
  try{
    const {page,errors}=signedIn
    await page.locator('#arrivalSetup[open]').waitFor()
    assert.equal(await page.inputValue('#arrivalSetup input.nick'),'Дніпро')
    assert.equal(await page.locator('#arrivalSetup .garage button[data-model="5"]').getAttribute('aria-pressed'),'true')
    assert.match(await page.locator('#arrivalSetup .accountRow').innerText(),/Прогрес зберігається/)
    assert.equal(await page.locator('#arrivalSetup [data-login-progress]').innerText(),'Обліковий запис')
    const profile=page.locator('#playerAccount')
    const choose=async id=>{
      await profile.locator('[data-spawn-toggle]').click()
      await profile.locator('[data-spawn="'+id+'"]').click()
    }
    const state=()=>page.evaluate(member=>{
      const get=key=>JSON.parse(localStorage.getItem('zp-member:'+member+':'+key))
      const {x,z}=uiTest.player
      return {x,z,home:get('zp-home'),spawn:get('zp-spawn-choice')}
    },memberId)
    await page.locator('#arrivalSetup [data-login-progress]').click()
    await profile.locator('#cardNick').waitFor()
    const original=await state()
    assert.deepEqual(original.home,{p:[964,1031],target:[964,1030]})
    assert.equal(await profile.locator('[data-spawn-home]').count(),0)
    await choose('festival')
    assert.deepEqual(await state(),{...original,spawn:{kind:'place',id:'festival'}})
    await choose('home')
    assert.deepEqual(await state(),original)
    await choose('search')
    await page.locator('#searchInput').fill('Соборний 152')
    await page.locator('#searchList li:has(b)').first().click()
    const address=await state()
    assert.equal(address.spawn.kind,'point')
    assert.deepEqual(address,{...original,spawn:address.spawn})
    await choose('map')
    await page.locator('#list button').nth(2).click()
    await page.locator('#homeMap').click()
    const map=await state()
    assert.notDeepEqual(map.spawn,address.spawn)
    assert.deepEqual(map,{...original,spawn:map.spawn})
    await profile.locator('[data-close]').click()
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!uiTest.paused)
    assert.deepEqual(await page.evaluate(()=>[uiTest.paused,window.doneCount]),[false,1])
    await page.evaluate(()=>{document.querySelector('#menuBtn').click();document.querySelector('#tab-places').click()})
    await page.locator('#goHome').click()
    const arrived=await state()
    assert.ok(Math.hypot(arrived.x-964,arrived.z-1031)<=120)
    assert.deepEqual(arrived.spawn,map.spawn)
    assert.deepEqual(errors,[])
  }finally{await signedIn.page.close()}

  // 3. Returning from connect sign-in (?account=ready) with no guest progress to import skips the redundant modal.
  const returnSource=`
    import {PerspectiveCamera} from 'three'
    import {carNames} from './src/carChoice.ts'
    import {Controls} from './src/control.ts'
    import {World} from './src/geography.ts'
    import {Player} from './src/motion.ts'
    import city from './data/city.json'
    const player=new Player(new World(city))
    const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965','Daewoo Lanos']
    window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],carNames(models),new PerspectiveCamera(),{cars:[]})
  `
  const returned=await mount(browser,returnSource,{
    query:'qa&account=ready',
    viewport:{width:1280,height:800},
    init:()=>{
      window.__ZP_WIX_ACCOUNT__=true
      window.__ZP_WIX_HOSTED__=true
      sessionStorage.setItem('zp-wix-player','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
      sessionStorage.setItem('zp-account-entry','connect')
    },
    route:req=>new URL(req.url()).pathname.startsWith('/api/zp/account/')?{contentType:'application/json',body:JSON.stringify({member:memberId,profile:{nickname:'Дніпро',car:'ЗАЗ-965'}})}:undefined,
  })
  try{
    const {page,errors}=returned
    await page.waitForFunction(()=>document.querySelector('#toast')?.textContent?.includes('Ви увійшли'))
    assert.equal(await page.locator('#playerAccount[open]').count(),0)
    assert.deepEqual(errors,[])
  }finally{await returned.page.close()}

  // 4. Guest build without Wix accounts: hides login controls cleanly.
  const offline=await mount(browser,source,{viewport:{width:1280,height:800}})
  try{
    const {page,errors}=offline
    await page.locator('#arrivalSetup[open]').waitFor()
    assert.equal(await page.locator('#arrivalSetup [data-login-progress],#arrivalSetup [data-social-login]').count(),0)
    assert.deepEqual(errors,[])
  }finally{await offline.page.close()}

  console.log('Arrival setup: showroom framing, drive spec, arrows, 1-click social login, Enter-to-go, profile spawn, home return and OAuth return passed')
})
