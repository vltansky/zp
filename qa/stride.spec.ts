import {entryPlacement,entryRoot} from '../src/boarding.ts'
import {stand} from '../src/standing.ts'
import {footfall} from '../src/footfall.ts'
import {blendGait} from '../src/gaitBlend.ts'
import {footContact} from '../src/footContact.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {AnimationMixer,Quaternion,Vector3,Group,Matrix4,MeshBasicMaterial,type InstancedMesh,type SkinnedMesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {personalEffects} from '../src/personalEffects.ts'
import {seatedModels} from '../src/seated.ts'
import {naturalStride,strides} from '../src/stride.ts'

async function rigSource(){
  // Strip texture references only in this private in-memory copy. The Node
  // skeleton test needs the real clip and rig without a browser image loader.
  const file=readFileSync('assets/sam-pedestrian.glb')
  const end=20+file.readUInt32LE(12)
  const g=JSON.parse(file.subarray(20,end).toString())
  g.materials=g.materials.map((m:{name:string})=>({name:m.name}))
  file.fill(32,20,end)
  Buffer.from(JSON.stringify(g)).copy(file,20)
  return new GLTFLoader().parseAsync(new Uint8Array(file).buffer,'')
}

test('the shared walk rolls onto each toe, plants the stance foot and swings the opposite hand',async()=>{
  const {scene,animations}=await rigSource()
  const mixer=new AnimationMixer(scene)
  const original=animations.find(a=>a.name==='Walk')!.tracks.map(t=>t.values.slice())
  const clips=naturalStride(scene,animations)
  const clip=clips.find(a=>a.name==='Walk')!
  assert.deepEqual(animations.find(a=>a.name==='Walk')!.tracks.map(t=>t.values),original)
  mixer.clipAction(clip).play()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const z=(name:string)=>rig.getBoneByName(name)!.getWorldPosition(new Vector3()).z
  let sum=0,arms=0,feet=0
  let lift=0
  const joint=(name:string)=>rig.getBoneByName(name)!.getWorldPosition(new Vector3())
  for(let i=0;i<32;i++){
    mixer.setTime(i/32*clip.duration)
    const lane=joint('foot_l').x
    assert.ok(lane>.055&&lane<.115,'walking lane '+lane)
    const footR=joint('foot_r')
    assert.ok(Math.abs(footR.distanceTo(joint('calf_r'))-.437)<.004)
    if(i===0)assert.ok(joint('ball_r').y>.033)
    if(i===16)assert.ok(joint('ball_r').y<.04)
    lift=Math.max(lift,footR.y)
    if(i>=4&&i<=11)assert.ok(Math.abs(z('foot_r')+1.7*i/32*clip.duration-.37)<.002)
    const hand=z('hand_l')-z('hand_r'),foot=z('foot_l')-z('foot_r')
    arms+=hand**2;feet+=foot**2;sum+=hand*foot
  }
  assert.ok(lift>.15)
  assert.ok(sum/Math.sqrt(arms*feet)<-.85)
  mixer.stopAllAction()
  const run=clips.find(a=>a.name==='Run')!
  mixer.clipAction(run).play()
  for(let i=0;i<48;i++){
    mixer.setTime(i/48*run.duration)
    for(const side of ['l','r']){
      const elbow=joint('lowerarm_'+side),wrist=joint('hand_'+side)
      assert.ok(wrist.z-elbow.z>.12,'forearm folded behind the elbow')
    }
  }
})

test('the seated bake restores the player rig and has bounded, distinct poses',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const state=()=>rig.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()])
  const bind=state()
  const riders=seatedModels(scene,clips)
  assert.deepEqual(state(),bind,'seated pose leaked into player or pedestrians')
  assert.notDeepEqual(riders.left.attributes.position.array,riders.right.attributes.position.array)
  for(const g of Object.values(riders)){
    g.computeBoundingBox()
    const {min,max}=g.boundingBox!
    assert.ok(max.y>.7&&max.y<.85&&min.y>-.64&&min.y<-.47)
    assert.ok(min.z>-.3&&max.z<.3&&min.x>-.16&&max.x<.72)
    assert.equal(g.index!.count%3,0)
    assert.equal(g.attributes.fabric.count,g.attributes.position.count)
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
  }
})

