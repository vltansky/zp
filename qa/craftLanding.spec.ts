import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'

// Bundle everything together: a second copy of World would seed other WeakMaps.
const {World,Waterway,Airspace,Helicopter,createCraft,Player,Traffic,buildBuildings,roofTop,roofDeck,onDeck,isDrive,Raycaster,Vector3,Mesh,DoubleSide,MeshBasicMaterial}=await importSource(`
  export {World,onDeck,isDrive} from './src/geography.ts'
  export {Waterway} from './src/waterway.ts'
  export {Airspace,Helicopter} from './src/flight.ts'
  export {createCraft} from './src/craft.ts'
  export {Player} from './src/motion.ts'
  export {Traffic} from './src/traffic.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {roofTop,roofDeck} from './src/roofTops.ts'
  export {Raycaster,Vector3,Mesh,DoubleSide,MeshBasicMaterial} from 'three'`,{name:'qa-craftLanding'})
const city=packedWorld.city
const w=packedWorld.world,air=new Airspace(new Waterway(w))
type Building=typeof w.city.buildings[number]

function descend(x:number,z:number,y:number,yaw=.7){
  const h=new Helicopter(air)
  h.place(x,z,yaw);h.running=true;h.rotor=1;h.landed=false;h.y=y
  let seconds=0
  for(;seconds<60&&!h.landed;seconds+=1/30)h.tick(1/30,{f:0,s:0,up:-1})
  return {h,seconds}
}
const deckOf=(b:Building)=>roofDeck(b,roofTop(w,b))
// A point of the footprint far enough from its edges, if there is one.
function middle(b:Building,room:number):[number,number]|undefined{
  const xs=b.p.map((p:number[])=>p[0]),zs=b.p.map((p:number[])=>p[1])
  const [l,r,t,e]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
  for(let k=0;k<60;k++){
    const x=l+(r-l)*(.5+.45*Math.cos(k*2.4)*Math.sqrt(k/60)),z=t+(e-t)*(.5+.45*Math.sin(k*2.4)*Math.sqrt(k/60))
    if(onDeck(b,x,z,room))return [x,z]
  }
}

test('over streets, yards and roofs a released descent ends in a landing nearby',()=>{
  // A plain grid, not picked places: the avenue, the southern blocks, the
  // station district and the area by the third pad.
  let all=0,down=0,far=0,slow=0
  for(const [cx,cz] of [[80,-472],[950,213],[5746,6098],[3227,2024]])for(let i=-3;i<4;i++)for(let j=-3;j<4;j++){
    const x=cx+i*61,z=cz+j*61,y=w.height(x,z)+75
    if(air.probe(x,y,z,6).blocked)continue
    all++
    const {h,seconds}=descend(x,z,y)
    if(!h.landed)continue
    down++
    far=Math.max(far,Math.hypot(h.x-x,h.z-z));slow=Math.max(slow,seconds)
    assert.ok([[0,0],[.1,0],[-.1,0],[0,.1],[0,-.1]].some(([u,v])=>air.landing(h.x+u,h.z+v,h.yaw,h.y+.5)),'landed on a bad place '+[h.x,h.z].map(Math.round))
  }
  console.log(`landed ${down} of ${all}, at most ${far.toFixed(1)} m aside, ${slow.toFixed(0)} s`)
  assert.ok(all>150)
  assert.ok(down/all>.96,down+' of '+all)
  assert.ok(far<45,'drifted '+far.toFixed(1)+' m')
})
test('carriageways take a landing, water and tree trunks do not',()=>{
  const roads=w.city.roads.filter((r:Parameters<typeof isDrive>[0])=>isDrive(r)&&!r.bridge&&r.w>=7&&r.p.length>2)
  let open=0,n=0
  for(let i=0;i<roads.length;i+=Math.ceil(roads.length/200)){
    const r=roads[i],k=r.p.length>>1,[a,b]=[r.p[k-1],r.p[k]],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
    n++
    if(air.landing(x,z,Math.atan2(b[0]-a[0],a[1]-b[1]),w.height(x,z)+5))open++
  }
  assert.ok(open/n>.7,open+' of '+n)
  assert.equal(air.landing(-700,1900,0,20),undefined)
  // Woodland page 19, 20 of craft.spec.ts.
  assert.equal(air.landing(2542,2562,0,w.height(2542,2562)+5),undefined)
})
test('what stands or moves below keeps the helicopter hovering or sends it aside',()=>{
  const busy=new Airspace(new Waterway(w)),pad=createCraft(w).markers().find((m:{kind:string})=>m.kind==='heli')
  const y=w.height(pad.x,pad.z)+5
  assert.ok(busy.landing(pad.x,pad.z,0,y))
  busy.busy=(x:number,z:number,r:number)=>Math.hypot(x-pad.x,z-pad.z-1)<r+1
  assert.equal(busy.landing(pad.x,pad.z,0,y),undefined)
})
test('the Tenisna ridges, stepped district hall, cathedral and gatehouse parapet exclude landings',()=>{
  for(const id of [311086585,311086418,311086724,163207054,-34147493]){
    const b=w.city.buildings.find((b:Building)=>b.id===id)
    assert.ok(b)
    assert.equal(deckOf(b),undefined,String(id))
  }
})

