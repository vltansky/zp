// Dragging both maps with a mouse and with fingers, without the renderer.
// A drag must work wherever it starts and whatever the previous gesture was.
//   node qa/mapDrag.mjs
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {gameMap,sample} from './src/games/creator/routes.ts'
  import {Controls} from './src/control.ts'
  import {menuReady} from './src/menu.ts'
  const place={id:'test',name:'Запоріжжя',p:[0,0],target:[0,-10]}
  const world={cells:new Map(),walkPlans:new Map(),height:()=>0,ground:()=>0,wall:()=>false,wet:()=>false,
    street:()=>({}),city:{bounds:[-9000,-9000,9000,9000],places:[place],buildings:[],roads:[],areas:[]}}
  const player={x:0,z:0,yaw:0,drive:true,speed:0,model:0,world}
  const camera=new PerspectiveCamera(60,innerWidth/innerHeight,.1,1580)
  camera.position.set(0,3,6);camera.updateMatrixWorld()
  window.trips=[]
  const controls=window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['car'],camera,{cars:[]},{
    landing:(x,z)=>({x,z}),teleport:(x,z,_street,place)=>{trips.push(place?.id??'ground')}
  })
  window.setupGames=()=>{
    const design={...sample,points:{...sample.points,gold:[-202,0]}}
    window.fetch=async()=>({ok:true,json:async()=>({games:[{id:'123abc',design,players:2,likes:1}]})})
    controls.atlas.games=gameMap(world.city.bounds,id=>window.played=id,()=>[])
  }
  const map=window.map=controls.overlook
  // The stub city has no shops or stops to list.
  map.places.catalogued=true
  let last=performance.now()
  const tick=now=>{
    const dt=Math.min(.1,(now-last)/1000);last=now
    if(map.active){map.prepare(dt);map.frame(true);map.drawn()}
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  menuReady()
`
const failures=[]
const check=async(name,run)=>{
  try{await run();console.log('ok   '+name)}catch(e){failures.push(name);console.log('FAIL '+name+': '+e.message.split('\n')[0])}
}
const at=page=>page.evaluate(()=>[map.focus.x,map.focus.z])
const rest=page=>page.waitForTimeout(700)
const open=async page=>{
  await page.evaluate(()=>{if(map.active)return;map.enter(0,0,0)})
  await page.waitForFunction(()=>map.active&&!map.flying&&document.querySelector('.overlook-places button:not([hidden])'),null,{timeout:8000})
}
// Put the only label back in the middle of the map.
const centre=async page=>{
  await page.evaluate(()=>{map.glide.reset(0,0,0);trips.length=0})
  await page.waitForTimeout(100)
  const box=await page.locator('.overlook-places button').first().boundingBox()
  return [box.x+box.width/2,box.y+box.height/2]
}
const moved=async(page,act,least=20)=>{
  const before=await at(page)
  await act()
  await rest(page)
  const after=await at(page),far=Math.hypot(after[0]-before[0],after[1]-before[1])
  assert.ok(far>least,`the map moved ${far.toFixed(1)} m`)
}

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{viewport:{width:1280,height:800}})
  const drag=async(x,y)=>{
    await page.mouse.move(x,y);await page.mouse.down()
    await page.mouse.move(x+160,y+90,{steps:8});await page.mouse.up()
  }
  await open(page)
  await check('M closes the map after focus is lost to the page',async()=>{
    await open(page)
    await page.evaluate(()=>{
      const label=document.querySelector('.overlook-places button:not([hidden])')
      label.focus();label.blur()
      if(document.activeElement!==document.body)throw Error('focus is still inside the map')
    })
    await page.keyboard.press('m')
    await page.waitForFunction(()=>!map.active,null,{timeout:8000})
  })
  await open(page)
  await check('mouse: from open ground',async()=>{await centre(page);await moved(page,()=>drag(300,300))})
  await check('mouse: from a place label',async()=>{
    const [x,y]=await centre(page)
    await moved(page,()=>drag(x,y))
    assert.deepEqual(await page.evaluate(()=>trips),[],'a drag must not travel')
  })
  await check('mouse: ten drags in a row select no text and all move the map',async()=>{
    for(let i=0;i<10;i++){
      const [x,y]=await centre(page),start=i%2?[x,y]:[300,300]
      const before=await at(page)
      await drag(...start)
      const after=await at(page)
      assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])>20,`drag ${i+1} was lost`)
      assert.equal(await page.evaluate(()=>String(getSelection())),'')
    }
  })
  await check('mouse: a label click still travels to its place, once',async()=>{
    await page.mouse.click(...await centre(page))
    assert.deepEqual(await page.evaluate(()=>trips),['test'])
  })
  await check('mouse: a ground click still travels, once',async()=>{
    await centre(page);await page.mouse.click(300,300)
    assert.deepEqual(await page.evaluate(()=>trips),['ground'])
  })
  await check('mouse: pressed while the map is still opening',async()=>{
    await page.evaluate(()=>{map.finish();map.enter(0,0,0);trips.length=0})
    await page.waitForTimeout(200)
    await page.mouse.move(300,300);await page.mouse.down()
    await page.mouse.move(320,310,{steps:2})
    await page.waitForFunction(()=>!map.flying)
    await moved(page,async()=>{await page.mouse.move(480,390,{steps:8});await page.mouse.up()})
    assert.deepEqual(await page.evaluate(()=>trips),[])
  })
  await check('mouse: a label dragged off the screen keeps the map moving',async()=>{
    const [x,y]=await centre(page)
    await page.mouse.move(x,y);await page.mouse.down()
    // The button hides once its place leaves the picture.
    await page.mouse.move(1270,y,{steps:8})
    await page.evaluate(()=>map.glide.drag(.5,0,1))
    await page.waitForFunction(()=>!document.querySelector('.overlook-places button:not([hidden])'),null,{timeout:4000})
    await moved(page,async()=>{await page.mouse.move(900,y,{steps:8});await page.mouse.up()})
    assert.deepEqual(await page.evaluate(()=>trips),[])
  })
  await check('mouse: a release the browser swallowed does not glue the map to the cursor',async()=>{
    await centre(page)
    const before=await at(page)
    await page.evaluate(()=>{
      const fire=(type,x,buttons)=>map.dialog.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,pointerType:'mouse',button:type==='pointerdown'?0:-1,buttons,clientX:x,clientY:300,bubbles:true}))
      fire('pointerdown',300,1);fire('pointermove',500,0);fire('pointermove',700,0)
    })
    await rest(page)
    assert.deepEqual(await at(page),before)
  })
  await check('mouse: a pointer lock granted after the map opened is given back',async()=>{
    await page.evaluate(()=>map.finish())
    // The click makes the lock request legal, as in play.
    await page.evaluate(()=>{
      const canvas=document.getElementById('game')
      window.locked=new Promise(done=>document.addEventListener('pointerlockchange',()=>done(true),{once:true}))
      canvas.onclick=()=>{canvas.onclick=null;canvas.requestPointerLock().catch(()=>{});controls.paused=true;map.enter(0,0,0)}
      document.querySelectorAll('dialog[open]').forEach(d=>d.close())
      controls.paused=true
    })
    await page.evaluate(()=>document.getElementById('game').click())
    assert.ok(await page.evaluate(()=>Promise.race([locked,new Promise(done=>setTimeout(done,3000,false))])),'the browser never granted the lock')
    await open(page)
    assert.equal(await page.evaluate(()=>document.pointerLockElement?.id??null),null)
    await centre(page);await moved(page,()=>drag(300,300))
  })
  await check('mouse: the flat map of places drags and still takes a click',async()=>{
    await page.evaluate(()=>{map.finish();document.getElementById('openMap').click()})
    const box=await page.locator('#atlas').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
    const read=()=>page.evaluate(()=>[controls.atlas.cx,controls.atlas.zoom])
    for(let i=0;i<4;i++){
      const [before,zoom]=await read()
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+100,y+40,{steps:6});await page.mouse.up()
      const far=(before-(await read())[0])*zoom
      assert.ok(Math.abs(far-100)<2,`drag ${i+1} followed ${far.toFixed(0)} of 100 px`)
    }
    await page.evaluate(()=>{controls.atlas.fit();controls.atlas.render()})
    await page.mouse.click(x-90,y-60)
    assert.equal(await page.evaluate(()=>controls.atlas.selection.id),'pin')
  })
  await check('city map: game pins select a playable route without teleporting',async()=>{
    await page.evaluate(()=>setupGames())
    await page.click('#mapGames')
    await page.waitForSelector('#list button:nth-child(2)',{timeout:5000})
    const [x,y]=await page.evaluate(()=>{
      const a=controls.atlas,b=a.map.getBoundingClientRect(),[x,z]=a.destinations[1].p
      return [b.x+b.width/2+(x-a.cx)*a.zoom,b.y+b.height/2+(z-a.cz)*a.zoom]
    })
    await page.mouse.click(x,y)
    assert.equal(await page.evaluate(()=>controls.atlas.selection.id),'game/123abc')
    await page.click('#go')
    assert.equal(await page.evaluate(()=>window.played),'123abc')
  })
  assert.deepEqual(errors,[])
  await page.close()

  const phone=await mount(browser,source,{query:'qa&touch=1',viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const touch=phone.page,cdp=await touch.context().newCDPSession(touch)
  const send=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,x,y])=>({id,x,y}))})
  const slide=async(points,dx,dy,steps=8)=>{
    for(let i=1;i<=steps;i++){await send('touchMove',...points.map(([id,x,y])=>[id,x+dx*i/steps,y+dy*i/steps]));await touch.waitForTimeout(16)}
  }
  const swipe=async(x,y)=>{await send('touchStart',[0,x,y]);await slide([[0,x,y]],120,60);await send('touchEnd')}
  await open(touch)
  await check('touch: from open ground',async()=>{await centre(touch);await moved(touch,()=>swipe(200,120))})
  await check('touch: from a place label',async()=>{
    const [x,y]=await centre(touch)
    await moved(touch,()=>swipe(x,y))
    assert.deepEqual(await touch.evaluate(()=>trips),[])
  })
  for(const [name,lifted,left] of [['second',[1,430,130],[0,200,120]],['first',[0,210,130],[1,420,120]]])
    await check(`touch: one finger keeps dragging after the ${name} lifts from a pinch`,async()=>{
      await centre(touch)
      await send('touchStart',[0,200,120]);await send('touchStart',[0,200,120],[1,420,120])
      await slide([[0,200,120],[1,420,120]],10,10,3)
      const [id,x,y]=left
      await send('touchEnd',lifted)
      await touch.waitForTimeout(300)
      await moved(touch,()=>slide([[id,x+10,y+10]],120,60))
      await send('touchEnd',[id,x+130,y+70])
      assert.deepEqual(await touch.evaluate(()=>trips),[],'a pinch must not travel')
    })

  // The flat map of places, opened from the radar.
  await touch.evaluate(()=>{map.finish();document.getElementById('radar').click()})
  await check('touch: the flat map of places',async()=>{
    const box=await touch.locator('#atlas').boundingBox()
    const read=()=>touch.evaluate(()=>[controls.atlas.cx,controls.atlas.zoom])
    const [before,zoom]=await read()
    const x=box.x+box.width*.7,y=box.y+box.height/2
    // Otherwise the browser may take the finger for its own scrolling.
    assert.equal(await touch.locator('#atlas').evaluate(c=>getComputedStyle(c).touchAction),'none')
    await send('touchStart',[0,x,y]);await slide([[0,x,y]],-120,0,12);await send('touchEnd')
    const far=((await read())[0]-before)*zoom
    assert.ok(far>100,`followed ${far.toFixed(0)} of 120 px`)
  })
  await check('touch: both workshop labels start GPS without teleporting',async()=>{
    for(const [x,z] of [[-162,1293],[1444,-520]]){
      const point=await touch.evaluate(([x,z])=>{
        if(!document.querySelector('#places[open]'))document.getElementById('radar').click()
        const a=controls.atlas,b=a.map.getBoundingClientRect()
        a.cx=x;a.cz=z;a.zoom=.2;a.render()
        return [b.x+b.width/2,b.y+b.height/2-24]
      },[x,z])
      await touch.touchscreen.tap(...point)
      assert.deepEqual(await touch.evaluate(()=>controls.atlas.goal),[x,z])
      assert.equal(await touch.locator('#places').isVisible(),false)
      assert.deepEqual(await touch.evaluate(()=>trips),[])
    }
  })
  assert.deepEqual(phone.errors,[])
})
assert.deepEqual(failures,[])
