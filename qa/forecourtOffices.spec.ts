import assert from 'node:assert/strict'
import test from 'node:test'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {drawFuelForecourt} from '../src/fuelForecourt.ts'
import {Player} from '../src/motion.ts'
import {inArea} from '../src/planar.ts'
import {roofTop} from '../src/roofTops.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {bratska,khortytske,peremohy,portova,preobrazhenskoho,riverRoof,riverShop,withForecourtOffices} from '../src/places/scenery/forecourtOffices.ts'
import {peremohy74a,withPeremohy74a} from '../src/places/scenery/peremohy74a.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

const plans:[number,number,number,Point[][]][]=[
  [khortytske,khortytske,4,[[[-4,-2],[-4,29]],[[10,-2],[10,28]],[[-2,6.4],[10,6.4]]]],
  [bratska,224764725,2,[[[-6,1],[18,1]],[[-8,8.25],[21,8.55]]]],
  [peremohy,peremohy,3,[]],
  [peremohy74a,peremohy74a,2,[[[-4,1],[-4,25]]]],
  [preobrazhenskoho,preobrazhenskoho,3,[[[-2,9],[11,9]],[[-2,18.7],[11,18.7]]]],
  [riverShop,riverRoof,3,[[[0,-2],[36,-2]],[[0,-10],[36,-10]]]],
  [portova,213867037,2,[[[-4,-2],[20,-2]]]]
]
for(const [source,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  const {city}=world,details=[...world.cells.values()].flatMap(c=>c.details)
  for(const [office,id,count,lanes] of plans)test(source+' open canopy '+id+' has one solid cashier and no later tenant',()=>{
    assert.equal(withForecourtOffices(city),city)
    const [shop,...others]=city.buildings.filter(b=>b.id===office)
    assert.equal(others.length,0)
    assert.equal(shop.levels,1)
    assert.equal(visibleFronts(shop)?.size??0,0)
    const x=shop.p.reduce((s,p)=>s+p[0]/shop.p.length,0),z=shop.p.reduce((s,p)=>s+p[1]/shop.p.length,0)
    assert.ok(world.wall(x,z,.32))
    if(office===bratska){
      assert.equal(shop.name,'Авіас')
      assert.ok(!city.items.some(i=>i.node===2330779060))
      assert.ok(!city.buildings.some(b=>b.id===224764724))
    }
    if(office===khortytske)assert.equal(shop.name,undefined)
    const roofs=details.filter(d=>d.id==='fuel/'+id)
    assert.equal(roofs.length,1)
    const {angle,p,fixtures}=roofs[0].fuel!,c=Math.cos(angle),s=Math.sin(angle)
    assert.equal(fixtures.filter(f=>f.kind==='pump').length,count)
    for(const fixture of fixtures)assert.ok(world.wall(...fixture.p,.32))
    const at=([u,v]:Point):Point=>[p[0]+c*u-s*v,p[1]+s*u+c*v]
    for(const [a,b] of lanes)for(const [[x,z],[u,v]] of [[at(a),at(b)],[at(b),at(a)]]){
      const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
      const car=new Player(world)
      car.board(0)
      car.x=x;car.z=z;car.yaw=Math.atan2(dx,-dz);car.y=world.ground(x,z)
      const progress=()=>(car.x-x)*dx+(car.z-z)*dz
      for(let t=0;t<360&&progress()<length;t++){
        assert.ok(!world.wall(car.x,car.z,.32),'walking '+[car.x,car.z])
        assert.ok(world.near(car.x,car.z).areas.some(r=>r.use==='forecourt'&&inArea(car.x,car.z,r)),'paving '+[car.x,car.z])
        car.tick(1/60,1,0,false,false,false)
      }
      assert.ok(progress()>=length,'blocked on '+[a,b]+' at '+[car.x,car.z])
    }
  })

  test(source+' Peremohy 74 keeps the mapped bend, both approaches and the sidewalk open',()=>{
    const driver=new Player(world)
    for(const id of [162863286,763057100,763057099,1441597811,1441597812]){
      const road=city.roads.find(r=>r.id===id)!
      for(let i=1;i<road.p.length;i++){
        const a=road.p[i-1],b=road.p[i]
        for(const [[x,z],[u,v]] of [[a,b],[b,a]]){
          const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length,yaw=Math.atan2(dx,-dz)
          for(let t=0;t<=length;t+=.2){
            assert.ok(driver.free(x+dx*t,z+dz*t,road.type==='service',yaw),'obstruction on '+id+' at '+t)
          }
        }
      }
    }
    // Steer through the bend at about 18 km/h without resetting the car
    // between the straight sections of the service road.
    const p=city.roads.find(r=>r.id===763057100)!.p
    for(const [[x,z],[u,v],[a,b]] of [p,p.slice().reverse()]){
      const car=new Player(world)
      car.board(0)
      car.x=x;car.z=z;car.yaw=Math.atan2(u-x,z-v);car.y=world.ground(x,z)
      let turn=false
      const remaining=()=>Math.hypot(car.x-a,car.z-b)
      for(let t=0;t<600&&remaining()>.6;t++){
        assert.ok(world.near(car.x,car.z).areas.some(r=>r.use==='forecourt'&&inArea(car.x,car.z,r)))
        if(Math.hypot(car.x-u,car.z-v)<5)turn=true
        const delta=Math.atan2((turn?a:u)-car.x,car.z-(turn?b:v))-car.yaw
        const steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(delta),Math.cos(delta))*2.2))
        car.tick(1/60,car.speed<5?1:0,steer,false,false,false)
      }
      assert.ok(remaining()<=.6,'drive blocked at '+[car.x,car.z])
    }
  })

  function crossing([a,c]:Point[]){
    for(const [[x,z],[u,v]] of [[a,c],[c,a]]){
      const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
      const car=new Player(world)
      car.board(0)
      car.x=x;car.z=z;car.yaw=Math.atan2(dx,-dz);car.y=world.ground(x,z)
      const progress=()=>(car.x-x)*dx+(car.z-z)*dz
      for(let t=0;t<420&&progress()<length;t++)car.tick(1/60,1,0,false,false,false)
      assert.ok(progress()>=length,'lane blocked at '+[car.x,car.z])
    }
  }
  test(source+' Peremohy 74-А replaces the grocery kiosk and keeps the three service ways clear',()=>{
    assert.equal(withPeremohy74a(city),city)
    assert.ok(!details.some(d=>d.id==='osm/w'+peremohy74a))
    assert.equal(city.buildings.find(b=>b.id===peremohy74a)?.name,undefined)
    assert.equal(city.areas.filter(a=>a.id===-peremohy74a).length,1)
    const driver=new Player(world)
    for(const id of [162942167,763057094,763057093]){
      const path=city.roads.find(r=>r.id===id)!.p
      if(id===763057094)crossing(path)
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[a,b]=path[i],yaw=Math.atan2(a-x,z-b)
        const steps=Math.ceil(Math.hypot(a-x,b-z)*5)
        for(let j=0;j<=steps;j++){
          const u=x+(a-x)*j/steps,v=z+(b-z)*j/steps
          assert.ok(!world.wall(u,v,.32))
          for(const angle of [yaw,yaw+Math.PI])assert.ok(driver.free(u,v,true,angle),'blocked '+id+' at '+[u,v])
          if(id===763057094)assert.ok(world.near(u,v).areas.some(r=>r.use==='forecourt'&&inArea(u,v,r)))
        }
      }
    }
  })

  test(source+' southern riverside forecourt leaves the three access lanes clear',()=>{
    assert.ok(!city.buildings.some(o=>o.id===riverRoof))
    assert.equal(city.buildings.find(o=>o.id===riverShop)?.name,undefined)
    crossing(city.roads.find(r=>r.id===162965436)!.p.slice(-2))
    crossing(city.roads.find(r=>r.id===354023888)!.p.slice(0,2))
    crossing(city.roads.find(r=>r.id===354023890)!.p.slice(-2))
  })

  test(source+' Svitla cashier faces north and cars can cross the former wall from either side',()=>{
    const b=city.buildings.find(o=>o.id===preobrazhenskoho)!
    assert.equal(b.name,'Укрнафта')
    const [[ax,az],[bx,bz]]=b.p.slice(3,5)
    assert.ok(ax<bx&&Math.abs(az-bz)<.5)
    const doorX=ax*.71+bx*.29,doorZ=az*.71+bz*.29
    for(let d=.6;d<6;d+=.2)assert.ok(!world.wall(doorX,doorZ-d,.32))
    assert.ok(world.ground(doorX,doorZ-.6)-world.height(doorX,doorZ-.6)>.2)
    const line=city.roads.find(r=>r.id===782601948)!.p
    crossing(line.slice(2,4))
  })

  test(source+' Bratska keeps the whole mapped truck lane clear in both directions',()=>{
    const car=new Player(world),road=city.roads.find(r=>r.id===224764726)!
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[a,b]=road.p[i],yaw=Math.atan2(a-x,z-b)
      for(let j=0;j<=200;j++)for(const angle of [yaw,yaw+Math.PI])
        assert.ok(car.free(x+(a-x)*j/200,z+(b-z)*j/200,true,angle))
    }
  })
}

