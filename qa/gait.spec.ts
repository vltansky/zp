import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {AnimationClip,AnimationMixer,Object3D,Vector3,type MeshBasicMaterial,type SkinnedMesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {blendGait,gaitFor,type Gait} from '../src/gaitBlend.ts'
import {naturalStride,runLength,runPeriod,strides} from '../src/stride.ts'

async function rig(){
  // Same private texture-free copy as the stride suite.
  const file=readFileSync('assets/sam-pedestrian.glb')
  const end=20+file.readUInt32LE(12)
  const g=JSON.parse(file.subarray(20,end).toString())
  g.materials=g.materials.map((m:{name:string})=>({name:m.name}))
  file.fill(32,20,end)
  Buffer.from(JSON.stringify(g)).copy(file,20)
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
  const clips=naturalStride(scene,animations)
  const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3())
  return {scene,clips,joint,mixer:new AnimationMixer(scene)}
}

// Signed offset of the middle joint from the line through its neighbours,
// measured along the front of the limb in its own plane.
function hinge(a:Vector3,b:Vector3,c:Vector3){
  const u=b.clone().sub(a).normalize(),f=c.clone().sub(b)
  // The side a limb folds towards turns with it: an arm thrown back folds down.
  const front=new Vector3(0,u.z,-u.y),forward=front.addScaledVector(u,-front.dot(u)).normalize()
  return {flex:u.angleTo(f)*180/Math.PI,side:f.addScaledVector(u,-f.dot(u)).dot(forward)}
}

test('knees and elbows only fold the anatomical way in every gait',async()=>{
  const {clips,joint,mixer}=await rig()
  for(const name of ['Idle','Walk','WalkRegular','WalkEasy','Run']){
    const clip=clips.find(c=>c.name===name)!
    mixer.stopAllAction()
    mixer.clipAction(clip).play()
    const elbows:number[]=[]
    for(let i=0;i<64;i++){
      mixer.setTime(i/64*clip.duration)
      for(const s of ['l','r']){
        const knee=hinge(joint('thigh_'+s),joint('calf_'+s),joint('foot_'+s))
        assert.ok(knee.flex>=2&&knee.flex<135,`${name} knee ${s} ${knee.flex} at ${i}`)
        // A flexing knee carries the shin behind the thigh line.
        assert.ok(knee.side<0,`${name} knee ${s} bends backwards at ${i}`)
        const elbow=hinge(joint('upperarm_'+s),joint('lowerarm_'+s),joint('hand_'+s))
        assert.ok(elbow.flex>8&&elbow.flex<118,`${name} elbow ${s} ${elbow.flex} at ${i}`)
        assert.ok(elbow.side>0,`${name} elbow ${s} bends backwards at ${i}`)
        elbows.push(elbow.flex)
      }
    }
    if(name==='Run')assert.ok(Math.min(...elbows)>35&&Math.max(...elbows)>95,'a runner folds the elbow in front and opens it behind')
  }
})

