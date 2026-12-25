import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Vector3} from 'three'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {Waterway} from '../src/waterway.ts'
import {Airspace,ceiling,type Stick} from '../src/flight.ts'
import {createCraft} from '../src/craft.ts'
import {Stork,thermalsAround,updraught,warmth} from '../src/storkFlight.ts'
import {storkGeometry,storkRig} from '../src/storkModel.ts'
import {plumageTexels} from '../src/plumage.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const air=new Airspace(new Waterway(w)),still={f:0,s:0,up:0}
// The avenue by the opening spot.
const [hx,hz]=[80,-472]
function aloft(x=hx,z=hz,up=90,yaw=0){
  const b=new Stork(air)
  b.place(x,w.height(x,z)+up,z,yaw);b.sun=0
  b.tick(1/60,{...still,up:-.06})
  return b
}
const fly=(b:Stork,seconds:number,stick:Stick|((t:number)=>Stick),hz=60)=>{
  for(let i=0;i<seconds*hz;i++)b.tick(1/hz,typeof stick==='function'?stick(i/hz):stick)
  return b
}

test('the first strokes carry it over the lamp posts with no keys held',()=>{
  const b=new Stork(air)
  b.place(hx,w.height(hx,hz),hz,0);b.sun=0
  fly(b,4,still)
  assert.ok(!b.landed&&b.height>8,String(b.height))
})
test('it flies about the same at 20 and 120 frames a second',()=>{
  const plan=(t:number)=>({f:t<8?1:0,s:t<4?0:.4,up:t<3?1:0})
  const [a,b]=[20,120].map(hz=>fly(aloft(hx,-472,150),14,plan,hz))
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<4&&Math.abs(a.y-b.y)<1.5,[a.x-b.x,a.z-b.z,a.y-b.y].join())
})
test('gliding costs little height, flapping gains it, a dive gives speed that turns back into height',()=>{
  const b=aloft(hx,hz,150),y=b.y
  fly(b,20,still)
  assert.ok(b.y<y-4&&b.y>y-22&&b.kmh>34&&b.kmh<48,'glide '+(b.y-y)+' '+b.kmh)
  const from=b.y
  fly(b,10,{...still,up:1})
  assert.ok(b.y>from+24,'climb '+(b.y-from))
  const c=aloft(hx,hz,300)
  fly(c,9,{...still,up:-1})
  const bottom=c.y,quick=c.kmh
  assert.ok(quick>85&&quick<114,'dive '+quick)
  fly(c,6,{...still,up:1})
  assert.ok(c.y>bottom+28,'zoom '+(c.y-bottom))
})
test('the ceiling is soft and the map edge turns it back',()=>{
  assert.ok(fly(aloft(hx,hz,280),60,{...still,up:1}).y<=ceiling+3)
  const [l,t,r,b]=w.city.bounds
  for(const [x,z,yaw] of [[r-500,0,Math.PI/2],[l+500,0,-Math.PI/2],[0,t+500,0],[0,b-500,Math.PI]]){
    const s=fly(aloft(x,z,200,yaw),70,{...still,f:1})
    assert.ok(s.x>l+59&&s.x<r-59&&s.z>t+59&&s.z<b-59)
    assert.equal(s.hit,0)
  }
})
test('low flight across the city never enters a wall and never sticks to one',()=>{
  let n=1
  const random=()=>(n=n*16807%2147483647)/2147483647
  for(let k=0;k<30;k++){
    const b=aloft(-900+random()*2600,-1300+random()*2300,25,random()*6.28)
    let stick=still,slow=0
    for(let i=0;i<60*40;i++){
      if(i%90===0)stick={f:random()<.5?1:0,s:random()<.5?0:random()*2-1,up:random()<.35?-1:random()<.3?1:0}
      const {x,z}=b
      b.tick(1/60,stick)
      if(b.landed){slow=0;b.tick(1/60,{...still,up:1});continue}
      assert.ok(!air.probe(b.x,b.y,b.z,.3,.8).blocked,'inside at '+[b.x,b.y,b.z].map(Math.round))
      assert.ok(b.y>=w.height(b.x,b.z)-.05,'under ground')
      slow=Math.hypot(b.x-x,b.z-z)<.01&&stick.up>=0?slow+1:0
      assert.ok(slow<240,'stuck at '+[b.x,b.y,b.z].map(Math.round))
    }
  }
})
test('one press brings it down from anywhere: yards, water, roofs, the plant',()=>{
  let n=7,worst=0
  const random=()=>(n=n*16807%2147483647)/2147483647
  for(let k=0;k<60;k++){
    const x=-2400+random()*6000,z=-2600+random()*6000,b=aloft(x,z,20+random()*200,random()*6)
    b.descend()
    let t=0
    for(;t<200&&!b.landed;t+=1/60)b.tick(1/60,still)
    worst=Math.max(worst,t)
    assert.ok(b.landed,'still up at '+[x,z,b.y,b.x,b.z].map(Math.round))
    assert.ok(b.spot&&Math.abs(b.y-b.spot.y)<.05&&!w.wet(b.x,b.z,b.y))
  }
  console.log('slowest landing',worst.toFixed(0),'s')
  const street=aloft(hx,hz,40)
  street.descend();fly(street,40,still)
  const {edge,d}=w.street(street.x,street.z,false,true)
  assert.ok(street.landed&&(!edge||d>edge.r.w/2),'keeps off the carriageway')
  assert.ok(worst<150,'slowest '+worst)
})
test('it lands by hand on the ground and on a flat roof, and does not swim',()=>{
  const b=aloft(hx,hz,40)
  for(let i=0;i<60*40&&!b.landed;i++)b.tick(1/60,{...still,up:-1})
  assert.ok(b.landed)
  const river=fly(aloft(-700,1900,40),25,{...still,s:.6,up:-1})
  assert.ok(!river.landed&&river.above<3)
  let roof:{x:number;z:number;y:number}|undefined
  for(let x=-250;x<400&&!roof;x+=4)for(let z=-800;z<-150;z+=4){
    const l=air.foothold(x,z,200)
    if(l?.roof&&l.y-w.height(x,z)>12){roof={x,z,y:l.y};break}
  }
  assert.ok(roof)
  const r=aloft(roof.x,roof.z,roof.y-w.height(roof.x,roof.z)+12)
  r.descend();fly(r,40,still)
  assert.ok(r.landed)
})
test('warm air rises by day over dry land and lifts a circling bird',()=>{
  assert.equal(warmth(2,'Clear'),0);assert.equal(warmth(13,'Rain'),0)
  assert.ok(warmth(13,'Clear')===1&&warmth(13,'Overcast')<1)
  const list=thermalsAround(w,hx,hz,2)
  assert.ok(list.length>5&&list.every(c=>!w.wet(c.x,c.z)))
  const c=list[0]
  assert.ok(updraught(list,c.x,c.z,90,100)>2&&updraught(list,c.x,c.z,5,20)===0)
  const b=aloft(c.x-22,c.z,110);b.sun=1
  const y=b.y
  fly(b,25,{...still,s:.45})
  assert.ok(b.y>y+15,'rose '+(b.y-y))
})
test('the player turns into a stork on foot or on a roof and back into a person where it stands',()=>{
  const craft=createCraft(w),p=new Player(w)
  p.craft=craft
  p.place(w.city.places[0])
  p.drive=true
  assert.ok(!craft.takeWing(p),'not from behind the wheel')
  p.drive=false
  assert.ok(craft.takeWing(p)&&craft.active==='stork'&&craft.flying)
  for(let i=0;i<600;i++)p.tick(1/60,0,.2,false,false,false)
  assert.ok(p.y>w.height(p.x,p.z)+5)
  const cam=new PerspectiveCamera(62,16/9,.065,1580)
  assert.ok(craft.view(cam,p,1/60))
  const d=cam.position.distanceTo(new Vector3(p.x,p.y,p.z))
  assert.ok(d>2&&d<8,String(d))
  assert.equal(craft.leave(p),'air')
  for(let i=0;i<60*90&&!craft.stork.landed;i++)p.tick(1/60,0,0,false,false,false)
  assert.equal(craft.leave(p),undefined)
  assert.equal(craft.active,undefined)
  assert.ok(p.roof||p.free(p.x,p.z,false))
  assert.ok(craft.takeWing(p),'and up again')
  p.place(w.city.places[1])
  assert.equal(craft.active,undefined,'a jump on the map ends the flight')
})
test('the skeleton keeps its shape: two metres of wing, a metre and more tall, feet on the ground',()=>{
  const {bones,feathers,pose}=storkRig(),base={open:1,beat:0,effort:0,tuck:0,gear:0,step:0,pace:0,clatter:0,turn:0,soar:0,seconds:0}
  const wide=()=>Math.max(...feathers.map(b=>Math.abs(new Vector3(1,0,0).applyMatrix4(b.matrixWorld).z)))*2
  pose(base)
  const span=wide()
  assert.ok(span>1.85&&span<2.2,String(span))
  pose({...base,tuck:1});assert.ok(wide()<span*.85)
  for(const step of [0,1,2,3,4,5]){
    pose({...base,open:0,gear:1,step,pace:1.2})
    const y=bones.map(b=>b.matrixWorld.elements[13])
    assert.ok(Math.min(...y)>=-.02&&Math.min(...y)<.03&&Math.max(...y)>.84,String([Math.min(...y),Math.max(...y)]))
  }
  for(let i=0;i<60;i++){
    pose({...base,open:i/59,beat:i,effort:.7,gear:1-i/59,clatter:i/30})
    assert.ok(bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
  }
})
const storkBones=storkRig().bones.length
test('the plumage is sound: outward unit normals, whole weights, a light bird for the far flock',()=>{
  for(const [fine,most] of [[true,34000],[false,4500]] as const){
    const g=storkGeometry(fine),{position,normal,skinWeight,skinIndex}=g.attributes
    assert.ok(g.index!.count/3<most,String(g.index!.count/3))
    const n=new Vector3()
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-3,'normal '+i)
      assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-4&&skinIndex.getX(i)<storkBones)
      assert.ok(n.fromBufferAttribute(position,i).length()<1.2)
    }
  }
})
test('the feather picture has frayed edges above and a solid lower half',()=>{
  const size=128,data=plumageTexels(size),alpha=(x:number,y:number)=>data[(y*size+x)*4+3]
  assert.ok(alpha(20,15)>200,'a vane is whole at the shaft')
  assert.ok(alpha(62,34)<40,'a body feather is rounded')
  for(const y of [70,90,100,120])assert.ok(alpha(10,y)>200)
})