test('the helicopter above Pidkova clears one storey at the reported spot',()=>{
  const cafe=w.city.buildings.find(b=>b.id===445049845)!
  const roof=roofTop(w,cafe)
  assert.equal(roof.style.levels,1)
  const x=2853,z=-4872,yaw=84*Math.PI/180
  const landing=air.landing(x,z,yaw,w.height(x,z)+8)
  assert.equal(landing?.roof?.b.id,cafe.id)
  assert.equal(landing.y,roof.eaves)
  assert.ok(w.wall(x,z,.32))
})

test('the crossing booth has a pitched main roof and a low side wing at every LOD',()=>{
  const b=w.city.buildings.find((b:Building)=>b.id===-792238497)!
  assert.equal(b.roof,'gabled')
  assert.equal(deckOf(b),undefined)
  const ray=new Raycaster(),down=new Vector3(0,-1,0),solid=new MeshBasicMaterial({side:DoubleSide})
  const {top}=roofTop(w,b)
  for(const lod of [0,1,2]){
    const group=buildBuildings([b],w.height,lod,w.doors)
    group.updateMatrixWorld(true)
    group.traverse((o:InstanceType<typeof Mesh>)=>{if(o.isMesh)o.material=solid})
    const heightAt=(x:number)=>{
      ray.set(new Vector3(2860+x*Math.cos(.09),top+5,-2601+x*Math.sin(.09)),down)
      return ray.intersectObject(group,true)[0]?.point.y
    }
    const ridge=heightAt(-.78)
    assert.ok(ridge<=top+.01)
    for(const x of [-2.1,.55,1.95])assert.ok(ridge-heightAt(x)>.8,String([x,lod]))
    group.traverse((o:InstanceType<typeof Mesh>)=>o.geometry?.dispose())
  }
  solid.dispose()
})

test('the flat northern tram booths have a roof cap at the flight deck height',()=>{
  const ray=new Raycaster(),down=new Vector3(0,-1,0),solid=new MeshBasicMaterial({side:DoubleSide})
  for(const id of [-17471539,-753216225]){
    const b=w.city.buildings.find((b:Building)=>b.id===id)!
    const deck=deckOf(b)!
    assert.ok(Number.isFinite(deck))
    const [x,z]=middle(b,1)!
    for(const lod of [0,1,2]){
      const group=buildBuildings([b],w.height,lod,w.doors)
      group.updateMatrixWorld(true)
      group.traverse((o:InstanceType<typeof Mesh>)=>{if(o.isMesh)o.material=solid})
      ray.set(new Vector3(x,deck+5,z),down)
      assert.ok(Math.abs(ray.intersectObject(group,true)[0]?.point.y-deck)<.01,String([id,lod]))
      group.traverse((o:InstanceType<typeof Mesh>)=>o.geometry?.dispose())
    }
  }
  solid.dispose()
})

test('the ferroalloy skyline is not a clear landing deck',()=>{
  const works=w.city.buildings.find((b:Building)=>b.id===-20996305)
  assert.ok(works)
  assert.equal(deckOf(works),undefined)
})

test('the raised café sign and dish at Peremohy 49-А exclude roof landings',()=>{
  const cafe=w.city.buildings.find((b:Building)=>b.id===1354162209)
  assert.ok(cafe)
  assert.equal(deckOf(cafe),undefined)
})

test('the Charivna 115 dome clears the aircraft and excludes a flat landing',()=>{
  const centre=w.city.buildings.find((b:Building)=>b.id===234448587)!
  const roof=roofTop(w,centre)
  assert.equal(deckOf(centre),undefined)
  assert.ok(roof.top-roof.eaves>=3.119)
})

test('district roof plant, hips and stepped halls are not flat landing decks',()=>{
  // Split canopy at Amstor, raised round cap at Sobornyi 111a and
  // Shkilna 7's raised slab all miss the generic deck elevation.
  for(const id of [113418389,300601889,52500968,420159663,402132689,420164323,309261931,195056875,87141213,22206015,154159415,
    154157904,99250334,91462310,725956111,385354803,300505633,195056869,195056695,195056699,
    195056858,195056859,195056866,195056867,195056868,195056870,195056698]){
    const block=w.city.buildings.find((b:Building)=>b.id===id)!
    assert.equal(deckOf(block),undefined,String(id))
  }
})