test('the run lands under the knee, absorbs at mid-stance and leaves the ground between steps',async()=>{
  const {scene,clips,joint,mixer}=await rig()
  const clip=clips.find(c=>c.name==='Run')!
  assert.ok(Math.abs(clip.duration-runPeriod)<1e-6)
  mixer.clipAction(clip).play()
  const shoe=scene.getObjectsByProperty('isSkinnedMesh',true).find(o=>
    ((o as SkinnedMesh).material as MeshBasicMaterial).name.endsWith('shoes01')) as SkinnedMesh
  const bind=shoe.geometry.attributes.position
  const sole=Array.from({length:bind.count},(_,i)=>i).filter(i=>bind.getY(i)<.016)
  const right=sole.filter(i=>bind.getX(i)<0)
  const n=100,pelvis:number[]=[],head:number[]=[],flat:Vector3[]=[],roll:Vector3[]=[]
  let arms=0,legs=0,sum=0,flight=0
  const swing:{reach:number,flex:number}[]=[]
  for(let i=0;i<n;i++){
    const t=i/n
    mixer.setTime(t*clip.duration)
    scene.updateMatrixWorld(true)
    const at=(j:number)=>shoe.localToWorld(shoe.getVertexPosition(j,new Vector3()))
    const low=(ids:number[])=>Math.min(...ids.map(j=>at(j).y))
    assert.ok(low(sole)>-.003,'sole below the pavement at '+i)
    pelvis.push(joint('pelvis').y)
    head.push(joint('head').y)
    // The right shoe owns phase 0 to 0.26. Its contact holds still while
    // the root travels, first under the flat sole, then under the toe.
    const contact=right.map(at).reduce((a,b)=>b.y<a.y?b:a)
    contact.z+=runLength*t
    if(t>=.05&&t<=.1)flat.push(contact)
    if(t>=.16&&t<=.25)roll.push(contact)
    if(t<.25)assert.ok(low(right)<.012,'stance shoe left the ground at '+i)
    if(low(sole)>.02)flight++
    const hand=joint('hand_l').z-joint('hand_r').z,foot=joint('foot_l').z-joint('foot_r').z
    arms+=hand**2;legs+=foot**2;sum+=hand*foot
    // Loosely closed hands, not flat palms chopping forward.
    for(const s of ['l','r'])assert.ok(joint('hand_'+s).distanceTo(joint('middle_03_'+s))<.16,'open hand at '+i)
    swing.push({reach:joint('hand_l').z-joint('upperarm_l').z,flex:hinge(joint('upperarm_l'),joint('lowerarm_l'),joint('hand_l')).flex})
  }
  // The elbow folds as the hand rises in front and opens behind the hip.
  swing.sort((a,b)=>a.reach-b.reach)
  assert.ok(swing.at(-1)!.flex>swing[0].flex+12,'forward swing should fold the elbow more')
  assert.ok(swing[0].reach<0,'rear hand should swing back past the shoulder')
  // The lowest vertex may hop across the width of the sole. Compare its
  // travel along the path and its height only.
  for(const points of [flat,roll])assert.ok(points.every(p=>Math.abs(p.z-points[0].z)<.008&&Math.abs(p.y-points[0].y)<.01),'stance shoe skates')
  assert.ok(flight>=20&&flight<=50,'flight frames '+flight)
  assert.ok(sum/Math.sqrt(arms*legs)<-.6,'arms swing with the same-side leg')
  // Mid-stance at 0.13 and mid-flight at 0.38 of each half cycle.
  const low=pelvis.indexOf(Math.min(...pelvis.slice(0,50))),high=pelvis.indexOf(Math.max(...pelvis.slice(0,50)))
  assert.ok(low>=8&&low<=18,'pelvis lowest at '+low)
  assert.ok(high>=32&&high<=44,'pelvis highest at '+high)
  const bob=Math.max(...head)-Math.min(...head)
  assert.ok(bob>.035&&bob<.09,'head bob '+bob)
})

test('the run is continuous through touchdown, toe-off and the loop seam, and both steps are alike',async()=>{
  const {clips,joint,mixer}=await rig()
  const clip=clips.find(c=>c.name==='Run')!,n=480
  mixer.clipAction(clip).play()
  const at=(i:number,name:string)=>{mixer.setTime(i%n/n*clip.duration);return joint(name)}
  for(const name of ['foot_l','foot_r','hand_l','hand_r','head']){
    let last=at(0,name)
    for(let i=1;i<=n;i++){
      const next=at(i,name)
      assert.ok(next.distanceTo(last)<.018,`${name} jumps ${next.distanceTo(last)} at ${i/n}`)
      last=next
    }
  }
  for(let i=0;i<n;i+=20){
    const a=at(i,'foot_r'),b=at(i+n/2,'foot_l')
    assert.ok(Math.hypot(a.x+b.x,a.y-b.y,a.z-b.z)<.004,'the steps differ at '+i/n)
  }
})

