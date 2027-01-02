// Plays the mini-games in the built game: the campaign on desktop by keys
// and mouse, the crane and the kiosk by touch, and a gamepad through the menu.
//   node qa/games.mjs [out] [game.html] [campaign,round,port,rain,saved,cones,meet,chase,touch,pad,myru,free]
// Software WebGL draws about one frame a second, so the script advances the
// game between drawn frames through the same ui.frame and games.frame calls
// as the render loop. Every input is a DOM event or a real touch. Traffic is
// switched off: the scripted driver does not look out for other cars.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openGame,withBrowser} from './harness.mjs'
import {bundle} from './mount.mjs'

const [out,file,parts='campaign,round,port,rain,saved,cones,meet,chase,touch,pad,myru,free']=process.argv.slice(2)
if(out)await mkdir(out,{recursive:true})
const pilots=await bundle(`
  export {cranePilot,kioskPilot,parkPilot,planPark,roadPilot,yardFree} from './qa/gamePilots.ts'
  export {route} from './src/games/route.ts'`,{globalName:'pilots',name:'game-pilots'})

function install(){
  const {sim}=window,{ui,player:p,world}=sim
  const held=new Set(),debt={}
  // Synthetic pointers cannot be captured. Real touches still are.
  const capture=Element.prototype.setPointerCapture
  Element.prototype.setPointerCapture=function(id){if(id<900)capture.call(this,id)}
  const key=(code,on)=>{
    if(on===held.has(code))return
    if(on)held.add(code);else held.delete(code)
    ;(document.activeElement??document.body).dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
  }
  // Half pressure on a stick becomes half the frames on a key.
  const press=(name,plus,minus,v)=>{
    debt[name]=Math.max(-1.5,Math.min(1.5,(debt[name]??0)+v))
    const on=Math.abs(v)>.02&&Math.abs(debt[name])>=.5?Math.sign(debt[name]):0
    debt[name]-=on
    key(plus,on>0);key(minus,on<0)
  }
  const pointer=(el,type,id,x,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true}))
  const zone=()=>document.querySelector('#stick').getBoundingClientRect()
  let stick=false
  const thumb=(x,y)=>{
    const el=document.querySelector('#stick'),b=zone(),cx=b.left+90,cy=b.bottom-90,on=Math.hypot(x,y)>.03
    const r=document.querySelector('#base').offsetWidth/2,d=Math.hypot(x,y),k=on?r*(.16+.84*Math.min(1,d))/d:0
    if(on&&!stick){pointer(el,'pointerdown',901,cx,cy);stick=true}
    if(on)pointer(el,'pointermove',901,cx+x*k,cy-y*k)
    else if(stick){pointer(el,'pointerup',901,cx,cy);stick=false}
  }
  const finger={}
  const hold=(id,on,n)=>{
    if(!!finger[id]===on)return
    finger[id]=on
    pointer(document.querySelector('#gameKeys [data-key='+id+']'),on?'pointerdown':'pointerup',n,0,0)
  }
  const lift=v=>{
    debt.lift=Math.max(-1.5,Math.min(1.5,(debt.lift??0)+v))
    const on=Math.abs(v)>.02&&Math.abs(debt.lift)>=.5?Math.sign(debt.lift):0
    debt.lift-=on;hold('up',on>0,902);hold('down',on<0,903)
  }
  const letGo=()=>{
    for(const c of [...held])key(c,false)
    if(stick)thumb(0,0)
    if(document.querySelector('#gameKeys')){hold('up',false,902);hold('down',false,903)}
    for(const k in debt)delete debt[k]
  }
  let now=performance.now(),mind,mine,parked,loaded=[1e9,0]
  const stream=()=>{
    if(Math.hypot(p.x-loaded[0],p.z-loaded[1])<45)return
    loaded=[p.x,p.z];sim.district.update(p.x,p.z,p.yaw,sim.sky.quality);sim.district.load(Infinity)
  }
  // Plays up to `seconds`, or until `until` holds or the game is over.
  window.play=(seconds,{idle=false,until}={})=>{
    const {games}=sim,desk=games.desk,run=desk.play
    if(!run)return {running:false}
    const g=run.play.probe(),kind=run.mission.kind,dt=1/30,when=until&&new Function('g','p','return '+until)
    if(mine!==g){
      mine=g;mind=undefined
      if(!idle){
        if(kind==='crane')mind=pilots.cranePilot(g,true)
        if(kind==='kiosk')mind=pilots.kioskPilot(g,.9)
        if(kind==='valet'){
          stream()
          const plan=pilots.planPark(pilots.yardFree(world,p),{...g.yard,start:{x:p.x,z:p.z,yaw:p.yaw}})
          if(!plan)throw Error('no way into the bay in the live city')
          mind=pilots.parkPilot(plan)
        }
      }
    }
    // Slow frames between two calls let the car roll away with nobody steering,
    // and a parking plan cannot recover from that. Resume where the last call ended.
    if(parked?.g===g&&p.drive)Object.assign(p,parked.pose)
    let t=0,leg=-1
    for(;t<seconds&&desk.running&&!ui.paused;t+=dt){
      if(kind==='delivery'||kind==='valet'||kind==='free')stream()
      if(!idle){
        if(kind==='crane'){
          const o=mind(dt)
          if(ui.touch){thumb(o.x,o.y);lift(o.lift);if(o.act)pointer(document.querySelector('#gameKeys [data-key=act]'),'pointerdown',904,0,0)}
          else{for(const [v,a,b] of [[o.x,'KeyD','KeyA'],[o.y,'KeyW','KeyS'],[o.lift,'ArrowUp','ArrowDown']]){key(a,v>0);key(b,v<0)};key('Space',!!o.act)}
        }else if(kind==='kiosk'){
          const day=g.day.foods
          mind(dt,ui.touch?{cook:f=>document.querySelectorAll('.kiosk .cook')[day.indexOf(f)].click(),serve:i=>document.querySelectorAll('.kiosk .guest')[i].click()}:
            {cook:f=>{key('Digit'+(day.indexOf(f)+1),true);key('Digit'+(day.indexOf(f)+1),false)},serve:i=>{key('Digit'+(day.length+i+1),true);key('Digit'+(day.length+i+1),false)}})
        }else{
          if(kind==='delivery'&&g.stop&&leg!==g.leg){
            leg=g.leg
            const calm=g.round.calm?4:5
            if(!mind||mind.leg!==leg){mind=pilots.roadPilot(world,pilots.route(world,[p.x,p.z],g.stop.p),calm,20);mind.leg=leg}
          }
          // A request moves the mark in the middle of a leg.
          if(kind==='free'&&mind?.to!==g.target){mind=pilots.roadPilot(world,pilots.route(world,[p.x,p.z],g.target),3.5,16);mind.to=g.target}
          const {f,s}=mind(p,dt)
          press('f','KeyW','KeyS',f);press('s','KeyD','KeyA',s)
        }
      }
      // Key events carry real time, and the game keeps an event stamped later than the
      // frame for the next one. Behind real time the car would never see a key.
      now=Math.max(now+dt*1000,performance.now())
      ui.frame(dt,now,[],[]);sim.games.frame(dt)
      if(when?.(g,p)){t+=dt;break}
    }
    if(!desk.running||ui.paused)letGo()
    parked=p.drive?{g,pose:{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed}}:undefined
    return {running:desk.running,t:+t.toFixed(1),left:g.left,x:+p.x.toFixed(1),z:+p.z.toFixed(1),speed:+p.speed.toFixed(1)}
  }
  window.rest=letGo
  window.look=async(frames=3)=>{
    letGo();sim.district.update(p.x,p.z,p.yaw,sim.sky.quality);sim.district.load(Infinity)
    const paused=ui.paused;ui.paused=true
    for(let i=0;i<frames;i++)await new Promise(requestAnimationFrame)
    return paused
  }
}