test('idle glances change head direction while both feet stay planted',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  const idle=clips.find(c=>c.name==='Idle')!
  mixer.clipAction(idle).play()
  const gaze:number[]=[]
  const stance=()=>['foot_l','foot_r'].map(k=>scene.getObjectByName(k)!.getWorldPosition(new Vector3()))
  mixer.setTime(0)
  const planted=stance()
  for(let i=0;i<=48;i++){
    mixer.setTime(i*idle.duration/48)
    const f=scene.getObjectByName('head')!.getWorldDirection(new Vector3())
    gaze.push(f.x)
    stance().forEach((foot,j)=>assert.ok(foot.distanceTo(planted[j])<.002))
  }
  assert.ok(Math.max(...gaze)-Math.min(...gaze)>.5)
  assert.ok(Math.abs(gaze[0]-gaze.at(-1)!)<.0001)
})

test('the shoulder straps stay close to the original sweater through the chest',async()=>{
  const {scene}=await rigSource()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const group=new Group()
  personalEffects(group,rig,new Float32Array(),new MeshBasicMaterial())
  const pack=group.children[1] as InstancedMesh
  const sweater=(scene.getObjectByName('male_casualsuit02_1') as SkinnedMesh).geometry.attributes.position
  const straps=pack.geometry.attributes.position
  for(const y of [1.25,1.29,1.33,1.37,1.41]){
    const front=(g:typeof sweater)=>{
      let z=-Infinity
      for(let i=0;i<g.count;i++)if(Math.abs(g.getX(i)-.132)<.037&&Math.abs(g.getY(i)-y)<.026)z=Math.max(z,g.getZ(i))
      return z
    }
    const gap=front(straps)-front(sweater)
    assert.ok(gap>-.006&&gap<.028,'strap offset '+gap+' at '+y)
  }
})

test('single support straightens the load-bearing knee without snapping or stretching the shin',async()=>{
  const {scene,animations}=await rigSource()
  const mixer=new AnimationMixer(scene)
  const walks=naturalStride(scene,animations).filter(c=>c.name.startsWith('Walk'))
  const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3())
  const lengths:number[]=[]
  for(const clip of walks){
    mixer.clipAction(clip).play()
    const angles:number[]=[],feet:number[]=[]
    for(let i=0;i<=96;i++){
      mixer.setTime(i/96*clip.duration)
      const hip=joint('thigh_r'),knee=joint('calf_r'),ankle=joint('foot_r')
      const angle=knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))*180/Math.PI
      angles.push(angle)
      feet.push(ankle.z)
      assert.ok(Math.abs(ankle.distanceTo(knee)-.437)<.003,clip.name+' shank at '+i)
    }
    for(let i=76;i<=91;i++)assert.ok(angles[i+1]<=angles[i]+.15,clip.name+' knee reverses before heel strike at '+i)
    const mid=angles[28],load=angles[13],swing=Math.max(...angles)
    assert.ok(mid>=4&&mid<=15&&load>mid+4&&load<25,clip.name+' loading / stance '+[load,mid])
    assert.ok(swing>48&&swing<70,clip.name+' swing '+swing)
    assert.ok(angles.every((a,i)=>a>=2&&(!i||Math.abs(angles[i-1]-a)<7)),clip.name+' knee snap')
    // Under a planted sole the ankle travels backwards at root speed.
    const length=(feet[12]-feet[32])*96/20
    lengths.push(length)
    for(let i=12;i<=32;i++)assert.ok(Math.abs(feet[i]+length*(i-12)/96-feet[12])<.002)
    mixer.stopAllAction()
  }
  assert.ok(Math.min(...lengths)<1.23&&Math.max(...lengths)>1.5&&lengths.length>=3)
})