test('somebody checking a shoe starts and ends on the feet of a waiting person, one of them never moves',async()=>{
  const {clips,joint,mixer}=await rig()
  const clip=clips.find(c=>c.name==='ShoeCheck')!,idle=clips.find(c=>c.name==='Idle')!
  const pose=(c:AnimationClip,t:number)=>{mixer.stopAllAction();mixer.clipAction(c).play();mixer.setTime(t*c.duration);return ['foot_l','foot_r','ball_l','ball_r','head'].map(joint)}
  const rest=pose(idle,0),low:number[]=[]
  for(const t of [0,.9999])pose(clip,t).slice(0,4).forEach((p,i)=>assert.ok(p.distanceTo(rest[i])<.012,`shoe ${i} at ${t}: ${p.distanceTo(rest[i])}`))
  for(let i=0;i<=64;i++){
    const now=pose(clip,i/65)
    assert.ok(now[0].distanceTo(rest[0])<.004,'the standing foot slides')
    assert.ok(now.every(p=>p.y>0),'under the pavement')
    low.push(now[4].y)
  }
  assert.ok(Math.min(...low)<rest[4].y-.15,'nobody bends down')
})

function player(clips:AnimationClip[],root:Object3D){
  const mixer=new AnimationMixer(root)
  const actions=(['Idle','Walk','Run'] as const).map(name=>({name:name as Gait,
    action:mixer.clipAction(clips.find(c=>c.name===name)!).setEffectiveWeight(Number(name==='Idle')).play()}))
  const get=(name:Gait)=>actions.find(a=>a.name===name)!.action
  const phase=(name:Gait)=>get(name).time/get(name).getClip().duration
  function frame(speed:number,dt=1/60){
    blendGait(actions,gaitFor(speed),dt,name=>Math.min(speed/{Idle:0,Walk:1.7,Run:4.5}[name],1.55))
    mixer.update(dt)
  }
  return {get,phase,frame}
}

test('stride phase advances with distance covered, so planted shoes do not skate',async()=>{
  const {clips,scene}=await rig()
  for(const [speed,length] of [[1.2,strides[0].length],[1.86,strides[0].length],[4.6,runLength]]){
    const p=player(clips,scene),gait=gaitFor(speed)
    for(let i=0;i<120;i++)p.frame(speed)
    const start=p.phase(gait)
    let travelled=0
    for(let i=0;i<20;i++){p.frame(speed,1/50);travelled+=speed/50}
    const advance=(p.phase(gait)-start+1)%1
    assert.ok(Math.abs(advance-travelled/length%1)<1e-6,`${gait} at ${speed} m/s advanced ${advance}`)
  }
})

test('idle, walk and run cross-fade over a step and the fading stride keeps the same foot forward',async()=>{
  const {clips,scene}=await rig()
  const p=player(clips,scene)
  const weights=()=>(['Idle','Walk','Run'] as const).map(n=>p.get(n).getEffectiveWeight())
  let last=weights(),frames=0
  const run=(speed:number,count:number)=>{
    for(let i=0;i<count;i++){
      p.frame(speed)
      const w=weights()
      w.forEach((v,j)=>assert.ok(Math.abs(v-last[j])<.17,'weight snapped'))
      assert.ok(Math.abs(w.reduce((a,b)=>a+b)-1)<.01,'blend lost weight')
      if(p.get('Run').getEffectiveWeight()>.01)assert.ok(Math.abs(p.phase('Walk')-p.phase('Run'))<1e-6,'walk and run out of phase')
      last=w
      frames++
    }
  }
  run(1.86,10)
  assert.ok(weights()[0]>.15&&weights()[1]<.85,'walk snapped in from idle')
  run(1.86,50)
  run(4.6,10)
  assert.ok(weights()[1]>.15,'run snapped in from walk')
  run(4.6,60)
  assert.ok(weights()[2]>.99)
  run(0,60)
  assert.ok(weights()[0]>.99&&frames===190)
  // Stopping freezes the outgoing stride instead of shuffling in place.
  const held=p.phase('Walk')
  run(0,5)
  assert.equal(p.phase('Walk'),held)
})
