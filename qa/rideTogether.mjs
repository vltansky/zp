import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'
// Players in one car, boat and helicopter over the local relay.
// Usage: node qa/rideTogether.mjs [output folder] [call,car,sky,heli,boat]
const out=process.argv[2]||'dist/ride-together',parts=(process.argv[3]||'car,heli,boat').split(',')
await mkdir(out,{recursive:true})
const servers=await cityServers()
const errors=[]
try{await withBrowser(async browser=>{
  async function player(){
    const page=await browser.newPage({viewport:{width:960,height:600}})
    page.setDefaultTimeout(120000)
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
    const {script,arg}=relayInit(servers.relay.port)
    await page.addInitScript(script,arg)
    // Software drawing would hold three cities to a frame a second. Skip it
    // except for the pictures.
    await page.addInitScript(()=>{
      window.nodraw=true
      const gl=WebGL2RenderingContext.prototype
      for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){
        const native=gl[k]
        gl[k]=function(...args){if(!window.nodraw)native.apply(this,args)}
      }
    })
    await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',servers.dev.url).href)
    await page.waitForFunction(()=>window.sim?.stats.frames>2&&sim.ui.rides&&sim.vessels.craft&&document.querySelector('#cityStatus').textContent.includes('Гість'))
    page.guest=await page.evaluate(()=>document.querySelector('#cityStatus').textContent.match(/Гість \d+/)[0])
    return page
  }
  const started=Date.now(),say=(...x)=>console.log(Math.round((Date.now()-started)/1000)+'s',...x)
  // One at a time: three cities loading at once starve each other.
  const a=await player(),b=await player(),c=await player()
  say('players',a.guest,b.guest,c.guest)
  const picture=async(page,name)=>{
    await page.evaluate(async()=>{window.nodraw=false;sim.sky.hour=14;sim.sky.set();for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)})
    await page.screenshot({path:out+'/'+name+'.png'})
    await page.evaluate(()=>{window.nodraw=true})
  }
  const state=page=>page.evaluate(()=>{
    const p=sim.player,r=sim.ui.rides
    return {x:p.x,y:p.y,z:p.z,drive:p.drive,model:p.model,speed:p.speed,driver:r.driver,place:r.seat?.place,label:r.label,places:r.places,craft:p.craft.active,led:p.craft.led,toast:document.querySelector('#toast').textContent}
  })
  const beside=(page,at,side=2.1)=>page.evaluate(([at,side])=>{
    const p=sim.player
    if(p.drive)p.toggle()
    p.x=at.x+Math.cos(at.yaw)*side;p.z=at.z+Math.sin(at.yaw)*side;p.y=sim.world.ground(p.x,p.z,at.y);p.yaw=at.yaw
  },[at,side])
  const pose=page=>page.evaluate(()=>{const {x,y,z,yaw}=sim.player;return {x,y,z,yaw}})
  const board=async page=>{
    await page.waitForFunction(()=>sim.ui.rides.prompt?.label.startsWith('Сісти до'))
    await page.evaluate(()=>document.querySelector('#ride').click())
    await page.waitForFunction(()=>sim.player.ride)
  }
  const together=async(page,driver,within=6)=>{
    const [p,d]=await Promise.all([state(page),state(driver)])
    assert.ok(Math.hypot(p.x-d.x,p.z-d.z)<within&&Math.abs(p.y-d.y)<within,JSON.stringify([p,d]))
  }
  let s
  if(parts.includes('call')){
    // The helicopter card brings a free one over. A friend close by and one
    // past the 300 m of the fast updates must both find it in its new place.
    const spot=await a.evaluate(()=>{const [x,z]=sim.city.places[0].p;return {x,z}})
    const stand=(page,away)=>page.evaluate(({x,z,away})=>{sim.jump({...sim.city.places[0],id:'call'+away,p:[x+away,z],target:[x,z]});if(sim.player.drive)document.querySelector('#mode').click()},{...spot,away})
    await stand(a,0);await stand(b,-12);await stand(c,600)
    await a.waitForTimeout(1500)
    const pads=page=>page.evaluate(()=>sim.vessels.craft.markers().filter(m=>m.kind==='heli').map(({x,z})=>[x,z]))
    const was=await pads(a)
    const card=page=>page.evaluate(async()=>{
      document.querySelector('#transport').click()
      // As a person would: the mouse is let go before a card is picked.
      await new Promise(r=>setTimeout(r,700))
      const cards=[...document.querySelectorAll('#chooser .cards button')],own=cards.find(c=>c.textContent.includes('Гелікоптер'))
      own.click()
      return own.textContent
    })
    say('card:',await card(a),'·',(await state(a)).toast)
    const own=await a.evaluate(()=>sim.vessels.craft.called)
    assert.ok(own,'a helicopter came')
    await b.waitForFunction(i=>sim.vessels.craft.peers.some(p=>p.kind==='heli'&&p.index===i),own.index)
    const there=(page)=>page.waitForFunction(({index,x,z})=>{
      const {craft}=sim.vessels,m=craft.markers().find(m=>m.kind==='heli'&&m.index===index)
      return !craft.peers.length&&Math.hypot(m.x-x,m.z-z)<.1
    },own)
    await there(b);await there(c)
    const moved=(await pads(b)).filter(([x,z],i)=>Math.hypot(x-was[i][0],z-was[i][1])>1).length
    assert.equal(moved,1)
    assert.equal((await state(a)).craft,undefined)
    say('both friends see it',Math.hypot(own.x-spot.x,own.z-spot.z).toFixed(0)+' m from the caller')
    // The friend's card brings another one: the first has its player beside it.
    say('friend:',await card(b),'·',(await state(b)).toast)
    const second=await b.evaluate(()=>sim.vessels.craft.called?.index)
    assert.ok(second!==undefined&&second!==own.index)
    // Seen from a few steps back, then boarded by its caller.
    await a.evaluate(({x,z})=>{const p=sim.player;p.yaw=Math.atan2(x-p.x,p.z-z);p.view=0},own)
    await a.waitForTimeout(3500)
    await picture(a,'heli-called')
    await a.evaluate(({x,z,yaw})=>{const p=sim.player;p.x=x+Math.cos(yaw)*3.1;p.z=z+Math.sin(yaw)*3.1;p.y=sim.world.ground(p.x,p.z)},own)
    await card(a)
    await a.waitForFunction(()=>sim.vessels.craft.active==='heli')
    await b.waitForFunction(i=>sim.vessels.craft.peers.some(p=>p.kind==='heli'&&p.index===i),own.index)
    say('the caller is in it')
  }
  if(parts.includes('car')){
    // A car with two passengers.
    await a.evaluate(()=>{const p=sim.player;p.model=3;p.x+=Math.sin(p.yaw)*14;p.z-=Math.cos(p.yaw)*14})
    const at=await pose(a)
    await beside(b,at);await beside(c,at,-2.1)
    await Promise.all([b.waitForFunction(()=>!sim.player.drive),c.waitForFunction(()=>!sim.player.drive)])
    await b.waitForFunction(()=>sim.ui.rides.offered==='car'&&document.querySelector('#ride kbd')?.textContent==='F')
    await b.keyboard.press('e')
    assert.equal(await b.evaluate(()=>sim.player.drive),false)
    await b.keyboard.press('f')
    await b.waitForFunction(()=>sim.player.ride)
    await board(c)
    s=await state(b)
    assert.deepEqual([s.drive,s.model,s.driver,s.place],[true,3,a.guest,1])
    assert.equal((await state(c)).place,2)
    await a.waitForFunction(()=>sim.ui.rides.places.length===2)
    say('two passengers seated')
    await a.evaluate(()=>{window.gas=setInterval(()=>{sim.player.speed=9},30)})
    await b.waitForFunction(({x,z})=>Math.hypot(sim.player.x-x,sim.player.z-z)>25,at)
    await together(b,a);await together(c,a)
    say('passenger speed',(await state(b)).speed)
    await picture(b,'car-passenger')
    await picture(a,'car-driver')
    // Out of a moving car.
    await c.keyboard.press('e')
    assert.ok(await c.evaluate(()=>!!sim.player.ride))
    await c.keyboard.press('f')
    s=await state(c)
    assert.deepEqual([s.drive,s.driver],[false,undefined])
    await a.waitForFunction(()=>sim.ui.rides.places.length===1)
    say('out of a moving car')
    await a.evaluate(()=>{clearInterval(window.gas);sim.player.speed=0})
    await a.waitForTimeout(1500)
    await beside(c,await pose(a),-4.5)
    await c.evaluate(({x,z})=>{const p=sim.player;p.yaw=Math.atan2(x-p.x,p.z-z)},await pose(a))
    await c.waitForTimeout(2500)
    await picture(c,'car-outside')
    // The driver walks away: the passenger drives.
    await a.evaluate(()=>document.querySelector('#mode').click())
    await b.waitForFunction(()=>!sim.player.ride)
    s=await state(b)
    assert.deepEqual([s.drive,s.driver,s.model],[true,undefined,3])
    say('driver out:',s.toast)
  }
  if(parts.includes('sky')){
    // A helicopter in flight is seen from the ground, close and from past the
    // 300 m where the relay slows down to one update in two seconds.
    const pad=await a.evaluate(()=>{const m=sim.vessels.craft.markers().find(m=>m.kind==='heli');return {x:m.x,z:m.z,y:sim.world.height(m.x,m.z)}})
    const stand=(page,away)=>page.evaluate(({x,z,away})=>sim.jump({...sim.city.places[0],id:'sky'+away,p:[x+away,z],target:[x,z]}),{...pad,away})
    await stand(a,3.3);await stand(b,120);await stand(c,700)
    await a.evaluate(()=>document.querySelector('#mode').click())
    await a.waitForFunction(()=>sim.player.craft.active==='heli')
    await a.evaluate(()=>{const h=sim.vessels.craft.heli;h.rotor=1;h.landed=false;h.y+=60;window.gas=setInterval(()=>{h.speed=20},30)})
    await a.waitForTimeout(4000)
    const where=()=>a.evaluate(()=>{const {x,z}=sim.vessels.craft.heli;return {x,z,t:performance.now()}})
    for(const [page,who] of [[b,'near'],[c,'far']]){
      const from=await where()
      const steps=await page.evaluate(async()=>{
        const list=[];let was
        for(const end=performance.now()+7000;performance.now()<end;){
          await new Promise(requestAnimationFrame)
          const p=sim.vessels.craft.peers[0]
          if(!p||!sim.vessels.craft.group.children.length){list.push(NaN);continue}
          const now=performance.now()
          if(was)list.push(Math.hypot(p.x-was.x,p.z-was.z)/((now-was.t)/1000))
          was={x:p.x,z:p.z,t:now}
        }
        return list
      })
      const to=await where(),real=Math.hypot(to.x-from.x,to.z-from.z)/((to.t-from.t)/1000)
      const sorted=[...steps].sort((x,y)=>x-y),at=q=>+sorted[Math.floor(q*(sorted.length-1))].toFixed(1)
      const [d,truth]=[await page.evaluate(()=>{const p=sim.vessels.craft.peers[0];return p&&{away:Math.hypot(p.x-sim.player.x,p.z-sim.player.z),y:p.y-sim.player.y}}),await a.evaluate(()=>sim.vessels.craft.heli.y)]
      say('helicopter in the sky,',who,{...d,truth,frames:steps.length,real,slow:at(.1),middle:at(.5),fast:at(.95)})
      assert.ok(d&&!steps.some(Number.isNaN),'the helicopter is always there')
      assert.ok(at(.5)>real*.5,'it flies instead of hopping')
    }
    await a.evaluate(()=>{clearInterval(window.gas);sim.vessels.craft.heli.speed=0})
    await b.waitForTimeout(4000)
    // Look up at it from below and to the side.
    await b.evaluate(()=>{
      const p=sim.vessels.craft.peers[0],x=p.x+15,y=p.y-7,z=p.z+15
      sim.ui.photo.toggle();sim.cam.position.set(x,y,z)
      sim.ui.photo.yaw=Math.atan2(p.x-x,z-p.z);sim.ui.photo.pitch=Math.atan2(p.y+1.5-y,Math.hypot(p.x-x,p.z-z))
    })
    await picture(b,'heli-sky')
    await b.evaluate(()=>sim.ui.photo.toggle())
    // A stork over the same place, seen by the second player and the far one.
    await stand(b,30);await stand(c,26)
    await c.evaluate(()=>{
      if(!sim.vessels.craft.takeWing(sim.player))throw new Error('no wings')
      window.gas=setInterval(()=>{const s=sim.vessels.craft.stork;s.y=Math.max(s.y,sim.world.height(s.x,s.z)+25)},30)
    })
    const bird=page=>page.evaluate(()=>{
      const o=sim.vessels.craft.peers.find(p=>p.kind==='stork'),mesh=[];sim.vessels.craft.group.traverse(m=>{if(m.name==='stork'&&m.parent.visible)mesh.push(m)})
      return o&&{x:o.x,y:o.y,z:o.z,landed:o.landed,power:o.power,drawn:mesh.length}
    })
    await b.waitForFunction(()=>sim.vessels.craft.peers.some(p=>p.kind==='stork'&&!p.landed))
    await b.waitForTimeout(3000)
    const [seen,real]=await Promise.all([bird(b),c.evaluate(()=>{const {x,y,z}=sim.vessels.craft.stork;return {x,y,z}})])
    say('stork in the sky',seen,real)
    assert.equal(seen.drawn,1)
    assert.ok(Math.hypot(seen.x-real.x,seen.y-real.y,seen.z-real.z)<15,'the stork is where its player flies')
    for(let i=0;i<2;i++){
      await b.evaluate(()=>{
        const p=sim.vessels.craft.peers.find(p=>p.kind==='stork'),u=Math.sin(p.yaw),v=-Math.cos(p.yaw)
        const x=p.x+u*14-v*4,y=p.y+1,z=p.z+v*14+u*4
        if(!sim.ui.photo.active)sim.ui.photo.toggle()
        sim.cam.position.set(x,y,z)
        sim.ui.photo.yaw=Math.atan2(p.x-x,z-p.z);sim.ui.photo.pitch=0
      })
      await picture(b,'stork-sky'+i)
    }
    await b.evaluate(()=>sim.ui.photo.toggle())
  }
  if(parts.includes('heli')){
    // A helicopter: the pilot takes off with one passenger and loses the connection.
    // The last pad: the part above moves the ones near the start.
    const pad=await a.evaluate(()=>{const m=sim.vessels.craft.markers().findLast(m=>m.kind==='heli');return {x:m.x,z:m.z,y:sim.world.height(m.x,m.z),yaw:0}})
    await Promise.all([a,b,c].map(page=>page.evaluate(({x,z,yaw})=>sim.jump({...sim.city.places[0],id:'pad',p:[x+3.3,z],target:[x,z-1]}),pad)))
    await a.evaluate(()=>document.querySelector('#mode').click())
    await a.waitForFunction(()=>sim.player.craft.active==='heli')
    await b.waitForFunction(()=>sim.vessels.craft.peers.length===1)
    await board(b);await board(c)
    assert.deepEqual([(await state(b)).craft,(await state(b)).led],['heli',true])
    await a.evaluate(()=>{const h=sim.vessels.craft.heli;h.rotor=1;h.landed=false;h.y+=45;h.speed=14})
    await b.waitForFunction(y=>sim.player.y>y+35,pad.y)
    await a.evaluate(()=>{window.gas=setInterval(()=>{sim.vessels.craft.heli.speed=14},30)})
    await b.waitForTimeout(3000)
    await together(b,a,12);await together(c,a,12)
    await picture(b,'heli-passenger')
    await b.evaluate(()=>document.querySelector('#mode').click())
    s=await state(b)
    assert.equal(s.craft,'heli');say('no way out in the air:',s.toast)
    await a.close()
    await b.waitForFunction(()=>!sim.player.ride&&sim.vessels.craft.active==='heli'&&!sim.vessels.craft.led)
    await c.waitForFunction(name=>sim.ui.rides.driver===name,b.guest)
    await b.waitForTimeout(2000);await together(c,b,12)
    s=await state(b)
    assert.ok(s.y>pad.y+30);say('pilot lost:',s.toast,'height',s.y-pad.y,'other passenger now with',(await state(c)).driver)
    // The passenger's own connection drops for a moment: the seat is kept.
    await c.evaluate(()=>{window.lostSocket=window.citySocket;window.citySocket.close()})
    await c.waitForFunction(()=>window.citySocket!==window.lostSocket&&window.citySocket.readyState===1&&document.querySelector('#cityStatus').textContent.includes('Гість'))
    await c.waitForTimeout(2500)
    assert.equal(await c.evaluate(()=>sim.ui.rides.driver),b.guest)
    await together(c,b,12);say('own connection back, still with',b.guest)
  }
  if(parts.includes('boat')){
    // A boat, seen from the shore.
    const boat=await b.evaluate(()=>{const m=sim.vessels.craft.markers().find(m=>m.kind==='boat');return {x:m.x,z:m.z}})
    for(const page of [b,c])await page.evaluate(({x,z})=>{
      const p=sim.player
      sim.jump({...sim.city.places[0],id:'pier',p:[x,z],target:[x,z-1]})
      // The nearest bank or pier within reach of the boat.
      for(let i=1;i<900;i++){
        const r=.12*Math.sqrt(i),u=x+r*Math.sin(2.4*i),v=z+r*Math.cos(2.4*i)
        const y=sim.world.ground(u,v)
        if(!p.free(u,v,false))continue
        p.x=u;p.z=v;p.y=y
        if(p.craft.nearby(p)?.kind==='boat')break
      }
    },boat)
    await b.evaluate(()=>document.querySelector('#mode').click())
    await b.waitForFunction(()=>sim.player.craft.active==='boat')
    await c.waitForFunction(()=>sim.vessels.craft.peers.some(v=>v.kind==='boat'))
    await c.waitForTimeout(1500)
    await picture(c,'boat-shore')
    await board(c)
    await b.evaluate(()=>sim.ui.keys.add('KeyW'))
    await c.waitForFunction(({x,z})=>Math.hypot(sim.player.x-x,sim.player.z-z)>8,boat)
    await together(c,b)
    await picture(c,'boat-passenger')
    say('boat together')
    // Over the side at walking pace and back in from the water.
    await b.evaluate(()=>{sim.ui.keys.clear();window.gas=setInterval(()=>{sim.vessels.craft.boat.speed=0},16)})
    await c.waitForTimeout(1500)
    await c.evaluate(()=>{
      const p=sim.player,craft=sim.vessels.craft,o={...craft.boat}
      sim.ui.rides.leave(true)
      // Beside the boat on whichever side is open water.
      const side=[1,-1].find(k=>sim.world.wet(o.x+2.2*k*Math.cos(o.yaw),o.z+2.2*k*Math.sin(o.yaw)))??1
      p.swim=undefined;p.x=o.x+2.2*side*Math.cos(o.yaw);p.z=o.z+2.2*side*Math.sin(o.yaw);p.y=o.y
      p.enterWater()
    })
    await c.waitForFunction(()=>sim.player.swim?.floating)
    say('swimming beside it',await c.evaluate(()=>({y:sim.player.y,boat:sim.vessels.craft.peers[0]?.y,offer:!document.querySelector('#ride').hidden})))
    await board(c);await together(c,b)
    assert.equal(await c.evaluate(()=>!!sim.player.swim),false)
    say('aboard from the water')
  }
  assert.deepEqual(errors,[])
  say('riding together passed')
})}finally{await servers.stop()}