test('the shoe clears the pavement with a low pass between toe-off and heel strike',async()=>{
  const {scene,animations}=await rigSource()
  const mixer=new AnimationMixer(scene)
  const shoe=scene.getObjectsByProperty('isSkinnedMesh',true).find(o=>
    ((o as SkinnedMesh).material as MeshBasicMaterial).name.endsWith('shoes01')) as SkinnedMesh
  const bind=shoe.geometry.attributes.position
  const sole=Array.from({length:bind.count},(_,i)=>i).filter(i=>bind.getY(i)<.016)
  for(const clip of naturalStride(scene,animations).filter(c=>c.name.startsWith('Walk'))){
    mixer.clipAction(clip).play()
    for(const side of [-1,1]){
      const toe=sole.filter(i=>side*bind.getX(i)>0&&bind.getZ(i)>.145)
      const clearance:number[]=[]
      const planted:Vector3[]=[]
      for(let i=0;i<96;i++){
        mixer.setTime(((i+(side>0?48:0))%96)/96*clip.duration)
        scene.updateMatrixWorld(true)
        // Bind vertices are in mesh space. Displacement and clearance
        // are in metres, including the original GLB node scale.
        const at=(j:number)=>shoe.localToWorld(shoe.getVertexPosition(j,new Vector3()))
        const point=at(toe[0])
        point.z+=strides.find(s=>s.name===clip.name)!.length*i/96
        if(i>=12&&i<=35)planted.push(point)
        clearance.push(Math.min(...toe.map(j=>at(j).y)))
        assert.ok(sole.every(j=>at(j).y>-.003),clip.name+' penetration at '+i)
      }
      const mid=Math.min(...clearance.slice(72,79))
      assert.ok(mid>.009&&mid<.028,clip.name+' mid-swing toe height '+mid)
      assert.ok(clearance[65]>mid+.009&&clearance[87]>mid+.015,'missing two swing peaks')
      assert.ok(planted.every(v=>v.distanceTo(planted[0])<.002),'sliding shoe')
    }
    mixer.stopAllAction()
  }
})

test('contact follows the sole in world space and clears when the foot lifts',()=>{
  const material=new MeshBasicMaterial()
  const shade=footContact(1,material)
  assert.equal(material.color.getHex(),0,'a contact shadow must not brighten a black shoe')
  const root=new Matrix4().makeRotationY(Math.PI/2).setPosition(20,4,3)
  const pose=new Matrix4().makeTranslation(0,0,.3)
  shade.start()
  shade.body(root)
  shade.foot(root,pose,1)
  shade.foot(root,new Matrix4().makeTranslation(0,.08,0),-1)
  shade.finish()
  assert.equal(shade.shadows.count,3)
  const stamp=new Matrix4()
  shade.shadows.getMatrixAt(2,stamp)
  assert.ok(new Vector3().setFromMatrixPosition(stamp).distanceTo(new Vector3(20.428,4.024,2.799))<.001)
  shade.start()
  shade.finish()
  assert.equal(shade.shadows.visible,false)
})

test('a bench passenger leans forward and rises with planted feet before taking a step',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations),mixer=new AnimationMixer(scene)
  const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3())
  const sample=(name:string,f:number)=>{
    mixer.stopAllAction()
    const clip=clips.find(c=>c.name===name)!
    assert.ok(clip,name)
    mixer.clipAction(clip).play()
    mixer.setTime(clip.duration*f)
    return ['pelvis','foot_l','foot_r','head','hand_l','hand_r'].map(joint)
  }
  const sit=sample('Bench',0),idle=sample('Idle',0)
  assert.ok(sit[0].y>.55&&sit[0].y<.63&&sit[0].z<-.49)
  let last=sit
  for(let i=0;i<=32;i++){
    const frame=sample('Rise',Math.min(.999999,i/32))
    for(const j of [1,2])assert.ok(frame[j].distanceTo(sit[j])<.002,'planted ankles')
    assert.ok(frame[0].y>=last[0].y-.001)
    if(i===8)assert.ok(frame[3].z>sit[3].z+.14,'weight moves over the knees first')
    if(!i||i===32)frame.forEach((p,j)=>assert.ok(p.distanceTo((i?idle:sit)[j])<.001,'seam at '+j))
    last=frame
  }
})

test('the lower-leg mesh meets the independently posed ankle, including when seated',async()=>{
  const {scene,animations}=await rigSource()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const mixer=new AnimationMixer(scene)
  for(const clip of naturalStride(scene,animations)){
    mixer.clipAction(clip).play()
    for(let i=0;i<32;i++){
      mixer.setTime(clip.duration*i/32)
      scene.updateMatrixWorld(true)
      for(const side of ['l','r']){
        const calf=rig.getBoneByName('calf_'+side)!,foot=rig.getBoneByName('foot_'+side)!
        const cuff=new Vector3().setFromMatrixPosition(rig.boneInverses[rig.bones.indexOf(foot)].clone().invert())
          .applyMatrix4(rig.boneInverses[rig.bones.indexOf(calf)]).applyMatrix4(calf.matrixWorld)
        const gap=cuff.distanceTo(foot.getWorldPosition(new Vector3()))
        assert.ok(gap<.005,clip.name+' cuff gap '+gap+' at '+i)
      }
    }
    mixer.stopAllAction()
  }
})

