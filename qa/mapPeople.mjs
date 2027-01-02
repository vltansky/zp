// Other online players on the 3D map, the flat map and the minimap, without the renderer.
//   node qa/mapPeople.mjs [folder for pictures]
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const source=`
  import {PerspectiveCamera} from 'three'
  import {Controls} from './src/control.ts'
  import {meetups} from './src/meetups.ts'
  import {menuReady} from './src/menu.ts'
  const place={id:'test',name:'Запоріжжя',p:[-60,-60],target:[0,-10]}
  const empty={roads:[],areas:[],walls:[],walks:[]}
  const world={cells:new Map(),walkPlans:new Map(),near:()=>empty,height:()=>0,ground:()=>0,wall:()=>false,wet:()=>false,
    street:()=>({}),city:{bounds:[-9000,-9000,9000,9000],places:[place],buildings:[],roads:[],areas:[]}}
  const player={x:0,z:0,y:0,yaw:0,view:0,drive:true,speed:0,model:0,world}
  const camera=new PerspectiveCamera(60,innerWidth/innerHeight,.1,1580)
  camera.position.set(0,3,6);camera.updateMatrixWorld()
  window.trips=[]
  const controls=window.controls=new Controls(player,{set(){},hour:12,weather:'Clear'},()=>{},()=>{},place,['car'],camera,{cars:[]},{
    landing:(x,z)=>({x,z}),teleport:(x,z)=>{trips.push([x,z])}
  })
  const guest=(n,x,z,drive,yaw=0)=>({name:'Гість '+n,x,y:0,z,yaw,drive})
  window.others=[guest(2,60,-50,true,1),guest(3,63,-46,false),guest(4,-70,40,false),guest(5,4000,-600,true),guest(6,-300,2600,false)]
  const spot=(n,x,z,drive)=>Array.from({length:n},(_,i)=>({name:'Гість '+(x+i),peer:'p'+(x+i),x:x+Math.cos(i*2.4)*12*Math.sqrt(i),y:0,z:z+Math.sin(i*2.4)*12*Math.sqrt(i),yaw:i,drive:drive??i%3>0}))
  window.crowds=()=>[...spot(24,458,1600),...spot(11,2224,1222,false),...spot(9,-1480,-1930),...spot(6,1870,450,true),
    ...Array.from({length:30},(_,i)=>({name:'Їде '+i,x:-1700+i*170,y:0,z:-1900+(i*977)%4000,yaw:i,drive:true}))]
  controls.others=()=>others
  const map=window.map=controls.overlook
  map.places.catalogued=true
  let last=performance.now()
  const tick=now=>{
    const dt=Math.min(.1,(now-last)/1000);last=now
    if(map.active){map.prepare(dt);map.frame(true);map.drawn()}
    if(controls.atlas.map.closest('dialog').open)controls.atlas.showPeople(now)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  menuReady()
  meetups(controls,{send:()=>true,admin:()=>false,display:name=>name}).support(true)
`
const texts=(page,root)=>page.evaluate(root=>[...document.querySelectorAll(root+' .map-people>:is(span,button):not([hidden])')].map(e=>e.textContent).sort(),root)
const out=process.argv[2]
// The map opens on «Люди»: everyone is an arrow, busy spots glow, and the list leads to them.
async function people(page,name,press){
  assert.ok(await page.evaluate(()=>document.getElementById('places').classList.contains('people')),'the map opens on people')
  assert.match(await page.textContent('#peopleList .spot b'),/Гість 2/,'nobody is together, so the nearest player is offered')
  await page.evaluate(()=>{
    document.getElementById('places').close()
    others=crowds()
    document.getElementById('radar').click()
  })
  await page.waitForFunction(()=>document.querySelectorAll('#mapSide .map-people>em:not([hidden])').length>2)
  assert.match(await page.textContent('#mapCrowd'),/81/)
  const rows=await page.evaluate(()=>[...document.querySelectorAll('#peopleList .spot:not([hidden])')].map(r=>r.innerText.replace(/\s+/g,' ')))
  assert.equal(rows.length,4,rows.join('|'))
  assert.match(rows[0],/^24 .*16 на авто/);assert.match(rows[1],/^11 .*Усі пішки/);assert.match(rows[3],/^6 .*Усі на авто/)
  assert.match(await page.textContent('#peopleList p'),/Ще 31 гравець у місті/)
  assert.equal(await page.locator('#mapSide .map-people>span:visible').count(),0,'no names over the whole city')
  assert.equal(await page.locator('#mapSide .map-people i').count()>60,true)
  for(const s of ['#mapCrowd','#mapPlaces','#places .close','#peopleList .ride','#meetupOpen'])assert.ok(await page.locator(s).first().evaluate(e=>{
    const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),name+': '+s+' is covered')
  if(out)await page.screenshot({path:`${out}/people-tab-${name}.png`})
  await press('#peopleList .see')
  assert.ok(await page.locator('#mapSide .map-people>span:visible').count()>0,'names come back close up')
  // This city has no streets to arrive at, so only the request is checked here.
  await page.evaluate(()=>{controls.arrive=(p,label,then)=>{window.ridden=p;then()}})
  await press('#peopleList .ride')
  const [x,z]=await page.evaluate(()=>ridden)
  assert.ok(Math.hypot(x-458,z-1600)<40,`the trip leads to ${x},${z}`)
  assert.equal(await page.evaluate(()=>document.getElementById('places').open),false,'the map closes on arrival')
  await page.evaluate(()=>{others=[{name:'Гість 2',x:2000,y:0,z:-2000,yaw:0,drive:true}];document.getElementById('radar').click()})
  // A click on a roof marks the open ground beside it, and the map keeps its picture of the city.
  const mark=await page.evaluate(()=>{
    const {atlas}=controls,{world}=atlas.player,free=world.wall
    world.wall=(x,z)=>Math.hypot(x-1000,z+1000)<12
    atlas.cx=1000;atlas.cz=-1000;atlas.zoom=.2;atlas.render()
    const {left,top,width,height}=atlas.map.getBoundingClientRect(),[x,y]=[left+width/2,top+height/2],before=atlas.cityGround.painted
    const send=(type,x)=>atlas.map.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerId:1,isPrimary:true}))
    atlas.map.setPointerCapture=()=>{}
    send('pointerdown',x);send('pointerup',x)
    const picked=atlas.selection.p
    send('pointerdown',x);for(let i=1;i<=30;i++)send('pointermove',x+i*3)
    send('pointerup',x+90)
    const ratio=atlas.map.width/width,at=[width/2+(picked[0]-atlas.cx)*.2,height/2+(picked[1]-atlas.cz)*.2-14]
    world.wall=free
    return {id:atlas.selection.id,d:Math.hypot(picked[0]-1000,picked[1]+1000),painted:atlas.cityGround.painted-before,colour:[...atlas.map.getContext('2d').getImageData(at[0]*ratio,at[1]*ratio,1,1).data].slice(0,3)}
  })
  assert.equal(mark.id,'pin');assert.ok(mark.d>=12&&mark.d<15,`marked ${mark.d} m away`)
  assert.deepEqual(mark.colour,[157,245,204],name+': the chosen point has no mark')
  assert.equal(mark.painted,0,name+': a short drag draws the whole city again')
  if(out)await page.screenshot({path:`${out}/marked-${name}.png`})
  await press('#mapPlaces')
  assert.ok(await page.locator('#mapGroup').isVisible()&&!await page.locator('#peopleList').isVisible())
}
// On the 3D map the crowd in the picture glows and the others are named at the rim.
async function crowded(page,name,press){
  const crowds='#overlook .map-people button[data-crowd]:not([hidden])'
  await page.evaluate(()=>{others=crowds();map.glide.go(1500,800)})
  await page.waitForFunction(s=>Math.hypot(map.focus.x-1500,map.focus.z-800)<5&&document.querySelectorAll(s).length===4,crowds,{timeout:8000})
  assert.match((await page.locator(crowds).allTextContents())[0],/^24.+ · \d/,'the largest company comes first')
  if(out)await page.screenshot({path:`${out}/crowds-3d-rim-${name}.png`})
  await press(crowds)
  await page.waitForFunction(()=>Math.hypot(map.focus.x-458,map.focus.z-1600)<40&&document.querySelector('#overlook .map-people u:not([hidden])'),null,{timeout:8000})
  assert.match(await page.textContent('#overlook .map-people>em:not([hidden])'),/^24/)
  if(out)await page.screenshot({path:`${out}/crowds-3d-${name}.png`})
  assert.equal(await page.locator(crowds).count(),3,name+': the rest stay at the rim')
  const clash=await page.evaluate(()=>{
    const box=e=>e.getBoundingClientRect(),all=s=>[...document.querySelectorAll('#overlook '+s)].filter(e=>e.getClientRects().length).map(box)
    const marks=all('.map-people>:is(button,em)'),solid=all(':is(footer>*,.overlook-zoom,.overlook-places button,#fireworkTravel)')
    const cross=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
    return marks.flatMap((m,i)=>[...solid,...marks.slice(i+1)].filter(s=>cross(m,s)||m.left<0||m.right>innerWidth).map(s=>[m.x,m.y,m.width,s.x,s.y,s.width].map(Math.round)))
  })
  assert.deepEqual(clash,[],name+': a mark is cut or covers another')
  await page.evaluate(()=>{for(let i=0;i<4;i++)map.glide.zoom(-.25,undefined,false)})
  await page.waitForFunction(()=>document.querySelector('#overlook .map-people>span:not([data-me]):not([hidden])')&&!document.querySelector('#overlook .map-people u:not([hidden])'),null,{timeout:8000})
  if(out)await page.screenshot({path:`${out}/crowds-3d-close-${name}.png`})
}
await withBrowser(async browser=>{
  for(const [name,view] of [['desktop',{viewport:{width:1280,height:800}}],['phone',{query:'qa&touch=1',viewport:{width:390,height:844},hasTouch:true,isMobile:true}],
    ['phone-wide',{query:'qa&touch=1',viewport:{width:844,height:390},hasTouch:true,isMobile:true}]]){
    const {page,errors}=await mount(browser,source,view)
    await page.evaluate(()=>map.enter(0,0,0))
    await page.waitForFunction(()=>!map.flying&&document.querySelector('#overlook .map-people i'),null,{timeout:8000})
    const all=await texts(page,'#overlook')
    assert.ok(all.includes('Ви'),all.join())
    assert.ok(all.some(t=>/^Гість 5 · 4,0 км$/.test(t)),all.join())
    assert.ok(all.some(t=>/^Гість 6 · 2,6 км$/.test(t)),all.join())
    if(name==='desktop')assert.ok(all.includes('2 гравці')&&all.includes('Гість 4'),all.join())
    if(out)await page.screenshot({path:`${out}/people-3d-${name}.png`})
    const press=selector=>view.hasTouch?page.tap(selector):page.click(selector)
    const visible=()=>page.evaluate(()=>[...document.querySelectorAll('#overlook .map-people>*')].filter(e=>e.getClientRects().length).map(e=>e.tagName))
    await press('#overlookPlayers')
    assert.deepEqual(await visible(),['I','SPAN'],name+': only the local position and name remain')
    assert.equal(await page.locator('#overlook .map-people :is(i[data-me] b,span[data-me]):visible').count(),2)
    assert.equal(await page.locator('#mapPlayers').getAttribute('aria-pressed'),'false')
    assert.equal(await page.evaluate(()=>localStorage.getItem('zp-map-players')),'0')
    assert.equal(await page.evaluate(()=>controls.others().length),5,'players stay in the city')
    if(out)await page.screenshot({path:`${out}/hidden-3d-${name}.png`})
    await press('#overlookPlayers')
    assert.ok((await visible()).includes('BUTTON'))
    // A mark at the rim must stay on screen and clear of the map's own buttons.
    const clash=await page.evaluate(()=>{
      const box=e=>e.getBoundingClientRect(),solid=[...document.querySelectorAll('#overlook footer>*,#overlook .overlook-zoom')].map(box)
      return [...document.querySelectorAll('#overlook .map-people button:not([hidden])')].map(box).filter(b=>
        b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight||solid.some(s=>s.width&&b.left<s.right&&b.right>s.left&&b.top<s.bottom&&b.bottom>s.top)).length
    })
    assert.equal(clash,0,name+': a rim mark is cut or covered')
    // Clicking a dot goes through to the ground under it.
    if(name==='desktop'){
      const dot=await page.locator('#overlook .map-people i:not([data-me])').nth(2).evaluate(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().y])
      await page.mouse.click(...dot)
      const [[x,z]]=await page.evaluate(()=>trips)
      assert.ok(Math.hypot(x+70,z-40)<4,`travelled to ${x},${z}`)
    }
    await page.locator('#overlook .map-people button',{hasText:'Гість 5'}).click()
    await page.waitForFunction(()=>Math.hypot(map.focus.x-4000,map.focus.z+600)<5,null,{timeout:8000})
    assert.ok((await texts(page,'#overlook')).includes('Гість 5'))
    await crowded(page,name,press)
    await page.evaluate(()=>{others=[]})
    await page.waitForFunction(()=>document.querySelector('#overlook .map-people').hidden)
    await page.evaluate(()=>{map.finish();others=[{name:'Гість 2',x:2000,y:0,z:-2000,yaw:0,drive:true}];document.getElementById('radar').click()})
    await people(page,name,press)
    await page.waitForFunction(()=>document.querySelector('#mapSide .map-people i'))
    assert.deepEqual(await texts(page,'#mapSide'),['Гість 2'])
    if(out)await page.screenshot({path:`${out}/people-flat-${name}.png`})
    await press('#mapPlayers')
    assert.equal(await page.locator('#mapSide .map-people').isVisible(),false)
    assert.equal(await page.locator('#overlookPlayers').getAttribute('aria-pressed'),'false')
    assert.equal(await page.evaluate(()=>controls.atlas.person([2000,-2000])),undefined)
    if(out)await page.screenshot({path:`${out}/hidden-flat-${name}.png`})
    await press('#mapPlayers')
    assert.ok(await page.locator('#mapSide .map-people').isVisible())
    const at=await page.locator('#mapSide .map-people i').evaluate(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().y])
    await page.mouse.click(...at)
    assert.deepEqual(await page.evaluate(()=>[controls.atlas.selection.name,...controls.atlas.selection.p]),['Гість 2',2000,-2000])
    await page.evaluate(()=>{controls.atlas.zoomBy(4);controls.atlas.cx=controls.atlas.cz=-6000})
    await page.locator('#mapSide .map-people button',{hasText:'Гість 2'}).click()
    assert.deepEqual(await page.evaluate(()=>[controls.atlas.cx,controls.atlas.cz]),[2000,-2000])
    // The minimap draws a player who is close.
    const miniHasDot=()=>page.evaluate(()=>{
      document.querySelectorAll('dialog[open]').forEach(d=>d.close())
      others=[{name:'Гість 2',x:30,y:0,z:-30,yaw:0,drive:false}]
      const {mini}=controls.atlas;controls.atlas.miniDraw=undefined;controls.atlas.render(true)
      const {data}=mini.getContext('2d').getImageData(0,0,mini.width,mini.height)
      for(let i=0;i<data.length;i+=4)if(data[i]===255&&data[i+1]===154&&data[i+2]===213)return true
      return false
    })
    assert.ok(await miniHasDot(),name+': the minimap shows nobody')
    await page.evaluate(()=>document.getElementById('radar').click())
    await press('#mapPlayers')
    assert.equal(await miniHasDot(),false,name+': hidden guest still on the minimap')
    // In landscape the guest covers the Zavodska garage label. Hiding players
    // must expose the GPS shortcut at the very same screen position.
    if(name==='phone-wide'){
      await page.evaluate(()=>{
        Object.assign(others[0],{x:2000,z:-2000,drive:true})
        document.getElementById('radar').click()
      })
      await page.touchscreen.tap(...at)
      assert.deepEqual(await page.evaluate(()=>controls.atlas.goal),[1444,-520])
    }
    assert.deepEqual(errors,[])
    console.log('ok   '+name)
    await page.close()
  }
})