test('every roof the rule calls flat is drawn as a clear slab at that height',()=>{
  const ray=new Raycaster(),down=new Vector3(0,-1,0),solid=new MeshBasicMaterial({side:DoubleSide})
  const decks=w.city.buildings.filter((b:Building)=>deckOf(b)!==undefined&&middle(b,2.6))
  assert.ok(decks.length>6000,String(decks.length))
  // Keep the custom office in the sample even if city order changes.
  for(const b of decks.filter((b,i)=>i%3===0||b.id===93_000_041_661||(b.id<=-1126059470&&b.id>=-1126059481))){
    const deck=deckOf(b)!,group=buildBuildings([b],w.height,1,w.doors)
    group.updateMatrixWorld(true)
    group.traverse((o:InstanceType<typeof Mesh>)=>{if(o.isMesh)o.material=solid})
    const [x,z]=middle(b,2.6)!
    for(const [u,v] of [[0,0],[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]]){
      ray.set(new Vector3(x+u,deck+60,z+v),down)
      const top=ray.intersectObject(group,true)[0]?.point.y
      assert.ok(Math.abs(top-deck)<.12,b.id+': drawn '+top+', rule '+deck)
    }
    group.traverse((o:InstanceType<typeof Mesh>)=>o.geometry?.dispose())
  }
})
test('the player lands on a tower block, walks the roof without falling and flies off again',()=>{
  const craft=createCraft(w),p=new Player(w)
  p.craft=craft
  const pad=craft.markers().find((m:{kind:string})=>m.kind==='heli')
  const b=w.city.buildings.find((b:Building)=>roofTop(w,b).style.levels>=9&&deckOf(b)!==undefined&&(()=>{const c=middle(b,5);return c&&air.landing(...c,0,deckOf(b)!+3)})())!
  const [x,z]=middle(b,5)!,deck=deckOf(b)!
  p.x=pad.x+2;p.z=pad.z;p.y=w.height(p.x,p.z)
  assert.ok(craft.board(craft.nearby(p),p))
  Object.assign(craft.heli,{x,z,y:deck+12,yaw:0,rotor:1,landed:false})
  p.lift=-1
  for(let i=0;i<900&&!craft.heli.landed;i++)p.tick(1/30,0,0,false,false,false)
  assert.ok(craft.heli.landed)
  assert.equal(craft.heli.y,deck)
  assert.equal(craft.leave(p),undefined)
  assert.equal(p.y,deck)
  for(let i=0;i<2400;i++){
    if(i%200===0)p.yaw+=1.9
    p.tick(1/30,1,0,true,i%90<10,false)
    assert.ok(p.y>=deck-1e-6&&onDeck(b,p.x,p.z,.4),'left the roof')
  }
  assert.equal(p.toggle(),false)
  p.x=craft.heli.x+2.2;p.z=craft.heli.z;p.speed=p.side=0
  for(let i=0;i<60;i++)p.tick(1/30,0,0,false,false,false)
  assert.ok(craft.board(craft.nearby(p),p))
  assert.equal(p.roof,undefined)
  p.lift=1
  for(let i=0;i<300;i++)p.tick(1/30,0,0,false,false,false)
  assert.ok(craft.heli.y>deck+10)
  p.place(w.city.places[0])
  assert.ok(!p.roof&&Math.abs(p.y-w.ground(p.x,p.z))<.01)
})
test('cars stop for a helicopter left in the lane and pass once it is gone',()=>{
  const traffic=new Traffic(w,()=>false)
  const watch={x:80,z:-472,yaw:0,drive:false,belowStreet:true,y:0}
  traffic.reset(watch)
  for(let i=0;i<100;i++)traffic.frame(watch,.04)
  const c=traffic.cars.filter((c:{service?:unknown;speed:number;lane:{len:number};at:number})=>!c.service&&c.speed>3&&c.lane.len-c.at>45)[0]
  assert.ok(c,'no moving car')
  const x=c.x+c.u*24,z=c.z+c.v*24
  traffic.stands=[{x,z,r:1.8}]
  for(let i=0;i<400;i++){
    traffic.frame(watch,.04)
    assert.ok(Math.hypot(c.x-x,c.z-z)>2.2,'drove into it')
  }
  assert.ok(c.speed<.2)
  traffic.stands=[]
  const at=[c.x,c.z]
  for(let i=0;i<500;i++)traffic.frame(watch,.04)
  assert.ok(Math.hypot(c.x-at[0],c.z-at[1])>5)
})