test('office meshes have no generic entry at any distance and both shared roofs meet the walls',()=>{
  const {world}=packedWorld
  for(const [office,id] of plans){
    const shop=world.city.buildings.find(b=>b.id===office)!,eaves=roofTop(world,shop).eaves
    const roof=world.city.details!.find(d=>d.id==='fuel/'+id)!.fuel!
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([shop],world.height,lod)
      assert.equal(mesh.userData.doors?.length??0,0)
      const panels:number[][]=[]
      drawFuelForecourt({block(){},shadow(){},lean:(...v:number[])=>panels.push(v)} as unknown as Parameters<typeof drawFuelForecourt>[0],roof,world.height,lod)
      if(office===peremohy74a){
        const [a,,,d]=shop.p
        let panes=0
        for(const m of mesh.children)if(m.isMesh&&m.material.name==='glass'){
          const p=m.geometry.attributes.position
          panes+=p.count/4
          for(let i=0;i<p.count;i++){
            const distance=Math.abs((p.getX(i)-a[0])*(d[1]-a[1])-(p.getZ(i)-a[1])*(d[0]-a[0]))/Math.hypot(d[0]-a[0],d[1]-a[1])
            assert.ok(distance<.1,'The window faces the pumps')
          }
        }
        assert.equal(panes,lod===2?0:4)
      }
      if(office===portova||office===peremohy){
        assert.equal(roof.integrated,true)
        const under=world.height(...roof.p)+roof.clearance!
        assert.ok(under<=eaves&&under>=eaves-.5)
      }
      if(office===khortytske){
        assert.ok(panels.length>=4)
        for(const [x,y,z,,h] of panels)assert.ok(y-h/2-world.height(x,z)>3.5)
        const [,y,,w,h,,,,roll]=panels.at(-1)!
        const under=y-w/2*Math.sin(roll)-h/2
        assert.ok(under<=eaves&&under>=eaves-.6)
      }
    }
  }
})

test('the west Bratska apron marker leads to the service lane in both modes',()=>{
  const {world}=packedWorld,player=new Player(world)
  for(const drive of [true,false]){
    const spot=arrivalSpot(world,[-6169,-3710],drive)
    assert.ok(spot)
    assert.equal(spot.edge?.r.id,224259728)
    assert.ok(player.free(spot.x,spot.z,drive,spot.yaw))
  }
})