// A software frame can take longer than the harness allows for a picture.
async function shot(page,dir,name){
  await page.screenshot({path:dir+'/'+name+'.png',timeout:200000})
}
const card=page=>page.evaluate(()=>({open:document.querySelector('#gameDesk')?.open,title:document.querySelector('#gameDeskTitle')?.textContent,
  stars:document.querySelectorAll('#gameDesk .big .on').length,rows:[...document.querySelectorAll('#gameDesk .sum div')].map(d=>d.textContent)}))
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('zp-games')??'null'))
// Playwright waits for two drawn frames before a click. One real click
// proves the mouse, the rest go straight to the button.
async function press(page,name){
  const closed=await page.evaluate(name=>{
    const b=[...document.querySelectorAll('#gameDesk footer button')].find(b=>b.textContent.includes(name))
    if(!b)throw Error('no button '+name)
    b.click()
    return !document.querySelector('#gameDesk').open
  },name)
  // The close event resumes simulation after start/retry. Until it fires,
  // play() can skip every step of a scripted manoeuvre.
  if(closed)await page.waitForFunction(()=>!sim.ui.paused,undefined,{polling:100})
}
async function pick(page,id){
  await page.evaluate(id=>document.querySelector('#gameDesk li button[data-id="'+id+'"]').click(),id)
  await page.waitForFunction(()=>document.querySelector('#gameDesk footer .main')?.textContent==='Почати',undefined,{polling:100})
}
async function next(page){
  await press(page,'Далі')
  await page.waitForFunction(()=>document.querySelector('#gameDesk footer .main')?.textContent==='Почати',undefined,{polling:100})
  await press(page,'Почати')
}
const steps=['yard-1','kiosk-1','round-2','port-1','kiosk-2','yard-3','port-3','round-3']
const seed=n=>({script:([ids,mark])=>{
  // The script runs again on reload and must not undo what the run saved.
  if(sessionStorage.getItem(mark))return
  sessionStorage.setItem(mark,'1')
  localStorage.setItem('zp-games',JSON.stringify({v:1,best:Object.fromEntries(ids.map(id=>[id,{stars:1,pay:50,plays:1}]))}))
},arg:[steps.slice(0,n),'zp-games-seeded']})
async function begin(browser,n,id){
  const {page,errors}=await open(browser,{viewport:{width:720,height:450},init:seed(n)})
  await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
  await pick(page,id);await press(page,'Почати')
  return {page,errors}
}
async function snap(page,name,frames){
  if(!out)return
  // A picture takes several slow frames. Keep the game paused until it is saved,
  // or a car left rolling can end the mission meanwhile.
  const paused=await page.evaluate(n=>look(n),frames)
  await shot(page,out,name)
  await page.evaluate(paused=>{sim.ui.paused=paused},paused)
}
async function finish(page,name,stars=1){
  const s=await page.evaluate(()=>play(900))
  assert.equal(s.running,false,name+' never ended '+JSON.stringify(s))
  const c=await card(page)
  console.log(name,JSON.stringify(c))
  assert.ok(c.open&&c.stars>=stars,name+' got '+c.stars+' stars')
  await page.waitForTimeout(900)
  if(out)await shot(page,out,name+'-result')
  return c
}
async function open(browser,options){
  const {page,errors}=await openGame(browser,{noRaster:'runner',file,query:'qa&traffic=off'+(options.hasTouch?'&touch=1':''),console:true,maxLength:500,timeout:600000,setup:p=>p.setDefaultTimeout(600000),...options})
  await page.addScriptTag({content:pilots});await page.evaluate(install)
  return {page,errors}
}