test('every turn and stumble sample keeps one shoe planted, both cuffs attached and restores the rig',async()=>{
  const {pivotRows,pivotStrips}=await import('../src/pivotStrips.ts')
  const {stumbleRows,stumbleStrips}=await import('../src/stumblePose.ts')
  const {scene,animations}=await rigSource()
  const turns=pivotStrips(scene,0),stumble=stumbleStrips(scene,pivotRows)
  const clips=naturalStride(scene,animations),mixer=new AnimationMixer(scene)
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const state=()=>rig.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()])
  const feet=['l','r'].map(side=>{
    const calf=rig.getBoneByName('calf_'+side)!,foot=rig.getBoneByName('foot_'+side)!
    const bind=new Vector3().setFromMatrixPosition(rig.boneInverses[rig.bones.indexOf(foot)].clone().invert())
    const socket=bind.applyMatrix4(rig.boneInverses[rig.bones.indexOf(calf)])
    return ()=>{
      const p=foot.getWorldPosition(new Vector3())
      assert.ok(socket.clone().applyMatrix4(calf.matrixWorld).distanceTo(p)<.005,'cuff separated')
      return p.y
    }
  })
  mixer.clipAction(clips.find(c=>c.name==='Idle')!).play()
  mixer.setTime(0)
  const original=state(),raised=[0,0]
  let rows=0
  function verify(row:number,fit:()=>void){
    assert.equal(row,rows++)
    fit()
    scene.updateMatrixWorld(true)
    const heights=feet.map(f=>f())
    assert.ok(Math.abs(Math.min(...heights)-.073)<.001,'unplanted at '+row)
    heights.forEach((h,i)=>{if(h>.093)raised[i]++})
  }
  turns.bake(verify)
  assert.equal(rows,pivotRows)
  assert.ok(raised.every(n=>n>30))
  assert.deepEqual(state(),original)
  raised.fill(0)
  stumble(verify)
  assert.equal(rows,pivotRows+stumbleRows)
  assert.ok(raised.every(n=>n>30))
  assert.deepEqual(state(),original)
  mixer.stopAllAction()
  for(const c of clips.filter(c=>c.name.startsWith('Walk'))){
    mixer.clipAction(c).play()
    for(let i=8;i<=24;i++){
      mixer.setTime(i/32*c.duration)
      const start=state()
      turns.start(i/32,()=>{scene.updateMatrixWorld(true);feet.forEach(f=>f())})
      assert.deepEqual(state(),start)
    }
    mixer.stopAllAction()
  }
})

test('boarding plants the leading shoe on the tread before the other foot reaches the cabin',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  for(const [name,tread,floor] of [['BoardCoach',.454,.692],['BoardVan',.517,.61],['ExitVan',.517,.61]] as const){
    const clip=clips.find(c=>c.name===name)
    assert.ok(clip,name)
    mixer.clipAction(clip).play()
    const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3())
    for(const frame of [0,14,19,30,35,47]){
      const t=frame/48
      mixer.setTime(t*clip.duration)
      const {up,forward}=entryRoot(t,name==='BoardCoach')
      const left=joint('foot_l'),right=joint('foot_r')
      if(frame===14||frame===19){
        assert.ok(Math.abs(left.y+up-.073-tread)<.008)
        assert.ok(Math.abs((name==='ExitVan'?-left.z:left.z)+forward-(name==='BoardCoach'?.42:.415))<.008)
      }
      if(frame===30||frame===35)assert.ok(Math.abs(right.y+up-.073-floor)<.008)
      if(!frame||frame===47)assert.ok(Math.abs(left.y-.073)<.01&&Math.abs(right.y-.073)<.01)
    }
    mixer.stopAllAction()
  }
})

