import {buildBuildings} from './passageGeometry.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {inArea} from '../src/geography.ts'
import {withPumpIslands} from '../src/places/scenery/pumpIslands.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

// Reference service ways and the offset of each through lane from the
// first short edge of the roof. Test the map line as well as parallel bays.
const lanes:[number,number,number,number[],number?][]=[
  [354356649,859473694,4,[5.5,12,18.5],354356649],
  [162941909,763057092,4,[6,13,19],-1747386750],
  [224769027,883340119,4,[5,10.2,17],224768807],
  [224766771,760133993,2,[8]],
  [109373803,214194120,2,[13.6],109373803],
  [355160902,355160880,4,[5.8,12,18.2],355160902],
  [113418402,763042125,2,[8],113418402],
  [113418405,113453642,3,[4.4,11.5,18],113418405]
]
for(const [source,{world}] of [['survey',surveyWorld],['packed',packedWorld]] as const){
  const {city}=world,driver=new Player(world)
  const details=[...world.cells.values()].flatMap(c=>c.details)
  for(const [id,road,count,aisles,office] of lanes)test(source+' pump islands '+id+' leave room for cars and pedestrians',()=>{
    assert.equal(withPumpIslands(city),city)
    const roofs=details.filter(d=>d.id==='fuel/'+id)
    assert.equal(roofs.length,1)
    const {p:[x,z],width,angle,fixtures}=roofs[0].fuel!
    assert.equal(fixtures.length,count)
    for(const f of fixtures)assert.ok(world.wall(...f.p,.28))
    if(office){
      const b=city.buildings.find(b=>b.id===office)!
      assert.equal(b.levels,1)
      const [[x,z],,[u,v]]=b.p
      assert.ok(world.wall((x+u)/2,(z+v)/2,.3))
    }
    const line=city.roads.find(r=>r.id===road)!
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=1;i<line.p.length;i++){
      const [a,b]=line.p[i-1],[u,v]=line.p[i],yaw=Math.atan2(u-a,b-v)
      for(let k=0;k<=100;k++){
        const j=a+(u-a)*k/100,h=b+(v-b)*k/100
        if(Math.hypot(j-x,h-z)<28)assert.ok(driver.free(j,h,true,yaw),'road '+[j,h])
      }
    }
    for(const d of aisles)for(let t=-2;t<=width+2;t+=.25){
      const u=x+c*t-s*d,v=z+s*t+c*d
      assert.ok(world.near(u,v).areas.some(a=>a.use==='forecourt'&&inArea(u,v,a)),'paving '+[t,d])
      assert.ok(!world.wall(u,v,.32),'walking '+[t,d])
      for(const yaw of [angle+Math.PI/2,angle-Math.PI/2])
        assert.ok(driver.free(u,v,true,yaw),'car '+[t,d,u,v])
    }
  })
}

// The central segment of every one of these lanes was entirely inside a
// solid building. Drive beyond both mapped ends with the normal car model.
for(const [id,road] of [[355160902,355160880],[113418402,763042125],[113418405,113453642]]){
  test('cross the old building '+id+' under power in both directions',()=>{
    const {world}=packedWorld,city=world.city
    const [a,b]=city.roads.find(r=>r.id===road)!.p
    for(const [[x,z],[u,v]] of [[a,b],[b,a]]){
      const length=Math.hypot(u-x,v-z),c=(u-x)/length,s=(v-z)/length
      const player=new Player(world)
      player.board(0)
      player.x=x-3*c;player.z=z-3*s;player.yaw=Math.atan2(c,-s)
      player.y=world.ground(player.x,player.z)
      const progress=()=>(player.x-x)*c+(player.z-z)*s
      for(let t=0;t<300&&progress()<length+3;t++){
        assert.ok(world.near(player.x,player.z).areas.some(a=>a.use==='forecourt'&&inArea(player.x,player.z,a)))
        player.tick(1/60,1,0,false,false,false)
      }
      assert.ok(progress()>=length+3,'obstruction on '+road+' at '+[player.x,player.z])
    }
  })
}

test('the riverfront cashier has a four-pane window facing the canopy',()=>{
  const w=packedWorld.world,b=w.city.buildings.find(b=>b.id===355160902)!
  const [x,z]=b.p[2],[a,c]=b.p[1],len=Math.hypot(a-x,c-z)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod)
    let panes=0
    mesh.traverse(o=>{
      if(!('geometry' in o)||o.material.name!=='glass')return
      const p=o.geometry.getAttribute('position')
      panes+=p.count/4
      for(let i=0;i<p.count;i++)
        assert.ok(Math.abs((p.getX(i)-x)*(c-z)-(p.getZ(i)-z)*(a-x))<.11*len)
    })
    assert.equal(panes,lod===2?0:4)
  }
})
