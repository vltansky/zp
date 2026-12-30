// Own process: src/season.ts reads the address once, while loading.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

Object.assign(globalThis,{location:{search:'?qa&season=winter'}})
const {SnowTrail,snowTrail,trailSpan,refill}=await import('../src/snowTrail.ts')
const {roundSkin}=await import('../src/snowdrifts.ts')
const {snowPlough}=await import('../src/winterStreet.ts')
const {settleWetness}=await import('../src/wetness.ts')
type Player=import('../src/motion.ts').Player

test('a stroke presses its floor, leaves a lip and touches nothing else',()=>{
  const t=new SnowTrail()
  t.follow(1000,-700)
  t.stroke(1000,-700,1002,-700,.25,.9,.8)
  assert.ok(t.pressed(1001,-700)>.85)
  assert.equal(t.pressed(1001,-699),0)
  assert.ok(t.data.some((v,i)=>i%2===1&&v>100),'a lip beside it')
  assert.ok(t.marked(1001,-700,1)&&!t.marked(1012,-700,1))
})

test('the window keeps a trail in place while the player moves and wipes what falls out',()=>{
  const t=new SnowTrail()
  t.follow(0,0)
  t.stroke(1,1,1,2,.25,.9,.8)
  for(const x of [3,9,14]){t.follow(x,0);assert.ok(t.pressed(1,1.5)>.85,`at ${x}`)}
  t.follow(trailSpan*.9,0)
  assert.equal(t.pressed(1,1.5),0)
  assert.ok(t.data.every(v=>v===0),'the old place holds no ghost of it')
  // A jump across the city starts clean.
  t.stroke(trailSpan*.9,1,trailSpan*.9,2,.25,.9,.8)
  t.follow(-4000,3000)
  assert.ok(t.data.every(v=>v===0))
})

test('only the changed rectangles are uploaded, also across the edge of the map',()=>{
  const t=new SnowTrail(),sent:number[]=[]
  const card={copyTextureToTexture:(_a:unknown,_b:unknown,b:T.Box2)=>{
    assert.ok(b.min.x>=0&&b.min.y>=0&&b.max.x<=t.texture.image.width&&b.max.y<=t.texture.image.height)
    sent.push((b.max.x-b.min.x)*(b.max.y-b.min.y))
  }} as unknown as T.WebGLRenderer
  t.follow(0,0);t.flush(card)
  assert.equal(sent.length,0)
  t.stroke(-.3,-.3,.3,.3,.1,.9,.6);t.flush(card)
  assert.ok(sent.length>0&&sent.reduce((a,b)=>a+b)<1500,`${sent} texels`)
  sent.length=0;t.flush(card)
  assert.equal(sent.length,0,'a still scene sends nothing')
})

test('trails stay in clear frost and fill up while it snows',()=>{
  const t=new SnowTrail()
  t.follow(0,0);t.stroke(0,0,1,0,.25,.9,.8)
  settleWetness('Clear')
  for(let i=0;i<refill;i++)t.settle(1)
  assert.ok(t.pressed(.5,0)>.85)
  settleWetness('Rain')
  const run=(s:number)=>{for(let i=0;i<s*30;i++)t.settle(1/30)}
  run(refill/3)
  assert.ok(t.pressed(.5,0)<.7&&t.pressed(.5,0)>.4,String(t.pressed(.5,0)))
  run(refill)
  assert.ok(t.data.every(v=>v===0))
  settleWetness('Clear')
})

test('a walker trenches a drift behind them, a car flattens its whole width, and roofs of rooms stay clean',()=>{
  const plough=snowPlough(()=>0)
  const p={x:0,y:0,z:0,yaw:0,speed:0,vertical:0,model:0,drive:false,drift:()=>.8,world:{wet:()=>false}} as unknown as Player
  const go=(metres:number)=>{for(let d=0;d<metres;d+=.05){p.z-=.05;snowTrail.follow(p.x,p.z);plough(p)}}
  go(4)
  assert.ok(snowTrail.pressed(0,-2)>.8)
  assert.ok(snowTrail.pressed(0,p.z)<.3,'the snow ahead still slows the walker')
  p.drive=true;p.x=8;p.z=0;p.speed=5;go(8)
  for(const across of [-.6,0,.6])assert.ok(snowTrail.pressed(8+across,-3)>.8,`${across} m across the car`)
  p.inClub=true as never;p.x=-8;p.z=0;go(5)
  assert.equal(snowTrail.pressed(-8,-2),0)
})

test('the fine skin of a drift keeps the corners and the buried hem of the coarse one',()=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,-.08,0, 0,1,1, 1,1,0],3))
  g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0, 0,.8,.6, .6,.8,0],3))
  g.setAttribute('color',new T.Float32BufferAttribute([1,1,1,1,1,1,1,1,1],3))
  g.setAttribute('rise',new T.Float32BufferAttribute([0,1,1],1))
  const skin=roundSkin(g,[0,1,2],4),p=skin.getAttribute('position')
  assert.equal(skin.index!.count,3*16)
  const has=(x:number,y:number,z:number)=>Array.from({length:p.count}).some((_,i)=>Math.hypot(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z)<1e-6)
  assert.ok(has(0,-.08,0)&&has(0,1,1)&&has(1,1,0))
  // Between two tops that lean apart the skin bulges above the flat edge.
  assert.ok(Array.from({length:p.count}).some((_,i)=>p.getY(i)>1.02))
})