test('the cap hugs the temples and the glasses clear the bridge of the nose',async()=>{
  const {scene}=await rigSource()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const group=new Group()
  personalEffects(group,rig,new Float32Array(),new MeshBasicMaterial())
  const cap=group.children[0] as InstancedMesh
  cap.geometry.computeBoundingBox()
  const size=cap.geometry.boundingBox!.getSize(new Vector3())
  assert.ok(size.x<.194&&size.x>.163,'cap width '+size.x)
  const glasses=group.getObjectByName('Spectacles') as InstancedMesh
  assert.ok(glasses)
  const pos=glasses.geometry.attributes.position
  let bridge=0,hook=0
  for(let i=0;i<pos.count;i++){
    if(Math.abs(pos.getX(i))<.005&&pos.getZ(i)>.153)bridge++
    if(Math.abs(pos.getX(i))>.068&&pos.getZ(i)<.058)hook++
  }
  assert.ok(bridge&&hook)
})

test('an uphill and downhill step plant on the surveyed stair profile and restore the flat clip',async()=>{
  const {stairPose}=await import('../src/stairPose.ts')
  const {Walkway,subways}=await import('../src/underpass.ts')
  const {scene,animations}=await rigSource()
  const pose=stairPose(scene),mixer=new AnimationMixer(scene)
  const walk=naturalStride(scene,animations).find(c=>c.name==='Walk')!
  mixer.clipAction(walk).play()
  for(const plan of subways){
    const section=new Walkway(plan,()=>60)
    for(const f of section.stairs)for(const dir of [1,-1]){
      const feet=['foot_l','foot_r'].map(n=>scene.getObjectByName(n)!)
      scene.rotation.y=Math.atan2(Math.cos(f.angle)*dir,Math.sin(f.angle)*dir)
      const t=.5*f.tread+f.start(0)+f.tread*4
      const planted=[]
      for(const k of [-.2,0,.2]){
        const u=t+k*f.tread,[x,z]=f.point(u)
        scene.position.set(x,f.level(u),z)
        mixer.setTime((.2+k)*walk.duration)
        const saved=feet.map(o=>o.position.clone())
        pose.fit(section.run(x,z)!)
        const support=feet[0].getWorldPosition(new Vector3())
        planted.push(support)
        assert.ok(Math.abs(support.y-f.level(t)-.074)<.003)
        const lifted=feet[1].getWorldPosition(new Vector3())
        assert.ok(lifted.y>support.y+.04)
        pose.restore()
        for(let j=0;j<2;j++)assert.ok(feet[j].position.distanceTo(saved[j])<.0001)
      }
      assert.ok(planted[0].distanceTo(planted[2])<.001)
    }
  }
})

test('stair arms counter the leading leg even when the mixer starts out of phase',async()=>{
  const {stairPose}=await import('../src/stairPose.ts')
  const {Walkway,subways}=await import('../src/underpass.ts')
  const {scene,animations}=await rigSource()
  const pose=stairPose(scene),mixer=new AnimationMixer(scene)
  const walk=naturalStride(scene,animations).find(c=>c.name==='WalkEasy')!
  mixer.clipAction(walk).play()
  const route=new Walkway(subways[0],()=>60)
  const f=route.stairs[0]
  for(const sign of [-1,1])for(const sample of [4,5]){
    const u=sample*f.tread+f.start(0),[x,z]=f.point(u)
    scene.position.set(x,f.level(u),z)
    const front=new Vector3(Math.cos(f.angle)*sign,0,Math.sin(f.angle)*sign)
    scene.rotation.y=Math.atan2(front.x,front.z)
    mixer.setTime(0)
    const delta=(bone:string)=>scene.getObjectByName(bone+'_l')!.getWorldPosition(new Vector3())
      .sub(scene.getObjectByName(bone+'_r')!.getWorldPosition(new Vector3())).dot(front)
    const initial=delta('hand')
    pose.fit(route.run(x,z)!)
    assert.ok(delta('foot')*delta('hand')<-.025)
    pose.restore()
    assert.ok(Math.abs(delta('hand')-initial)<1e-5)
  }
})

test('the thumb side of a relaxed hand leads the little finger during the walking cycle',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  const joint=(key:string)=>scene.getObjectByName(key)!.getWorldPosition(new Vector3())
  for(const name of ['Walk','WalkRegular','WalkEasy','Idle']){
    const clip=clips.find(c=>c.name===name)!
    mixer.clipAction(clip).play()
    for(let i=0;i<32;i++){
      mixer.setTime(i/32*clip.duration)
      for(const side of ['l','r']){
        const across=joint('index_01_'+side).sub(joint('pinky_01_'+side)).normalize()
        assert.ok(across.z>.59,`${name} ${side} at ${i} knuckles face sideways: ${across.z}`)
      }
    }
    mixer.stopAllAction()
  }
})