await withBrowser(async browser=>{
  if(parts.includes('myru')){
    const {page,errors}=await open(browser,{viewport:{width:1100,height:720}})
    await page.evaluate(()=>sim.games.startTrial())
    await page.waitForFunction(()=>sim.games.desk?.trial&&!sim.ui.paused)
    for(const second of [false,true]){
      const result=await page.evaluate(second=>{
        const {player:p,games}=sim,lap=games.desk.play.play.probe(),messages=[]
        while(lap.gate&&!lap.invalid){
          const g=lap.gate,n=Math.ceil(g.len),speed=second?(lap.passed<3?22:16):20
          for(let i=1;i<=n;i++){
            Object.assign(p,{speed,x:i===n?g.x:g.a+g.u*g.len*i/n,z:i===n?g.z:g.b+g.v*g.len*i/n,yaw:g.yaw})
            games.frame(g.len/n/speed)
          }
          messages.push(document.querySelector('#toast').textContent)
        }
        return {invalid:lap.invalid,passed:lap.passed,messages,records:JSON.parse(localStorage.getItem('zp-sectors-v1-myru-trial'))}
      },second)
      assert.equal(result.invalid,'')
      assert.equal(result.passed,10)
      await page.locator('#gameDesk[open]').waitFor()
      if(second&&out)await shot(page,out,'myru')
      assert.match(result.messages[2],/^Ділянка 1\/3/)
      assert.match(result.messages[5],/^Ділянка 2\/3/)
      assert.deepEqual(result.records,second?[1231,1096,1516]:[1354,1096,1516])
      const table=page.locator('#gameDesk .routeResult')
      assert.equal(await table.locator('tbody tr').count(),3)
      if(second){
        assert.equal(await table.locator('.faster').count(),1)
        assert.match(await table.innerText(),/0:38,43/)
        await page.setViewportSize({width:360,height:740})
        assert.ok(await table.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
        if(out)await shot(page,out,'myru-small')
        await press(page,'З початку')
        // A bump adds two seconds and the lap goes on. Far off the track the car comes back by itself.
        const bumped=await page.evaluate(()=>{
          const {player:p,games}=sim,lap=games.desk.play.play.probe(),g=lap.gate,toast=()=>document.querySelector('#toast').textContent
          const drive=(n,off=0)=>{Object.assign(p,{speed:20,x:g.a+g.u*n-g.v*off,z:g.b+g.v*n+g.u*off,yaw:g.yaw});games.frame(.1)}
          for(let n=1;n<=40;n++)drive(n)
          const before=lap.elapsed
          p.impact={strength:6,x:g.u,z:g.v,kind:'wall'};games.frame(.02)
          const hit={cost:lap.elapsed-before,hits:lap.hits,toast:toast()}
          for(let n=1;n<=10;n++)drive(40,n*4)
          return {hit,toast:toast(),invalid:lap.invalid,side:Math.abs((p.x-g.a)*g.v-(p.z-g.b)*g.u),gate:lap.gate===g}
        })
        assert.ok(bumped.hit.cost>=2&&bumped.hit.cost<2.1);assert.equal(bumped.hit.hits,1);assert.equal(bumped.hit.toast,'Удар · +2 с')
        assert.equal(bumped.toast,'Повернули на трасу');assert.equal(bumped.invalid,'');assert.ok(bumped.side<9&&bumped.gate)
        if(out)await shot(page,out,'myru-back')
        assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('zp-sectors-v1-myru-trial'))),result.records)
        // Slower than the record only because of the bump: so close.
        await page.keyboard.press('Backspace')
        await page.waitForFunction(()=>!sim.games.desk.play.play.probe().elapsed)
        await page.evaluate(()=>{
          const {player:p,games}=sim,lap=games.desk.play.play.probe()
          while(lap.gate&&!lap.invalid){
            const g=lap.gate,n=Math.ceil(g.len)
            for(let i=1;i<=n;i++){
              Object.assign(p,{speed:21,x:i===n?g.x:g.a+g.u*g.len*i/n,z:i===n?g.z:g.b+g.v*g.len*i/n,yaw:g.yaw})
              if(lap.passed===4&&i===5)p.impact={strength:6,x:g.u,z:g.v,kind:'wall'}
              games.frame(g.len/n/21)
            }
          }
        })
        await page.locator('#gameDesk[open]').waitFor()
        assert.match(await page.locator('#gameDesk').innerText(),/Майже рекорд!/)
        assert.match(await page.locator('#gameDesk').innerText(),/Без ударів був би рекорд/)
        if(out)await shot(page,out,'myru-close')
      }
      if(!second)await press(page,'З початку')
    }
    assert.deepEqual(errors,[]);await page.close()
  }
  if(parts.includes('free')){
    const done={script:()=>{
      if(!localStorage.getItem('zp-games'))localStorage.setItem('zp-games',JSON.stringify({v:1,best:{'shift-1':{stars:2,pay:175,plays:1}}}))
    }}
    const toShift=async(page)=>{
      await page.locator('#gameDesk .freeStart').evaluate(b=>b.click())
      await page.waitForFunction(()=>document.querySelector('#gameDesk footer .main')?.textContent==='Почати зміну',undefined,{polling:100})
    }
    const until=async(page,when)=>{
      const s=await page.evaluate(w=>play(400,{until:w}),when)
      assert.ok(s.running,'the shift ended before '+when);return s
    }
    // Slow frames would outlive the toast that belongs to the picture.
    const pose=async(page,name)=>{await page.evaluate(()=>{const t=document.getElementById('toast');if(t.textContent)sim.ui.toast(t.textContent,120000)});await snap(page,name)}
    const pay=page=>saved(page).then(s=>s.best['shift-free']?.pay??0)
    {
      const {page,errors}=await open(browser,{viewport:{width:960,height:600},init:done})
      await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
      await page.locator('#gameDesk .freeStart').scrollIntoViewIfNeeded()
      if(out)await shot(page,out,'free-list')
      await toShift(page);if(out)await shot(page,out,'free-card')
      await press(page,'Почати зміну')
      await until(page,'g.leg===2&&Math.hypot(p.x-g.halt.at[0],p.z-g.halt.at[1])<60');await snap(page,'free-stop')
      await until(page,'g.held>1.2');await snap(page,'free-doors')
      await until(page,'g.spot');await pose(page,'free-request')
      await until(page,'!g.spot&&g.trip>1');await pose(page,'free-trip-2')
      await until(page,'g.trip>2')
      const made=await page.evaluate(()=>sim.games.desk.play.play.probe().takings)
      await page.keyboard.press('Backspace')
      await page.locator('#gameDesk[open]').waitFor()
      const first=await card(page)
      console.log('free',JSON.stringify(first))
      assert.equal(first.title,'Зміну завершено');assert.ok(made>40);assert.equal(await pay(page),made)
      assert.ok(first.rows.includes('Заробіток+₴'+made),JSON.stringify(first.rows))
      if(out)await shot(page,out,'free-result')
      // A short second shift earns less and pays nothing. J is the other way to end it.
      await press(page,'Нова зміна')
      await until(page,'g.leg>1')
      await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
      if(out)await shot(page,out,'free-pause')
      await press(page,'Завершити зміну')
      const second=await card(page)
      assert.ok(second.rows.includes('ЗаробітокУже отримано'),JSON.stringify(second.rows));assert.equal(await pay(page),made)
      assert.deepEqual(errors,[]);await page.close()
    }
    {
      const {page,errors}=await open(browser,{viewport:{width:390,height:844},hasTouch:true,isMobile:true,init:done})
      await page.evaluate(()=>sim.games.open());await page.locator('#gameDesk[open]').waitFor()
      await toShift(page);if(out)await shot(page,out,'free-phone-card')
      await press(page,'Почати зміну')
      await until(page,'g.leg>1');await until(page,'g.spot');await pose(page,'free-phone')
      const size=()=>page.evaluate(()=>{
        const box=e=>{const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom}},end=document.querySelector('#gameHud .endShift'),me=box(end)
        const over=[...document.querySelectorAll('#ui button,#stick,#radar')].filter(e=>e!==end&&!e.contains(end)&&e.checkVisibility({visibilityProperty:true,opacityProperty:true}))
          .filter(e=>{const b=box(e);return b.l<me.r&&b.r>me.l&&b.t<me.b&&b.b>me.t}).map(e=>e.id||e.className)
        const x=(me.l+me.r)/2,y=(me.t+me.b)/2
        return {me,over,hit:document.elementFromPoint(x,y)===end}
      })
      for(const [width,height] of [[390,844],[844,390]]){
        await page.setViewportSize({width,height})
        if(height<width)await snap(page,'free-phone-wide')
        const s=await size();console.log('end button',width,JSON.stringify(s))
        assert.ok(s.me.b-s.me.t>=44&&s.me.r<=width&&s.hit,JSON.stringify(s));assert.deepEqual(s.over,[])
      }
      await page.evaluate(()=>{sim.ui.paused=false})
      await page.locator('#gameHud .endShift').tap({noWaitAfter:true})
      await page.locator('#gameDesk[open]').waitFor()
      if(out)await shot(page,out,'free-phone-result')
      assert.ok(await pay(page)>0)
      assert.deepEqual(errors,[]);await page.close()
    }
    console.log('free shift ok')
  }
  if(parts.includes('campaign')){
    const {page,errors}=await open(browser,{viewport:{width:720,height:450}})
    assert.equal(await page.locator('#gameDesk').count(),0,'the games loaded before anyone asked')
    await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
    assert.equal(await page.locator('#gameDesk li button:not([aria-disabled])').count(),7)
    await page.locator('#gameDesk li button[data-id="port-3"]').click({force:true})
    assert.equal(await page.locator('#gameDesk ol').count(),1,'a locked step opened')
    if(out)await shot(page,out,'list')

    await pick(page,'yard-1');await press(page,'Почати')
    await page.evaluate(()=>play(40,{until:'Math.hypot(p.x-g.yard.bay.x,p.z-g.yard.bay.z)<9'}));await snap(page,'yard-1')
    // Escape pauses the game under the regular menu.
    await page.keyboard.press('Escape')
    assert.deepEqual(await page.evaluate(()=>({menu:document.querySelector('#settings').open,paused:sim.ui.paused,running:sim.games.running})),
      {menu:true,paused:true,running:true})
    if(out)await shot(page,out,'pause')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(()=>sim.ui.paused),false)
    const paid=await finish(page,'yard-1',2)
    assert.ok(paid.rows.some(r=>r.startsWith('Заробіток+₴'))&&paid.rows.some(r=>r.startsWith('У гаманці')),JSON.stringify(paid.rows))
    assert.ok((await saved(page)).best['yard-1'].stars>=2)

    await next(page)
    await page.evaluate(()=>play(30,{until:'g.queue.filter(Boolean).length>1&&g.tray.length'}));await snap(page,'kiosk-1')
    await finish(page,'kiosk-1',2)
    // The toast returns after the summary, with what is left after the shop.
    await press(page,'До списку')
    assert.deepEqual(await page.locator('#gameDesk li .done').evaluateAll(rows=>rows.map(row=>row.dataset.id)),['yard-1','kiosk-1'])
    if(out)await shot(page,out,'list-done')
    const toast=await page.evaluate(async()=>{
      // Two jobs do not pay for a rod yet. An old race does.
      localStorage.setItem('zp-racing',JSON.stringify({v:1,best:{'race-1':{stars:1,pay:300,plays:1}}}))
      const $=s=>document.querySelector('#gameDesk '+s)
      $('.shopOpen').click()
      const before=$('.jar b').textContent
      $('[data-ware=rod]').click()
      const left=$('.jar b').textContent
      $('.close').click()
      while(sim.ui.paused)await new Promise(r=>setTimeout(r,50))
      return {before,left,text:document.getElementById('toast').textContent}
    })
    assert.ok(toast.before!==toast.left&&toast.text.startsWith('+₴')&&toast.text.endsWith(toast.left),JSON.stringify(toast))
    if(out)await shot(page,out,'toast')
    assert.deepEqual(errors,[]);await page.close()
    console.log('campaign ok')
  }
  if(parts.includes('round')){
    const {page,errors}=await begin(browser,2,'round-2')
    await snap(page,'round-2-start')
    await page.evaluate(()=>play(200,{until:'Math.hypot(p.x-g.stop.p[0],p.z-g.stop.p[1])<45'}));await snap(page,'round-2-stop')
    await finish(page,'round-2')
    assert.deepEqual(errors,[]);await page.close()
    console.log('round ok')
  }
  if(parts.includes('port')){
    const {page,errors}=await begin(browser,3,'port-1')
    await page.evaluate(()=>play(30,{until:'g.held&&g.hook>4'}));await snap(page,'port-1')
    await page.evaluate(()=>play(40,{until:'Math.abs(g.phi)<.5&&g.held'}));await snap(page,'port-1-barge')
    await finish(page,'port-1',2)
    assert.deepEqual(errors,[]);await page.close()
    console.log('port ok')
  }
  if(parts.includes('rain')){
    const {page,errors}=await open(browser,{viewport:{width:720,height:450},init:seed(7)})
    const before=await page.evaluate(()=>[sim.sky.hour,sim.sky.weather])
    await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
    // A rainy round lost to the clock, tried again, then abandoned.
    await pick(page,'round-3');await press(page,'Почати')
    assert.equal(await page.evaluate(()=>sim.sky.weather),'Rain')
    await page.evaluate(()=>play(12));await snap(page,'round-3-rain',4)
    await page.evaluate(()=>play(600,{idle:true}))
    let c=await card(page)
    assert.ok(c.open&&c.stars===0&&c.title==='Не цього разу',JSON.stringify(c))
    if(out)await shot(page,out,'round-3-lost')
    assert.equal((await saved(page)).best['round-3'].stars,0)
    await press(page,'Ще раз')
    assert.ok(await page.evaluate(()=>sim.games.running&&sim.games.desk.play.play.probe().elapsed<1))
    await page.keyboard.press('j');await press(page,'Завершити')
    assert.equal(await page.evaluate(()=>sim.games.running),false)
    await page.keyboard.press('Escape')
    // Dialog close restores the city's weather asynchronously.
    await page.waitForFunction(()=>!sim.ui.paused,undefined,{polling:100})
    const after=await page.evaluate(()=>[sim.sky.hour,sim.sky.weather,sim.ui.paused,sim.ui.operator===undefined,sim.cam.fov,document.body.className])
    assert.ok(Math.abs(after[0]-before[0])<.02&&after[1]===before[1],'weather '+before+' became '+after)
    assert.ok(!after[2]&&after[3]&&!/gaming|operating/.test(after[5]),JSON.stringify(after))

    assert.deepEqual(errors,[]);await page.close()
    console.log('rain ok')
  }
  if(parts.includes('saved')){
    const {page,errors}=await begin(browser,7,'round-3')
    await page.evaluate(()=>play(600,{idle:true}))
    assert.equal((await saved(page)).best['round-3'].plays,1)
    await page.keyboard.press('Escape');await page.keyboard.press('Escape')
    // The close event resumes the city a task later. Until then J is ignored.
    await page.waitForFunction(()=>!sim.ui.paused,undefined,{polling:100})
    // A jump across the city drops the job, and nothing of it stays behind.
    await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor();await pick(page,'yard-1');await press(page,'Почати')
    const props=()=>page.evaluate(()=>sim.car.parent.children.filter(o=>/^(Parking marks|Delivery mark|River port game|Kiosk game)$/.test(o.name)).length)
    assert.equal(await props(),1)
    await page.evaluate(()=>{sim.jump(sim.city.places[0]);play(.1,{idle:true})})
    assert.equal(await page.evaluate(()=>sim.games.running),false);assert.equal(await props(),0)
    assert.equal(await page.evaluate(()=>document.querySelectorAll('#gameHud,#gameTip,#gameKeys,.kiosk').length),0)

    const money=await page.evaluate(()=>sim.games.desk.progress.money)
    await page.reload();await page.waitForFunction(()=>window.sim?.stats.frames>2,undefined,{timeout:240000})
    await page.keyboard.press('j');await page.locator('#gameDesk[open]').waitFor()
    assert.equal(await page.evaluate(()=>sim.games.desk.progress.money),money)
    // The saved campaign opens all eight steps and the first task of each side job.
    const available=await page.locator('#gameDesk li button:not([aria-disabled])').evaluateAll(rows=>rows.map(row=>row.dataset.id))
    assert.deepEqual(available.sort(),[...steps,'chase-1','shift-1','phone-1'].sort())
    const lap=page.locator('#gameDesk').getByRole('button',{name:/^Коло на час/})
    assert.ok(await lap.evaluate(e=>e.matches(':focus')),'time trial has focus after reload')
    assert.equal(await page.locator('#gameDesk .next').getAttribute('data-id'),'round-3')
    if(out)await shot(page,out,'list-saved')
    assert.deepEqual(errors,[]);await page.close()
    console.log('saved ok')
  }
  if(parts.includes('cones')){
    const {page,errors}=await begin(browser,5,'yard-3')
    await page.evaluate(()=>play(60,{until:'Math.hypot(p.x-g.yard.bay.x,p.z-g.yard.bay.z)<8'}));await snap(page,'yard-3')
    await finish(page,'yard-3',2)
    // Leave the bay across the cones: they fall, and the fall is counted.
    await press(page,'Ще раз')
    const fell=await page.evaluate(()=>{
      const g=sim.games.desk.play.play.probe(),{bay,cones}=g.yard
      const [x,z]=cones[1]
      Object.assign(sim.player,{x,z,yaw:bay.yaw})
      sim.player.y=sim.world.ground(sim.player.x,sim.player.z);play(.2,{idle:true})
      return [g.down.size,g.contacts]
    })
    assert.ok(fell[0]>0&&fell[1]>0,'cones stood through the car: '+fell)
    await page.evaluate(()=>{const {bay}=sim.games.desk.play.play.probe().yard;Object.assign(sim.player,{x:bay.x+5*Math.sin(bay.yaw),z:bay.z-5*Math.cos(bay.yaw),yaw:bay.yaw+Math.PI})})
    await snap(page,'yard-3-fallen')
    assert.deepEqual(errors,[]);await page.close()
    console.log('cones ok')
  }
  if(parts.includes('meet')){
    const {page,errors}=await open(browser,{viewport:{width:720,height:450}})
    // A car pinned across the square goes back to the start, over 40 m away.
    // The desk once took that for a jump on the map and ended the meet.
    const r=await page.evaluate(async()=>{
      const {games,player:p}=sim
      await games.open();document.querySelector('#gameDesk').close()
      while(sim.ui.paused)await new Promise(r=>setTimeout(r,50))
      await games.desk.meetStart()
      while(sim.ui.paused)await new Promise(r=>setTimeout(r,50))
      const from=[p.x,p.z],g=games.desk.play.play.probe()
      p.speed=3;games.frame(1/30)
      const x=p.x+2*(574-p.x),z=p.z+2*(1533-p.z)
      for(let i=1;i<=4;i++){p.x=from[0]+(x-from[0])*i/4;p.z=from[1]+(z-from[1])*i/4;games.frame(1/30)}
      p.contacts++;p.speed=p.side=0
      const far=Math.hypot(p.x-from[0],p.z-from[1])
      for(let i=0;i<90;i++)games.frame(1/30)
      return {far,running:games.desk.running,over:g.over,hits:g.hits,home:Math.hypot(p.x-from[0],p.z-from[1])}
    })
    assert.ok(r.far>40&&r.running&&!r.over&&r.home<1,JSON.stringify(r))
    // Out of the car in the first minute: back behind the wheel, with its
    // buttons. Later it ends the run, and the restart seats the player again.
    // A restart once left the walking buttons on, and the first tap got out.
    const w=await page.evaluate(async()=>{
      const {games,player:p}=sim,g=()=>games.desk.play.play.probe(),wheel=()=>p.drive&&document.body.classList.contains('driving')
      const out=()=>{p.speed=0;p.toggle();sim.ui.mode();games.frame(1/30)}
      const before=wheel()
      out();const first={over:g().over,wheel:wheel()}
      g().show=1;out();const later={over:g().over,wheel:wheel()}
      games.desk.restart();const again={over:g().over,wheel:wheel()}
      while(sim.ui.paused)await new Promise(r=>setTimeout(r,50))
      return {before,first,later,again}
    })
    assert.deepEqual(w,{before:true,first:{over:undefined,wheel:true},later:{over:'out',wheel:false},again:{over:undefined,wheel:true}},JSON.stringify(w))
    // The square calls people on foot and at speed; Myru only slow drivers.
    const calls=await page.evaluate(async()=>{
      const {games,player:p,ui}=sim
      document.querySelector('#gameHud .quit:not(.restart)').click()
      ;[...document.querySelectorAll('#gameDesk footer button')].at(-1).click()
      while(ui.paused)await new Promise(r=>setTimeout(r,50))
      const shown=(x,z,drive,speed)=>{Object.assign(p,{x,z,drive,speed});p.y=sim.world.ground(x,z);games.frame(.3);return !document.getElementById('myruStart').hidden}
      const r={walk:shown(565,1545,false,0),fast:shown(565,1545,true,20),far:shown(565,1620,true,20),myruFast:shown(920,213.4,true,20),myruSlow:shown(920,213.4,true,5),
        // The event card covered it on a phone while it stood outside this column.
        column:document.getElementById('myruStart').parentElement.id}
      shown(565,1545,false,0)
      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',shiftKey:true}))
      for(let i=0;i<200&&!games.running;i++)await new Promise(r=>setTimeout(r,50))
      return {...r,started:games.desk.play?.mission.id,wheel:p.drive&&document.body.classList.contains('driving'),
        marked:ui.atlas.callers().some(c=>c.note&&c.p[0]===565&&c.p[1]===1545)}
    })
    assert.deepEqual(calls,{walk:true,fast:true,far:false,myruFast:false,myruSlow:true,column:'news',started:'rainbow-meet',wheel:true,marked:true},JSON.stringify(calls))
    assert.deepEqual(errors,[])
    console.log('meet: a pinned car is back at the start and the evening goes on')
    await page.close()
  }
  if(parts.includes('chase')){
    const {page,errors}=await begin(browser,8,'chase-1')
    // Progress depends on distance to the runaway. The patrol can lag more
    // than 60 m in traffic, so tow behind the target itself. gamesChase.spec.ts
    // separately checks patrol separation and drives the actual player car.
    const tow=seconds=>page.evaluate(async seconds=>{
      const p=sim.player,dt=1/30,run=()=>sim.games.desk.play?.play.probe()
      for(let n=0;n<60&&!run()?.thief;n++){await new Promise(requestAnimationFrame);sim.games.frame(dt)}
      if(!run()?.police)throw Error('no chase cars')
      for(let i=0;i<seconds*30&&sim.games.running;i++){
        const {thief:c,chase}=run(),back=chase.stopped?9:32
        // Approach at pursuit speed to avoid jumping across the final gap.
        const dx=c.x-c.u*back-p.x,dz=c.z-c.v*back-p.z
        const step=chase.round.pace*dt
        const share=step/Math.max(step,Math.hypot(dx,dz))
        p.x+=dx*share;p.z+=dz*share
        p.yaw=Math.atan2(c.u,-c.v);p.speed=c.speed;p.y=sim.world.ground(p.x,p.z,undefined,true)
        sim.traffic.frame(p,dt);sim.games.frame(dt)
      }
      return {running:sim.games.running,closed:run()?.chase.closed,moving:sim.ui.traffic}
    },seconds)
    const half=await tow(15)
    assert.ok(half.running&&half.closed>.2&&half.moving,JSON.stringify(half))
    await snap(page,'chase-1')
    assert.equal((await tow(90)).running,false)
    const c=await card(page)
    assert.ok(c.open&&c.stars===3,JSON.stringify(c))
    const left=await page.evaluate(()=>[sim.car.parent.children.some(o=>o.name==='Chase marks'),sim.ui.traffic,sim.traffic.cars.some(c=>c.dash)])
    assert.deepEqual(left,[false,false,false])
    assert.deepEqual(errors,[]);await page.close()
    console.log('chase ok')
  }
  if(parts.includes('touch')){
    const {page,errors}=await open(browser,{viewport:{width:780,height:360},hasTouch:true,init:seed(4)})
    if(out)await shot(page,out,'touch-city')
    await page.locator('#menuBtn').tap()
    await page.locator('#gamesMenu').tap()
    await page.locator('#gameDesk[open]').waitFor()
    await page.locator('#gameDesk li button[data-id="port-1"]').tap();await page.locator('#gameDesk footer .main').tap()
    // Real fingers first: hold the arrow and drag the stick over several drawn frames.
    const cdp=await page.context().newCDPSession(page),spot=async s=>{const b=await page.locator(s).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}}
    const up=await spot('#gameKeys [data-key=up]'),base=await spot('#base'),from=await page.evaluate(()=>{const g=sim.games.desk.play.play.probe();return [g.hook,g.phi]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...up,id:1},{...base,id:2}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...up,id:1},{x:base.x+45,y:base.y,id:2}]})
    // At high refresh rates eight frames can be too short to accelerate.
    // Wait for both independent axes while the two real touches are held.
    await page.waitForFunction(([hook,phi])=>{
      const g=sim.games.desk.play.play.probe()
      return g.hook>hook+.2&&g.phi<phi-.005
    },from,{timeout:10000})
    const to=await page.evaluate(()=>{const g=sim.games.desk.play.play.probe();return [g.hook,g.phi]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.ok(to[0]>from[0]+.2&&to[1]<from[1]-.005,'touch moved nothing: '+from+' -> '+to)
    await page.evaluate(()=>play(60,{until:'g.held&&g.hook>4.5'}));await snap(page,'touch-port-1')
    await finish(page,'touch-port-1',1)
    await page.setViewportSize({width:390,height:760})
    await press(page,'До списку')
    await page.locator('#gameDesk li button[data-id="kiosk-2"]').tap();if(out)await shot(page,out,'touch-brief')
    await page.locator('#gameDesk footer .main').tap()
    await page.locator('.kiosk .cook').nth(1).tap()
    assert.equal(await page.evaluate(()=>sim.games.desk.play.play.probe().burners[0]?.food),'kvass')
    await page.evaluate(()=>play(40,{until:'g.queue.filter(Boolean).length>1&&g.tray.length'}));await snap(page,'touch-kiosk-2')
    await finish(page,'touch-kiosk-2',1)
    assert.deepEqual(errors,[]);await page.close()
    console.log('touch ok')
  }
  if(parts.includes('pad')){
    const {page,errors}=await open(browser,{viewport:{width:640,height:400},init:[seed(4),()=>{
      const pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
      window.pad=pad;navigator.getGamepads=()=>[pad]
    }]})
    await page.bringToFront()
    // One tick with the button down, one with it up, as a thumb would.
    await page.evaluate(()=>{let t=performance.now()+1e6;window.tick=(n=1)=>{for(let i=0;i<n;i++){t+=40;sim.ui.frame(.04,t,[],[]);sim.games.frame(.04)}}
      window.tap=i=>{pad.buttons[i]={pressed:true,value:1};tick();pad.buttons[i]={pressed:false,value:0};tick()}})
    const settle=()=>page.waitForTimeout(400)
    await page.evaluate(()=>tap(9));assert.ok(await page.evaluate(()=>document.querySelector('#settings').open),'Start opens the menu')
    await page.evaluate(()=>{for(let i=0;i<30&&document.activeElement?.id!=='gamesMenu';i++)tap(13);tap(0)})
    await page.locator('#gameDesk[open]').waitFor()
    await page.evaluate(()=>{for(let i=0;i<30&&document.activeElement?.dataset.id!=='port-1';i++)tap(13);tap(0)})
    await page.locator('#gameDesk footer .main',{hasText:'Почати'}).waitFor();await settle()
    await page.evaluate(()=>tap(0));assert.ok(await page.evaluate(()=>sim.games.running),'A starts the job')
    const moved=await page.evaluate(()=>{const g=sim.games.desk.play.play.probe(),a=[g.phi,g.radius,g.hook];pad.axes=[.9,-.9,0,-.9];tick(40);pad.axes=[0,0,0,0];tick();return [g.phi-a[0],g.radius-a[1],g.hook-a[2]]})
    assert.ok(moved[0]<-.05&&moved[1]>.5&&moved[2]>.5,'sticks '+moved)
    await page.evaluate(()=>{tap(9)});assert.ok(await page.evaluate(()=>document.querySelector('#settings').open&&sim.ui.paused))
    await page.evaluate(()=>{tap(1)});assert.equal(await page.evaluate(()=>sim.ui.paused),false)
    assert.deepEqual(errors,[]);await page.close()
    console.log('pad ok')
  }
},{args:['--mute-audio']})
