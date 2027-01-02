import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {InstancedMesh,Matrix4} from 'three'
import {flashing,indicator,lampFits,lampSlots,reversing,trafficLamps} from '../src/trafficLamps.ts'
import {rainfall,snowfall} from '../src/wetness.ts'
import type {Motorist} from '../src/traffic.ts'

// Half body widths without mirrors and body lengths from the fitted models.
const half=[.85,.88,.82,.95,.88,.89,.945,.75,.7,.84,.855,.87,.965,.41,.9,.945],length=[4.19,4.02,3.72,4.25,4.13,4.09,4.5,3.77,3.33,4.24,4.31,4.46,4.92,2.022,4.784,4.928]

test('every traffic model and the ZAZ-965 and the Lanos and the VIP saloons have lenses on its own bumpers and wings', ()=>{
  assert.equal(lampFits.length,16)
  lampFits.forEach(({head,front,tail,back,stop,reverse},k)=>{
    for(const [x,y,z,w,h,round] of [head,front,...tail,back,...stop?[stop]:[],...reverse?[reverse]:[]]){
      assert.ok(Math.abs(x)<=length[k]/2+.02,`model ${k} lens ahead of the body at ${x}`)
      // Wrapped corner lenses sit back, 39 cm on the Aveo, 43 cm on the Audi. High stop lamps sit under the rear
      // glass or in the roof lip.
      assert.ok(Math.abs(x)>length[k]/2-(y>.95?1.2:.43),`model ${k} lens sunk into the body at ${x}`)
      assert.ok(z+w/2<=half[k]+.01,`model ${k} lens beyond the wing at ${z}`)
      assert.ok(y-h/2>.3&&y+h/2<1.4&&round>=2,`model ${k} lens at ${y}`)
    }
    assert.ok(head[0]>0&&front[0]>0&&back[0]<0&&tail.every(l=>l[0]<0),`model ${k} faces`)
    // Lamps of one side do not overlap the indicator or cross the centre.
    if(k===13)assert.deepEqual([head[2],tail[0][2]],[0,0])
    else assert.ok(head[2]-head[3]/2>.05&&tail[0][2]-tail[0][3]/2>.05,`model ${k} centre`)
    assert.ok(Math.abs(front[2]-head[2])>=(front[3]+head[3])/2-.005||Math.abs(front[1]-head[1])>=(front[4]+head[4])/2,`model ${k} front indicator`)
  })
})

test('raked lamps lean back with the wing on both sides', ()=>{
  const {head}=lampFits[2],[x,y,z,w,h]=head
  const staged:Matrix4[]=[]
  trafficLamps((geometry,material,parts)=>new InstancedMesh(geometry,material,parts),(_,m)=>staged.push(m.clone()))(new Matrix4(),2,0,false,0,false)
  const lenses=staged.filter(({elements:e})=>e[11]===0&&!e[7])
  assert.equal(lenses.length,2)
  for(const {elements:e} of lenses){
    const side=Math.sign(e[14]),at=(up:number,out:number)=>e[12]+e[4]*up+e[8]*out*side
    assert.ok(Math.abs(e[12]-x-.012)<1e-6&&Math.abs(e[13]-y)<1e-6&&Math.abs(e[14])-z<1e-6)
    assert.ok(Math.abs(e[5]-h)<1e-6&&Math.abs(e[10]-w)<1e-6)
    assert.ok(at(.5,0)<at(-.5,0)-.05,'top edge behind the bottom edge')
    assert.ok(at(0,.5)<at(0,-.5)-.03,'outer edge behind the inner edge')
  }
})

test('unlit glass and every halo fit the per-car lamp slots', ()=>{
  for(const {tail,stop,reverse} of lampFits){
    // Every lens is staged unlit too; halos: heads, tails, one indicator
    // side front and back, and the high stop lamp.
    const lenses=2*(3+tail.length)+(stop?1:0),halos=2+2*tail.length+2+(stop?1:0)
    const backing=reverse?4:0
    assert.ok(lenses+halos+backing<=lampSlots,`${lenses}+${halos} lamps for ${lampSlots} slots`)
  }
})

const lane=(u:number,v:number)=>({u,v,len:40})
const car=(exit:{u:number;v:number;len:number},at=30,curvature=0)=>({lane:lane(1,0),exit,at,u:1,v:0,curvature,seed:3} as unknown as Motorist)
// The traffic pose rotates about Y by the negative heading, as in vehiclePose.
const pose=new Matrix4().makeRotationY(0)

