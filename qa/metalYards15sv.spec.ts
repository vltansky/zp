import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {distance,inside,inArea,isDrive,nearest,World} from '../src/geography.ts'
import {metalYards15svDivider,metalYards15svShade} from '../src/metalYards15sv.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {nearStem} from '../src/stemClearance.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {Player} from '../src/motion.ts'
import type {City,Point,Road} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
const player=new Player(world)
const node:[number,number]=[465.28,-336.94]

function sample(road:Road,visit:(p:Point,yaw:number)=>void){
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],[u,v]=road.p[i],n=Math.ceil(Math.hypot(u-x,v-z)/.5)
    const yaw=Math.atan2(u-x,z-v)
    for(let k=0;k<=n;k++)visit([x+(u-x)*k/n,z+(v-z)*k/n],yaw)
  }
}

test('the 2011 play site retains its map node and all four estimated units',()=>{
  const site=world.city.details?.find(d=>d.id==='osm/n1296167632')
  assert.ok(site?.estimated)
  assert.ok(inArea(...node,{type:'playground',p:site.p}))
  assert.deepEqual(site.play?.map(unit=>unit.kind),['tower','swing','roundabout','sandpit'])
  for(const unit of site.play!){
    assert.ok(inArea(unit.x,unit.z,{type:'playground',p:site.p}))
    assert.ok(!player.free(unit.x,unit.z,false),unit.kind)
  }
  assert.ok(player.free(...node,false))
})

test('both traced footpaths join the existing drives and stay clear across their bends',()=>{
  for(const [id,anchor] of [[-1296167632,113282483],[-680080215,90815149]]){
    const path=world.city.roads.find(r=>r.id===id)
    const lane=world.city.roads.find(r=>r.id===anchor)!
    assert.ok(path, String(id))
    assert.ok(!isDrive(path))
    assert.ok(lane.p.slice(1).some((b,i)=>distance(path.p[0],nearest(...path.p[0],lane.p[i],b))<.15))
    sample(path,([x,z],yaw)=>{
      for(const side of [-path.w/2,0,path.w/2]){
        const p:Point=[x+side*Math.cos(yaw),z+side*Math.sin(yaw)]
        assert.ok(player.free(...p,false),p.join(', '))
      }
    })
  }
  const access=world.city.roads.find(r=>r.id===-1296167632)!
  const site=world.city.details!.find(d=>d.id==='osm/n1296167632')!
  const entry=access.p.at(-1)!
  assert.ok(inArea(...entry,{type:'playground',p:site.p}))
  for(const unit of site.play!)assert.ok(distance(entry,[unit.x,unit.z])>3,unit.kind)
})

test('courtyard changes keep all mapped service lines and both directions passable',()=>{
  for(const id of [90815149,90815169,117691354,799673468,113282483,114421639,114421640,516078213,516078214,113560156,521359554,521359556]){
    const road=world.city.roads.find(r=>r.id===id)!
    assert.deepEqual(road,city.roads.find(r=>r.id===id))
    sample(road,(p,yaw)=>{
      for(const heading of [yaw,yaw+Math.PI]) assert.ok(player.free(...p,true,heading,true),id+' '+p.join(', '))
    })
  }
})


test('the play-yard shade avoids the equipment and the courtyard divider stays clear on both pages',()=>{
  const {p:tree}=metalYards15svShade
  const playground=world.city.details!.find(d=>d.id==='osm/n1296167632')!
  assert.ok(!inside(...tree,playground.p))
  assert.ok(!nearStem(world,...tree,4.5))
  const obstacle=buildLandmarkObstacles(world.city)
  assert.ok(obstacle(...tree,.32))
  const path=world.city.roads.find(r=>r.id===-1296167632)!
  sample(path,point=>assert.ok(!obstacle(...point,.32)))
  const divider=[...metalYards15svDivider({i:2,j:-3}),...metalYards15svDivider({i:3,j:-3})]
  assert.equal(divider.length,3)
  for(const patch of divider){
    const [x,z]=patch
    const cell=world.near(x,z)
    const {walks,margins}=pavement(world,cell)
    assert.ok(metalYards15svDivider(cell).includes(patch))
    assert.ok(!onPaving(walks,x,z)&&!onPaving(margins,x,z))
    assert.ok(player.free(x,z,false))
    assert.ok(distance([x,z],[389,-361.5])>4.5)
  }
})
