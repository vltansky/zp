import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3,type InstancedMesh} from 'three'
import {birdShape,shapes,type Species} from '../src/birdModel.ts'
import {birdPlan,footing,houseAt} from '../src/birdPlan.ts'
import {Flock,personReach,Soarers,trafficThreat} from '../src/birdFlight.ts'
import {Birds} from '../src/birds.ts'

const {world:w}=packedWorld
const plan=birdPlan(w),all=[...w.cells.values()].flatMap(c=>plan.perchesIn(c.i,c.j))
const step=1/30
const sample=<T>(list:T[],n:number)=>list.filter((_,i)=>i%Math.ceil(list.length/n)===0)

test('a moving car scatters pigeons ahead without scaring a flock on the opposite pavement',()=>{
  const p=all.find(p=>p.species==='pigeon'&&p.count>=13)!,f=new Flock(w,p,()=>true)
  const car={x:p.x-10,z:p.z,u:1,v:0,speed:14}
  assert.equal(trafficThreat({...car,u:-1},p.x,p.z),undefined)
  assert.equal(trafficThreat({...car,speed:0},p.x,p.z),undefined)
  const passing=trafficThreat({...car,z:p.z+7},p.x,p.z)!
  f.frame(step,step,[passing])
  assert.equal(f.mode,'ground')
  f.frame(step,step*2,[trafficThreat(car,p.x,p.z)!])
  assert.equal(f.mode,'air')
})

test('every bird stands on its feet, reaches the ground with its beak and has the wingspan of its species',()=>{
  // Field-guide ranges in metres.
  const spans:Record<Species,[number,number]>={pigeon:[.6,.72],crow:[.84,1.05],gull:[.94,1.1],swift:[.38,.48]}
  for(const species of Object.keys(shapes) as Species[]){
    const g=birdShape(species),low=(name:string)=>{
      const a=g.getAttribute(name);let y=Infinity
      for(let i=0;i<a.count;i++)y=Math.min(y,a.getY(i))
      return y
    }
    g.computeBoundingBox()
    const span=g.boundingBox!.max.z-g.boundingBox!.min.z,[least,most]=spans[species]
    assert.ok(span>=least&&span<=most,species+' spans '+span.toFixed(2)+' m')
    if(species==='swift')continue
    assert.ok(Math.abs(low('standing'))<.006,species+' stands at '+low('standing'))
    assert.ok(low('pecking')>-.02&&low('pecking')<.006,species+' pecks at '+low('pecking'))
    assert.ok(birdShape(species,'far').index!.count<g.index!.count/4)
  }
})

test('flocks stand on open level ground and each main square has one',()=>{
  assert.ok(all.length>1500)
  for(const p of all)assert.ok(footing(w,p.x,p.z,1.4)&&!w.wet(p.x,p.z),`${p.species} at ${p.x},${p.z}`)
  for(const id of ['festival','bulvar','circus','station','dovzhenko','rainbow']){
    const {p:[x,z]}=w.city.places.find(p=>p.id===id)!
    assert.ok(all.some(p=>p.species==='pigeon'&&p.count>=13&&Math.hypot(p.x-x,p.z-z)<30),id)
  }
})

test('gulls keep to the Dnipro, clear of its bridges, and fly above the water',()=>{
  const lofts=plan.loftsNear('gull',-900,1500,4000)
  assert.ok(lofts.length>40)
  for(const l of lofts){
    assert.ok(w.near(l.x,l.z).water.some(hit=>hit(l.x,l.z)),`${l.x},${l.z}`)
    const s=new Soarers(l)
    for(let t=0;t<40;t+=.5){s.frame(.5);for(const b of s.birds)assert.ok(b.y>l.y+1.5)}
  }
  assert.equal(plan.loftsNear('gull',1842,491,400).length,0)
})

test('pigeons stay by a person who stands still, leave a runner, and settle again',()=>{
  const p=all.find(p=>p.species==='pigeon'&&p.count>=13)!,f=new Flock(w,p,()=>true)
  let t=0
  const run=(seconds:number,threats:Parameters<Flock['frame']>[2])=>{for(const end=t+seconds;t<end;t+=step)f.frame(step,t,threats)}
  run(3,[{x:p.x+4.5,z:p.z,reach:personReach(0)}])
  assert.equal(f.mode,'ground')
  run(1.2,[{x:p.x+4.5,z:p.z,reach:personReach(5)}])
  assert.equal(f.mode,'air')
  assert.ok(f.birds.every(b=>b.mode==='air'&&b.open>.5))
  // While somebody stands on their patch they keep circling.
  run(40,[{x:p.x,z:p.z,reach:personReach(0)}])
  assert.equal(f.mode,'air')
  run(60,[])
  assert.equal(f.mode,'ground')
  for(const b of f.birds)assert.ok(Math.hypot(b.x-p.x,b.z-p.z)<5&&Math.abs(b.y-w.ground(b.x,b.z))<.02)
})

test('a frightened flock clears the houses and comes back everywhere in the city',()=>{
  let inside=0,frames=0
  for(const p of sample(all,40)){
    const f=new Flock(w,p,()=>true);let t=0
    f.startle({x:p.x+3,z:p.z})
    for(;f.airborne&&t<120;t+=step){
      f.frame(step,t,[])
      for(const b of f.birds)if(b.mode==='air'){
        frames++
        if(houseAt(w,b.x,b.z,b.y+1.3,0))inside++
        assert.ok(b.y>w.height(b.x,b.z)-.05)
      }
    }
    assert.equal(f.mode,'ground',`${p.species} at ${p.x},${p.z} never landed`)
  }
  assert.ok(inside<frames*.01,`${inside} of ${frames} inside a house`)
})

test('birds arrive out of close view, sleep at night and stay within their budget',()=>{
  const cam=new PerspectiveCamera(62,1.6,.1,2000),{p:[x,z]}=w.city.places.find(p=>p.id==='bulvar')!
  const player={x,z,y:w.height(x,z),speed:0,side:0,drive:false,belowStreet:false}
  for(const mobile of [false,true]){
    const birds=new Birds(w,()=>false,mobile),sky={hour:14,weather:'Clear'}
    const at=(u:number,v:number)=>{cam.position.set(u,w.height(u,v)+1.7,v);cam.updateMatrixWorld();player.x=u;player.z=v;birds.frame(step,cam,player,[],[],sky)}
    at(x,z)
    assert.ok(birds.flocks.size>=2)
    const place=new Matrix4(),spot=new Vector3()
    for(const mesh of birds.group.children as InstancedMesh[])for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,place)
      assert.ok(mesh.boundingSphere!.distanceToPoint(spot.setFromMatrixPosition(place))<-.5,'culled with a bird in view')
    }
    for(let i=0;i<600;i++){
      const before=new Set(birds.flocks.values())
      at(x+i*.4,z+i*.2)
      for(const f of birds.flocks.values())if(!before.has(f))
        assert.ok(Math.hypot(f.perch.x-player.x,f.perch.z-player.z)>(mobile?34:60))
      let count=0
      for(const f of birds.flocks.values())count+=f.birds.length
      assert.ok(count<=(mobile?40:82),count+' birds on the ground')
    }
    sky.hour=23;at(x,z)
    assert.equal(birds.flocks.size+birds.soarers.size,0)
    assert.ok(birds.group.children.every(m=>!m.visible))
  }
})