test('waiting passengers rest their hands over their thighs instead of reaching beyond the knees',async()=>{
  const {scene,animations}=await rigSource()
  const mixer=new AnimationMixer(scene)
  const clip=naturalStride(scene,animations).find(c=>c.name==='Bench')!
  mixer.clipAction(clip).play()
  for(let i=0;i<48;i++){
    mixer.setTime(i/48*clip.duration)
    for(const side of ['l','r']){
      const joint=(id:string)=>scene.getObjectByName(id+'_'+side)!.getWorldPosition(new Vector3())
      const palm=joint('middle_01'),knee=joint('calf'),hip=joint('thigh')
      const thigh=hip.lerp(knee,(palm.z-hip.z)/(knee.z-hip.z))
      assert.ok(palm.z<knee.z+.018&&palm.z>knee.z-.18,'palm past knee '+(palm.z-knee.z))
      assert.ok(Math.abs(palm.x-thigh.x)<.065)
      assert.ok(palm.y-thigh.y>.069&&palm.y-thigh.y<.149,'hand height '+(palm.y-thigh.y))
    }
  }
})

test('standing passengers can rest either hand near a pocket without dragging their feet',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3())
  for(const [name,side,other] of [['WaitLeft','l','r'],['WaitRight','r','l']]){
    const clip=clips.find(c=>c.name===name)
    assert.ok(clip,name)
    mixer.clipAction(clip).play()
    mixer.setTime(0)
    const feet=[joint('foot_l'),joint('foot_r')]
    const start=joint('hand_'+side)
    const shift:number[]=[]
    let held=0,prev=start
    for(let i=0;i<=96;i++){
      mixer.setTime(clip.duration*i/96)
      const root=joint('pelvis'),hand=joint('hand_'+side)
      const delta=hand.clone().sub(root)
      shift.push(root.x)
      assert.ok(joint('foot_l').distanceTo(feet[0])<.002)
      assert.ok(joint('foot_r').distanceTo(feet[1])<.002)
      assert.ok(hand.distanceTo(prev)<.046,'wrist jump '+i)
      if(hand.y-joint('hand_'+other).y>.083&&delta.z>.09&&Math.abs(delta.x)>.11)held++
      if(i===48){
        const axis=joint('index_01_'+side).sub(joint('pinky_01_'+side))
        assert.ok(Math.abs(axis.z)<.025,'palm turned out '+axis.z)
        assert.ok(Math.abs(joint('middle_03_'+side).x-root.x)>.125,'fingers crossing fly')
      }
      prev=hand
    }
    assert.ok(held>31&&held<91,'hand near pocket '+held)
    // The people recorded waiting shift their hips by five to ten centimetres.
    assert.ok(Math.max(...shift)-Math.min(...shift)>.05)
    assert.ok(start.distanceTo(prev)<.001)
    mixer.stopAllAction()
  }
})

test('relaxed fingers follow the palm down through each swing instead of curling into a hook',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  const joint=(key:string)=>scene.getObjectByName(key)!.getWorldPosition(new Vector3())
  for(const name of ['Walk','WalkRegular','WalkEasy','Idle']){
    const clip=clips.find(c=>c.name===name)!
    mixer.clipAction(clip).play()
    for(let i=0;i<48;i++){
      mixer.setTime(i/48*clip.duration)
      for(const side of ['l','r']){
        const axis=joint('middle_01_'+side).sub(joint('hand_'+side)).normalize()
        const drops=['index','middle','ring','pinky'].map(digit=>{
          const at=(n:number)=>joint(digit+'_0'+n+'_'+side)
          const a=at(1),b=at(2),c=at(3)
          const bend=b.clone().sub(a).angleTo(c.clone().sub(b))
          assert.ok(bend>.18&&bend<.84,'hinge '+digit+' '+bend)
          return c.sub(a).normalize().dot(axis)
        })
        assert.ok(drops[1]>.7&&drops[3]>.48,name+' projection '+drops)
        assert.ok(drops[0]>drops[3],name+' pinky should curl more than index')
      }
    }
    mixer.stopAllAction()
  }
})

