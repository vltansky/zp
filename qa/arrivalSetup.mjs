import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {carNames} from './src/carChoice.ts'
  import {Controls} from './src/control.ts'
  import {World} from './src/geography.ts'
  import {Player} from './src/motion.ts'
  import city from './data/city.json'
  const player=new Player(new World(city))
  const models=['VAZ-2107','ВАЗ-2109','Таврія','Nexia','ЗАЗ-968М','ЗАЗ-965']
  window.doneCount=0
  window.uiTest=new Controls(player,{set(){},hour:12,weather:'Clear'},p=>player.place(p),()=>{},city.places[0],carNames(models),new PerspectiveCamera(),{cars:[]})
  uiTest.openArrivalSetup(()=>{window.doneCount++})
`

await withBrowser(async browser=>{
  // 1. Hosted account enabled, guest state: car picker, nick commit, login button -> #playerAccount.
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
    assert.equal(await page.locator('#arrivalSetup .garage img').count(),9)
    // Every viewport keeps the primary action visible with no horizontal overflow.
    for(const [width,height] of [[568,320],[320,568],[390,844],[844,390],[1280,800]]){
      await page.setViewportSize({width,height})
      assert.ok(await page.locator('#arrivalSetup').evaluate(d=>{
        const go=d.querySelector('.next').getBoundingClientRect()
        return d.scrollWidth<=d.clientWidth&&go.top>=0&&go.bottom<=innerHeight&&
          d.querySelectorAll('.garage [aria-pressed=true]').length===1
      }),width+'x'+height)
    }

    // Selecting a car swaps the live player car and persists it immediately.
    await page.locator('#arrivalSetup .garage button[data-model="8"]').click()
    assert.deepEqual(await page.evaluate(()=>[
      uiTest.player.model,
      uiTest.player.borrowed?.model??null,
      document.querySelector('#model').selectedIndex,
      localStorage.getItem('zp-account-car'),
    ]),[3,6,8,'Škoda Octavia'])

    // Typing a name and clicking login commits the nickname before opening #playerAccount.
    await page.fill('#arrivalSetup input.nick','Козак 16')
    const loginBtn=page.locator('#arrivalSetup [data-login-progress]')
    assert.equal(await loginBtn.innerText(),'Увійти, щоб зберегти прогрес')
    await loginBtn.click()
    await page.locator('#playerAccount[open]').waitFor()
    assert.equal(await page.evaluate(()=>[uiTest.nick,localStorage.getItem('zp-nick')]).then(v=>v.join('|')),'Козак 16|Козак 16')
    await page.locator('#playerAccount [data-continue-guest]').click()
    await page.locator('#playerAccount[open]').waitFor({state:'detached'})
    assert.equal(await page.locator('#arrivalSetup[open]').count(),1)
    assert.equal(await page.evaluate(()=>uiTest.paused),true)

    // Clicking "Поїхали" commits any last edit, closes setup, resumes gameplay, and fires onDone.
    await page.fill('#arrivalSetup input.nick','Хортиця')
    await page.locator('#arrivalSetup .next').click()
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
    route:req=>new URL(req.url()).pathname.startsWith('/api/zp/account/')?{contentType:'application/json',body:JSON.stringify({member:memberId,profile:{nickname:'Дніпро',car:'ЗАЗ-965'}})}:undefined,
  })
  try{
    const {page,errors}=signedIn
    await page.locator('#arrivalSetup[open]').waitFor()
    assert.equal(await page.inputValue('#arrivalSetup input.nick'),'Дніпро')
    assert.equal(await page.locator('#arrivalSetup .garage button[data-model="5"]').getAttribute('aria-pressed'),'true')
    assert.match(await page.locator('#arrivalSetup .accountRow').innerText(),/Прогрес зберігається/)
    assert.equal(await page.locator('#arrivalSetup [data-login-progress]').innerText(),'Обліковий запис')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!uiTest.paused)
    assert.deepEqual(await page.evaluate(()=>[uiTest.paused,window.doneCount]),[false,1])
    assert.deepEqual(errors,[])
  }finally{await signedIn.page.close()}

  // 3. Guest build without Wix accounts: hides login button cleanly.
  const offline=await mount(browser,source,{viewport:{width:1280,height:800}})
  try{
    const {page,errors}=offline
    await page.locator('#arrivalSetup[open]').waitFor()
    assert.equal(await page.locator('#arrivalSetup [data-login-progress]').count(),0)
    assert.deepEqual(errors,[])
  }finally{await offline.page.close()}

  console.log('Arrival setup: car picker, nickname, Wix login, signed-in state and responsive layouts passed')
})