test('indicators follow the committed exit and the remaining curvature', ()=>{
  const left=indicator(car(lane(0,1)),pose),right=indicator(car(lane(0,-1)),pose)
  assert.notEqual(left,0);assert.equal(right,-left)
  assert.equal(indicator(car(lane(1,0)),pose),0,'straight on')
  assert.equal(indicator(car(lane(0,1),2),pose),0,'turn still far ahead')
  assert.equal(indicator(car(lane(1,0),2,.12),pose),left,'inside the corner')
  assert.equal(indicator(car(lane(1,0),2,.02),pose),0,'gentle bend')
})

test('indicators blink near 1.5 Hz with half duty', ()=>{
  const c=car(lane(0,1))
  let on=0,edges=0,last=flashing(c,0)
  for(let i=1;i<=6000;i++){
    const now=flashing(c,i/1000)
    on+=+now;if(now!==last)edges++
    last=now
  }
  assert.ok(Math.abs(on/6000-.5)<.02)
  assert.ok(edges>=17&&edges<=19,`${edges} edges in 6 s`)
})

test('the lamp shader has per-instance colour before the first vehicle is staged',()=>{
  const batches:InstancedMesh[]=[]
  trafficLamps((geometry,material,parts)=>{
    const batch=new InstancedMesh(geometry,material,parts)
    batch.count=0
    batches.push(batch)
    return batch
  },()=>assert.fail('warmup should not stage a vehicle'))
  assert.equal(batches.length,1)
  assert.equal(batches[0].count,0)
  assert.equal(batches[0].instanceColor?.count,lampSlots)
})

test('a car rolling back lights a white lamp on each side, and only then',()=>{
  const staged:{kind:number;halo:number;x:number;side:number;color:number[]}[]=[]
  const draw=trafficLamps((g,m,n)=>new InstancedMesh(g,m,n),(_,{elements:e},c)=>{
    if(e[11]===0&&e[12]<0)staged.push({kind:e[11],halo:e[7],x:e[12],side:Math.sign(e[14]),color:c.toArray()})
  })
  lampFits.forEach((fit,k)=>{
    for(const speed of [0,-.1,8]){
      draw(pose,k,0,false,0,false,false,reversing(speed))
      assert.equal(staged.length,0,`model ${k} at ${speed} m/s`)
    }
    draw(pose,k,0,false,0,false,false,reversing(-2))
    // By day too: a lens and a halo per side, bright and close to neutral.
    assert.equal(staged.length,fit.reverse?4:0,`model ${k}`)
    for(const side of fit.reverse?[-1,1]:[])assert.equal(staged.filter(l=>l.side===side).length,2)
    for(const {color:[r,,b]} of staged)assert.ok(r>1.5&&b>.8*r,`model ${k} colour`)
    staged.length=0
  })
  for(const k of [0,1,2,3,7,9,14,15])assert.ok(lampFits[k].reverse,`player model ${k}`)
})

test('precipitation lights the daytime headlights without adding brake or indicator halos',()=>{
  const halos:number[]=[]
  const draw=trafficLamps((g,m,n)=>new InstancedMesh(g,m,n),(_,matrix)=>{
    if(matrix.elements[7])halos.push(matrix.elements[11])
  })
  for(const drops of [rainfall,snowfall]){
    try{
      drops.value=1
      draw(pose,0,0,false,0,false)
      assert.deepEqual(halos,[0,0])
    }finally{drops.value=0}
    halos.length=0
    draw(pose,0,0,false,0,false)
    assert.deepEqual(halos,[])
  }
})

test('a halo adds nothing at its rim, also where the screen is tone mapped per material',()=>{
  const source=readFileSync(new URL('../src/trafficLamps.ts',import.meta.url),'utf8')
  const glow=(r:number)=>(.08*Math.exp(-5*r)+.6*Math.exp(-30*r))*(1-r)**2
  assert.match(source,/\(\.08\*exp\(-5\.\*r\)\+\.6\*exp\(-30\.\*r\)\)\*\(1\.-r\)\*\(1\.-r\)/)
  assert.equal(glow(1),0)
  assert.ok(glow(.9)<2e-5&&glow(.02)>.3)
  // The low preset lifts black a little. Without this the lift drew a disc.
  assert.match(source,/#ifdef TONE_MAPPING[\s\S]{0,200}-toneMapping\(vec3\(0\.\)\)/)
})