test('scaled passengers keep their planted shoe on the vehicle step and floor through the final turn',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations),mixer=new AnimationMixer(scene)
  const errors=new Map<string,number>()
  for(const coach of [true,false]){
    const name=coach?'BoardCoach':'BoardVan'
    const clip=clips.find(c=>c.name===name)!
    const action=mixer.clipAction(clip).play()
    for(const scale of coach?[.91,.95,1,1.03,1.058]:[.91,.95,.994]){
      const check=(key:string,d:number)=>errors.set(key,Math.max(errors.get(key)??0,Math.abs(d)))
      for(let frame=0;frame<192;frame++){
        const t=frame/192
        mixer.setTime(t*clip.duration)
        const {up,forward}=entryRoot(t,coach)
        const u=Math.max(0,Math.min(1,(t-.82)/.18))
        const yaw=-1.25*u*u*(3-2*u)
        const mount=new Matrix4().makeRotationY(yaw).setPosition(0,up,forward)
        const breadth=scale*(scale<1?.84:1.11)
        const matrix=entryPlacement(new Matrix4(),mount,t,coach,scale,breadth).scale(new Vector3(breadth,scale,scale))
        const sole=(side:string)=>scene.getObjectByName('foot_'+side)!.getWorldPosition(new Vector3())
          .sub(new Vector3(0,.073,0)).applyMatrix4(matrix)
        if(t<.225)check('pavement',sole('r').y)
        if(t>.3&&t<.54){
          const p=sole('l')
          check('tread height',p.y-(coach?.454:.517))
          check('tread slide',p.z-(coach?.42:.415))
        }
        if(t>.62&&t<.755){
          const p=sole('r')
          check('floor height',p.y-(coach?.692:.61))
          check('floor slide',p.z-(coach?.88:.72))
        }
        if(t>.87){
          const end=new Vector3(stand(1).x*breadth,0,stand(1).z*scale).applyAxisAngle(new Vector3(0,1,0),-1.25)
          end.add(new Vector3(0,coach?.692:.61,coach?1.42:1.26))
          check('turn to idle',sole('l').distanceTo(end))
          if(t>.978){
            const offset=new Vector3(-2*stand(1).x*breadth,0,(stand(-1).z-stand(1).z)*scale).applyAxisAngle(new Vector3(0,1,0),-1.25)
            check('trailing foot',sole('r').distanceTo(end.add(offset)))
          }
        }
      }
    }
    action.stop()
  }
  console.log('Maximum boarding errors in metres',Object.fromEntries(errors))
  for(const [key,d] of errors)assert.ok(d<.005,key+' drifted '+d+' m')
})

test('a stopping walker settles into the idle stance without a jump of the shoes',async()=>{
  const {scene,animations}=await rigSource()
  // The walker builds its step solver on the bind pose, before any clip plays.
  const steps=footfall(scene)
  const clips=naturalStride(scene,animations),mixer=new AnimationMixer(scene)
  const actions=(['Idle','Walk','Run'] as const).map(name=>({name,action:mixer.clipAction(clips.find(c=>c.name===name)!).setEffectiveWeight(Number(name==='Walk')).play()}))
  const walk=actions[1].action,feet=['foot_l','foot_r'].map(name=>scene.getObjectByName(name)!)
  const dt=1/60,frame=(motion:'Walk'|'Idle',dz:number)=>{
    steps.prepare(motion,walk,0,dz,true)
    scene.position.z+=dz
    blendGait(actions,motion,dt,()=>dz/dt/1.7)
    mixer.update(dt)
    steps.apply(dt,0,dz)
    scene.updateMatrixWorld(true)
    return feet.map(f=>({at:f.getWorldPosition(new Vector3()),turn:f.getWorldQuaternion(new Quaternion())}))
  }
  for(let i=0;i<50;i++)frame('Walk',1.7*dt)
  let last=frame('Walk',1.7*dt)
  for(let i=0;i<60;i++){
    const now=frame('Idle',0)
    // The step itself ends after .42 s. From then on only the last 1.5 % of the walk fades.
    if(i*dt>.4)for(const [k,{at,turn}] of now.entries()){
      assert.ok(at.distanceTo(last[k].at)<.006,`shoe ${k} jumps ${at.distanceTo(last[k].at)} m, frame ${i}`)
      assert.ok(turn.angleTo(last[k].turn)<.02,`shoe ${k} twists ${turn.angleTo(last[k].turn)}, frame ${i}`)
    }
    last=now
  }
})
