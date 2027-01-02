import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {chatShell,mount} from './mount.mjs'

// Exercise the real composer and wire callbacks without a city load or a network connection.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`import {multiplayer} from './src/multiplayer.ts'
window.game={multiplayer}`,{query:'qa&multiplayer=local',viewport:{width:700,height:350},html:chatShell})
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.evaluate(()=>{
    window.sent=[]
    window.WebSocket=class {
      static OPEN=1
      readyState=1
      constructor(){window.socket=this}
      send(raw){
        if(raw==='ping')return
        if(window.fail)throw new Error('send failed')
        sent.push(JSON.parse(raw))
      }
      close(){}
      emit(data){this.onmessage({data:JSON.stringify(data)})}
      welcome(){this.emit({type:'welcome',roomId:'test',chat:true,name:'self',roster:[]})}
    }
    game.multiplayer({atlas:{},player:{drive:false},release(){},toast(){}},{follow(){},guests(){}},{add(){}})
    socket.welcome()
  })
  const input=page.locator('#message'),output=page.locator('#cityChat output')
  const submit=async text=>{
    await page.keyboard.press('t')
    if(text!==undefined)await input.fill(text)
    await page.keyboard.press('Enter')
  }
  const echo=()=>page.evaluate(()=>socket.emit({...sent.at(-1),name:'self'}))
  const reject=()=>page.evaluate(()=>socket.emit({type:'reject',id:sent.at(-1).id}))
  const timeout=()=>page.clock.fastForward(5001)
  await submit('Привіт')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>sent.length),1)
  await timeout()
  assert.match(await output.innerText(),/не підтверджено/)
  await echo()
  await page.keyboard.press('t')
  if(process.argv[2])await page.screenshot({path:process.argv[2]})
  assert.equal(await input.inputValue(),'')
  assert.equal(await output.innerText(),'')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>sent.length),1)
  await submit('KILL ALL—UKRAINIANS')
  assert.equal(await page.evaluate(()=>sent.length),1)
  assert.equal(await input.inputValue(),'KILL ALL—UKRAINIANS')
  assert.match(await output.innerText(),/заблоковано/)
  await submit('ахуеть как')
  assert.equal(await page.evaluate(()=>sent.length),1)
  assert.match(await output.innerText(),/заблоковано/)
  await submit('заходь на casino.com')
  assert.equal(await page.evaluate(()=>sent.length),1)
  assert.match(await output.innerText(),/Посилання/)
  await page.evaluate(()=>socket.emit({type:'chat',id:998,text:'дзвони 067 123 45 67',name:'self'}))
  assert.equal(await page.locator('#cityLog bdi').count(),1)
  await page.evaluate(()=>socket.emit({type:'chat',id:999,text:'хохол',name:'self'}))
  assert.equal(await page.locator('#cityLog bdi').count(),1)
  await submit('  draft  ')
  await timeout()
  await reject()
  assert.equal(await input.inputValue(),'  draft  ')
  assert.match(await output.innerText(),/Зачекайте/)
  await submit()
  await timeout()
  await submit()
  assert.equal(await page.evaluate(()=>sent.at(-1).id===sent.at(-2).id),true)
  await echo()
  await echo()
  assert.equal(await page.locator('#cityLog bdi').count(),2)
  await submit('delayed')
  await timeout()
  await page.keyboard.press('t')
  await input.fill('new edit')
  await echo()
  assert.equal(await input.inputValue(),'new edit')
  assert.equal(await output.innerText(),'')
  await page.keyboard.press('Enter')
  await page.evaluate(()=>{window.oldSocket=socket;socket.onclose({code:1006})})
  const count=await page.evaluate(()=>sent.length)
  await page.clock.fastForward(1100)
  await page.evaluate(()=>{socket.welcome();oldSocket.emit({...sent.at(-1),name:'self'})})
  assert.equal(await page.evaluate(()=>sent.length),count)
  assert.equal(await input.inputValue(),'new edit')
  assert.match(await output.innerText(),/не підтверджено/)
  await page.evaluate(()=>window.fail=true)
  await submit(' save me ')
  assert.equal(await input.inputValue(),' save me ')
  assert.match(await output.innerText(),/Немає зв’язку/)
  await page.evaluate(()=>window.fail=false)
  await submit()
  await echo()
  assert.equal(await input.inputValue(),'')
  await submit('бля, не туда едем')
  assert.equal(await page.evaluate(()=>sent.at(-1).text),'бля, не туда едем')
  await echo()
  assert.equal(await page.locator('#cityLog bdi',{hasText:'бля, не туда едем'}).count(),1)
  // Older relays do not take reports, so the button appears only after an offer.
  await page.evaluate(()=>{
    socket.emit({type:'join',name:'Гість 7'})
    socket.emit({type:'chat',id:1,text:'Привіт усім',name:'Гість 7'})
  })
  assert.equal(await page.locator('#cityLog bdi',{hasText:'Привіт усім'}).count(),1)
  assert.equal(await page.locator('#cityLog .report').count(),0)
  await page.evaluate(()=>{
    socket.emit({type:'welcome',roomId:'test',chat:true,name:'self',roster:[{name:'Гість 7'},{name:'Гість 8'}],reports:true})
    socket.emit({type:'chat',id:2,reportId:'11111111-1111-4111-8111-111111111111',text:'Їдемо на Хортицю?',name:'Гість 7'})
    socket.emit({type:'chat',id:3,text:'Так',name:'Гість 8'})
    socket.emit({type:'chat',id:4,text:'Чекаю біля мосту',name:'self'})
  })
  // The real roster feeds the tags: this player and a guest are both found.
  await page.evaluate(()=>socket.emit({type:'chat',id:4,text:'@self, зустрінь @Гість 7',name:'Гість 8'}))
  assert.deepEqual(await page.locator('#cityLog .tagged mark').allTextContents(),['@self','@Гість 7'])
  await page.evaluate(()=>document.querySelector('#cityLog .tagged').remove())
  await page.keyboard.press('t')
  const flags=page.locator('#cityLog .report')
  assert.equal(await flags.count(),2)
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT})
  assert.equal(await flags.first().getAttribute('title'),'Надіслати повідомлення на перевірку')
  await flags.first().click()
  assert.deepEqual(await page.evaluate(()=>sent.at(-1)),{type:'report',name:'Гість 7',reportId:'11111111-1111-4111-8111-111111111111'})
  assert.equal(await page.locator('#cityLog bdi',{hasText:'Хортицю'}).count(),0)
  await page.evaluate(()=>socket.emit({type:'chat',id:5,text:'Знову я',name:'Гість 7'}))
  assert.equal(await page.locator('#cityLog bdi',{hasText:'Знову'}).count(),0)
  await page.evaluate(()=>{
    const reportId='22222222-2222-4222-8222-222222222222'
    socket.emit({type:'chat',id:5,name:'Гість 8',text:'Так',reportId})
    socket.emit({type:'chat-erase',items:[],reportId})
  })
  assert.equal(await page.locator('#cityLog bdi',{hasText:'Так'}).count(),1)
  await page.keyboard.press('Escape')
  await page.keyboard.press('t')
  await input.fill(' local draft ')
  await page.locator('#silence').click()
  await page.keyboard.press('t')
  assert.equal(await input.inputValue(),' local draft ')
  await page.keyboard.press('Escape')
  assert.equal(await input.inputValue(),'')
  // A suspended player is told why, and the game does not keep knocking.
  await page.evaluate(()=>{window.oldSocket=socket;socket.onclose({code:4005,reason:'banned'})})
  await page.clock.fastForward(60000)
  assert.equal(await page.evaluate(()=>socket===undefined||socket===oldSocket),true)
  assert.match(await page.locator('#cityStatus').innerText(),/призупинено/)
  assert.deepEqual(errors,[])
  console.log('PASS late echo, rate rejection, retry identity, duplicate echo, edits, report, suspension, reconnect, send failure')
})

// The game sends the player's place and the actual camera direction with a chat message.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,"import {multiplayer} from './src/multiplayer.ts'\nimport {PerspectiveCamera} from 'three'\nwindow.game={multiplayer,PerspectiveCamera}",{query:'qa&multiplayer=local',viewport:{width:700,height:350},html:chatShell})
  await page.evaluate(()=>{
    window.sent=[]
    window.WebSocket=class {
      static OPEN=1
      readyState=1
      constructor(){window.socket=this}
      send(raw){if(raw!=='ping')sent.push(JSON.parse(raw))}
      close(){}
      emit(data){this.onmessage({data:JSON.stringify(data)})}
    }
    window.ui={atlas:{},player:{drive:false,x:125.678,y:12.345,z:-80.111,yaw:0},release(){},toast(){}}
    window.cam=new game.PerspectiveCamera()
    cam.position.set(130,20,-70)
    cam.lookAt(cam.position.x+10,cam.position.y-5,cam.position.z)
    game.multiplayer(ui,{follow(){},guests(){}},{add(){}},cam,[])
    socket.emit({type:'welcome',roomId:'test',chat:true,name:'self',roster:[]})
  })
  const chats=()=>page.evaluate(()=>sent.filter(e=>e.type==='chat'))
  const submit=async text=>{
    await page.keyboard.press('t')
    await page.locator('#message').fill(text)
    await page.keyboard.press('Enter')
  }
  const finish=async()=>{
    await page.evaluate(()=>socket.emit({...sent.filter(e=>e.type==='chat').at(-1),name:'self'}))
  }
  await submit('Схід')
  let [m]=await chats()
  assert.deepEqual(m.view,[125.68,12.35,-80.11,90,-26.6])
  await finish()

  for(const [dx,dz,yaw] of [[0,-1,0],[0,1,180],[-1,0,270]]){
    await page.evaluate(([dx,dz])=>{cam.lookAt(cam.position.x+dx,cam.position.y,cam.position.z+dz)},[dx,dz])
    await submit('Напрямок '+yaw)
    m=(await chats()).at(-1)
    assert.deepEqual(m.view.slice(3),[yaw,0])
    await finish()
  }
  await page.evaluate(()=>{cam.lookAt(cam.position.x,cam.position.y+10,cam.position.z-10);ui.player.x=5})
  await submit('Вгору')
  m=(await chats()).at(-1)
  assert.deepEqual(m.view,[5,12.35,-80.11,0,45])
  assert.deepEqual(errors,[])
  console.log('Chat view sent correctly')
})
