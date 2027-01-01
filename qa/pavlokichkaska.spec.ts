import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecourt,school46,withPavlokichkaska} from '../src/places/scenery/pavlokichkaskaPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {roofTop} from '../src/roofTops.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

const {world}=surveyWorld

test('the green school perimeter leaves the approach and a rear service gate open',()=>{
  assert.equal(withPavlokichkaska(world.city),world.city)
  const fence=world.city.details!.filter(r=>r.id.startsWith('campus/46/'))
  assert.equal(fence.length,2)
  assert.ok(fence.every(r=>r.material==='green'&&r.estimated))
  for(let d=.5;d<=23.5;d+=.25){
    for(const s of [-1,0,1])assert.ok(!world.wall(...forecourt(s,d),.32),s+','+d)
  }
  assert.ok(!world.wall(...forecourt(-2.5,-98),1.1))
  for(const [s,d] of [[-10,17.93],[10,18.13],[63,0],[-119,0],[10,-98],[0,-1]]){
    assert.ok(world.wall(...forecourt(s,d),.32),s+','+d)
  }
})

test('school 46 has one recessed street door and three classroom rows at every distance',async()=>{
  const {sample}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(block,lod,grade){
      const doors=[],leaves=[],canopies=[],rows=new Map(),box=Face.prototype.box,win=Face.prototype.roomWindow
      try{
        Face.prototype.box=function(x,y,w,h,d,t,c,...args){
          if(c===0x49463e&&h===2.48)doors.push([this.x+x*this.u,this.z+x*this.v])
          if(c===0x714837&&h===2.31)leaves.push(w)
          if(h===.16&&t===1.12)canopies.push({x,y,w})
          return box.call(this,x,y,w,h,d,t,c,...args)
        }
        Face.prototype.roomWindow=function(x,y,...args){
          if(Math.abs(this.length-44.5)<.1)rows.set(y,(rows.get(y)??0)+1)
          return win.call(this,x,y,...args)
        }
        const group=buildBuildings([block],grade,lod)
        group.traverse(o=>o.geometry?.dispose())
        return {doors,leaves,canopies,counts:[...rows.values()]}
      }finally{Face.prototype.box=box;Face.prototype.roomWindow=win}
    }`)
  const school=world.city.buildings.find(b=>b.id===school46)!
  assert.equal(school.levels,3)
  assert.deepEqual(school.entrances,[forecourt(0,0)])
  const grade=(x:number,z:number)=>world.ground(x,z)
  const base=school.p.reduce((sum,p)=>sum+grade(...p),0)/school.p.length
  for(const lod of [0,1,2]){
    const {doors,leaves,canopies,counts}=sample(school,lod,grade)
    assert.equal(leaves.length,2)
    assert.equal(canopies.length,1)
    const canopy=canopies[0]
    assert.ok(Math.abs(canopy.w/1.8-3.2)<.1)
    assert.ok(canopy.y>base+1.1+1.99) // clears the flanking ground-floor windows
    assert.equal(doors.length,1)
    assert.ok(Math.hypot(doors[0][0]-4045.725,doors[0][1]+4311.375)<.01)
    assert.deepEqual(counts,[12,12,12])
  }
})

test('the two-storey service building retains both shop openings without modern tenants',async()=>{
  const block=world.city.buildings.find(b=>b.id===82513218)!
  assert.equal(block.levels,2)
  assert.equal(block.material,'brick')
  assert.equal(block.shop,'dry_cleaning')
  const shops=surveyWorld.city.items.filter(i=>[13230285904,13230297701].includes(i.node!))
  assert.equal(shops.length,2)
  for(const shop of shops){
    const front=world.city.items.find(i=>i.p[0]===shop.p[0]&&i.p[1]===shop.p[1])
    assert.equal(front?.type,'frontage')
    assert.equal(front?.name,undefined)
  }
  const {sample}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(block,lod){
      const panes=[],labels=[],text=Face.prototype.text,pane=Face.prototype.pane
      try{
        Face.prototype.text=function(s){labels.push(s)}
        Face.prototype.pane=function(x,y,w,h,...args){
          panes.push([this.length,w,h])
          return pane.call(this,x,y,w,h,...args)
        }
        const group=buildBuildings([block],()=>0,lod)
        group.traverse(o=>o.geometry?.dispose())
        return {panes,labels}
      }finally{Face.prototype.text=text;Face.prototype.pane=pane}
    }`)
  for(const lod of [0,1,2]){
    const {panes,labels}=sample(block,lod)
    assert.deepEqual(labels,[])
    assert.equal(panes.filter(([l,w,h]:number[])=>l>34&&w>4&&h>2).length,5)
    assert.equal(panes.filter(([l,w]:number[])=>l>18&&l<19&&w>2).length,2)
    assert.equal(panes.filter(([l,w,h]:number[])=>l>34&&w<1&&h>2).length,4)
  }
})

test('Lassalia and Demokratychna yards keep their detached houses and unmeasured heights',()=>{
  const homes=[311086489,311086634,311086462,311086515,311086260,311086449,311086531,311086330]
  for(const id of homes){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.type,'house')
    assert.equal(b.levels,undefined)
    assert.equal(buildingStyle(b).levels,1,String(id))
  }
  for(const id of [311086620,311086765,311086577])assert.equal(world.city.buildings.find(b=>b.id===id)!.type,'yes')
  for(const [x,z] of [[2746,-4114],[2759,-4079],[2670,-4104],[2696,-4037]])assert.ok(!world.wall(x,z,.4))
})

test('future mapped facts on Lassalia take precedence over the estimate',()=>{
  const b=world.city.buildings.find(b=>b.id===311086634)!
  const house={...b,type:'yes',guess:undefined}
  const buildings=[{...house,levels:2},{...house,height:7},{...house,guess:2},{...house,type:'retail'}]
  // Isolate the sample from campus polygons that restore missing schools.
  const revised=withPavlokichkaska({...world.city,buildings,campuses:[]})
  assert.deepEqual(revised.buildings.map(v=>v.guess),[undefined,undefined,2,undefined])
  assert.equal(revised.buildings[3],buildings[3])
})

test('Nasosna 17 keeps both wings of the low canteen and the open forecourt',()=>{
  const b=world.city.buildings.find(b=>b.id===311086766)!
  const style=buildingStyle(b)
  assert.equal(style.levels,1)
  assert.ok(style.publicHall&&!style.domesticBalconies)
  assert.equal(b.p.length,8)
  const roof=roofTop(world,b)
  assert.ok(roof.top-roof.base<10&&roof.eaves-roof.base>4)
  for(const [x,z] of [[3947,-4457],[3940,-4475]])assert.ok(world.wall(x,z,.32))
  assert.ok(!world.wall(3949,-4440,1.1))
  const buildings=[{...b,type:'yes',levels:2,height:undefined}]
  assert.equal(withPavlokichkaska({...world.city,buildings,campuses:[]}).buildings,buildings)
})
